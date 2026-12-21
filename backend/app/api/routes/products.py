from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.api.deps import get_current_admin
from app.db.mongodb import get_db
from app.models.product import ProductCreate, ProductInDB, ProductUpdate
from app.services.cloudinary_storage import is_cloudinary_url
from app.services.products import get_product_by_id, list_products, to_object_id

router = APIRouter(prefix="/products", tags=["products"])


class ProductListResponse(BaseModel):
    items: list[ProductInDB]
    total: int
    page: int
    page_size: int


def validate_cloudinary_image_urls(
    image_urls: list[str] | None,
    tryon_image_url: str | None,
    tryon_model_url: str | None = None,
) -> None:
    urls = (image_urls or []) + [
        url for url in (tryon_image_url, tryon_model_url) if url
    ]
    if any(not is_cloudinary_url(url) for url in urls):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Product images must be uploaded to Cloudinary first.",
        )


@router.get("", response_model=ProductListResponse)
async def get_products(
    category: str | None = None,
    frame_shape: str | None = None,
    frame_color: str | None = None,
    gender: str | None = None,
    price_min: float | None = Query(default=None, ge=0),
    price_max: float | None = Query(default=None, ge=0),
    search: str | None = None,
    sort: str = "newest",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=48),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    if price_min is not None and price_max is not None and price_min > price_max:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="price_min cannot be greater than price_max.",
        )

    docs, total = await list_products(
        db,
        category=category,
        frame_shape=frame_shape,
        frame_color=frame_color,
        gender=gender,
        price_min=price_min,
        price_max=price_max,
        search=search,
        sort=sort,
        page=page,
        page_size=page_size,
    )
    return ProductListResponse(
        items=[ProductInDB.model_validate(doc) for doc in docs],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{product_id}", response_model=ProductInDB)
async def get_product(product_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await get_product_by_id(db, product_id)
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Product not found."
        )
    return ProductInDB.model_validate(doc)


@router.post(
    "",
    response_model=ProductInDB,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(get_current_admin)],
)
async def create_product(payload: ProductCreate, db: AsyncIOMotorDatabase = Depends(get_db)):
    validate_cloudinary_image_urls(
        payload.image_urls, payload.tryon_image_url, payload.tryon_model_url
    )
    doc = payload.model_dump()
    result = await db.products.insert_one({**doc, "rating_avg": 0.0, "rating_count": 0})
    created = await db.products.find_one({"_id": result.inserted_id})
    return ProductInDB.model_validate(created)


@router.put(
    "/{product_id}",
    response_model=ProductInDB,
    dependencies=[Depends(get_current_admin)],
)
async def update_product(
    product_id: str, payload: ProductUpdate, db: AsyncIOMotorDatabase = Depends(get_db)
):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="No fields provided to update."
        )
    validate_cloudinary_image_urls(
        updates.get("image_urls"),
        updates.get("tryon_image_url"),
        updates.get("tryon_model_url"),
    )

    try:
        oid = to_object_id(product_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    result = await db.products.find_one_and_update(
        {"_id": oid}, {"$set": updates}, return_document=True
    )
    if result is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return ProductInDB.model_validate(result)


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(get_current_admin)],
)
async def delete_product(product_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    try:
        oid = to_object_id(product_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    result = await db.products.delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
