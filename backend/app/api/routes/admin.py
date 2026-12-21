from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from app.api.deps import get_current_admin
from app.db.mongodb import get_db
from app.models.order import OrderInDB
from app.models.user import UserInDB
from app.services.cloudinary_storage import (
    CloudinaryNotConfiguredError,
    CloudinaryUploadError,
    upload_image,
    upload_model,
)

router = APIRouter(
    prefix="/admin", tags=["admin"], dependencies=[Depends(get_current_admin)]
)

LOW_STOCK_THRESHOLD = 5
MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024
MAX_MODEL_SIZE_BYTES = 10 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


class DayPoint(BaseModel):
    label: str
    revenue: float
    orders: int


class AnalyticsSummary(BaseModel):
    total_revenue: float
    total_orders: int
    total_customers: int
    low_stock_count: int
    revenue_last_7_days: list[DayPoint]


class ImageUploadResponse(BaseModel):
    secure_url: str


@router.post("/images", response_model=ImageUploadResponse)
async def upload_product_image(
    file: UploadFile = File(...),
    image_type: Literal["product_image", "tryon_image"] = Form(...),
):
    secure_url = await store_uploaded_image(file, image_type)
    return ImageUploadResponse(secure_url=secure_url)


@router.post("/models", response_model=ImageUploadResponse)
async def upload_product_model(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".glb"):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a .glb 3D model.",
        )

    model_bytes = await file.read(MAX_MODEL_SIZE_BYTES + 1)
    if not model_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="The 3D model is empty."
        )
    if len(model_bytes) > MAX_MODEL_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="3D model size must be 10 MB or less on the current Cloudinary account.",
        )

    try:
        secure_url = await run_in_threadpool(
            upload_model, model_bytes, file.filename
        )
    except CloudinaryNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary is not configured. Set its credentials in backend/.env.",
        ) from exc
    except CloudinaryUploadError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Cloudinary could not store the 3D model. Please try again.",
        ) from exc

    return ImageUploadResponse(secure_url=secure_url)


async def store_uploaded_image(file: UploadFile, subfolder: str) -> str:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a JPEG, PNG, or WebP image.",
        )

    image_bytes = await file.read(MAX_IMAGE_SIZE_BYTES + 1)
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="The image is empty."
        )
    if len(image_bytes) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image size must be 10 MB or less.",
        )

    try:
        return await run_in_threadpool(upload_image, image_bytes, subfolder)
    except CloudinaryNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary is not configured. Set its credentials in backend/.env.",
        ) from exc
    except CloudinaryUploadError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Cloudinary could not store the image. Please try again.",
        ) from exc


@router.post("/site-assets/homepage-hero", response_model=ImageUploadResponse)
async def update_homepage_hero(
    file: UploadFile = File(...), db: AsyncIOMotorDatabase = Depends(get_db)
):
    secure_url = await store_uploaded_image(file, "extra_images")
    await db.site_assets.update_one(
        {"_id": "homepage_hero"},
        {
            "$set": {
                "url": secure_url,
                "updated_at": datetime.now(timezone.utc),
            }
        },
        upsert=True,
    )
    return ImageUploadResponse(secure_url=secure_url)


@router.post("/site-assets/logo", response_model=ImageUploadResponse)
async def update_logo_image(
    file: UploadFile = File(...), db: AsyncIOMotorDatabase = Depends(get_db)
):
    secure_url = await store_uploaded_image(file, "logo_image")
    await db.site_assets.update_one(
        {"_id": "logo"},
        {
            "$set": {
                "url": secure_url,
                "updated_at": datetime.now(timezone.utc),
            }
        },
        upsert=True,
    )
    return ImageUploadResponse(secure_url=secure_url)


@router.get("/analytics/summary", response_model=AnalyticsSummary)
async def get_analytics_summary(db: AsyncIOMotorDatabase = Depends(get_db)):
    orders = [doc async for doc in db.orders.find({})]
    total_revenue = round(sum(o["total_amount"] for o in orders), 2)
    total_orders = len(orders)
    total_customers = await db.users.count_documents({"role": "customer"})
    low_stock_count = await db.products.count_documents({"stock": {"$lte": LOW_STOCK_THRESHOLD}})

    # Revenue/order count per day for the last 7 days — computed in Python
    # rather than a Mongo aggregation pipeline; at academic-project data
    # volumes this is simpler to read and just as correct. A $group
    # aggregation would be the right call at production scale.
    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]
    by_day: dict = {d: {"revenue": 0.0, "orders": 0} for d in days}
    for o in orders:
        order_date = o["created_at"].date()
        if order_date in by_day:
            by_day[order_date]["revenue"] += o["total_amount"]
            by_day[order_date]["orders"] += 1

    revenue_last_7_days = [
        DayPoint(
            label=d.strftime("%a"),
            revenue=round(by_day[d]["revenue"], 2),
            orders=by_day[d]["orders"],
        )
        for d in days
    ]

    return AnalyticsSummary(
        total_revenue=total_revenue,
        total_orders=total_orders,
        total_customers=total_customers,
        low_stock_count=low_stock_count,
        revenue_last_7_days=revenue_last_7_days,
    )


@router.get("/orders", response_model=list[OrderInDB])
async def list_all_orders(
    order_status: str | None = Query(default=None, alias="status"),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {"status": order_status} if order_status else {}
    cursor = db.orders.find(query).sort("created_at", -1).limit(200)
    return [OrderInDB.model_validate(doc) async for doc in cursor]


class CustomerSummary(BaseModel):
    id: str
    name: str
    email: str
    order_count: int
    total_spent: float


@router.get("/customers", response_model=list[CustomerSummary])
async def list_customers(db: AsyncIOMotorDatabase = Depends(get_db)):
    cursor = db.users.find({"role": "customer"}).sort("created_at", -1).limit(200)
    customers = [UserInDB.model_validate(doc) async for doc in cursor]

    results = []
    for customer in customers:
        customer_orders = [
            o async for o in db.orders.find({"user_id": customer.id})
        ]
        results.append(
            CustomerSummary(
                id=customer.id,
                name=customer.name,
                email=customer.email,
                order_count=len(customer_orders),
                total_spent=round(sum(o["total_amount"] for o in customer_orders), 2),
            )
        )
    return results
