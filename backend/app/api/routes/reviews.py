from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_user
from app.db.mongodb import get_db
from app.models.review import ReviewCreate, ReviewInDB
from app.models.user import UserInDB
from app.services.products import to_object_id

router = APIRouter(tags=["reviews"])


async def _recompute_rating(db: AsyncIOMotorDatabase, product_id: str) -> None:
    cursor = db.reviews.find({"product_id": product_id})
    ratings = [r["rating"] async for r in cursor]
    avg = round(sum(ratings) / len(ratings), 1) if ratings else 0.0
    await db.products.update_one(
        {"_id": to_object_id(product_id)},
        {"$set": {"rating_avg": avg, "rating_count": len(ratings)}},
    )


@router.post(
    "/products/{product_id}/reviews",
    response_model=ReviewInDB,
    status_code=status.HTTP_201_CREATED,
)
async def create_review(
    product_id: str,
    payload: ReviewCreate,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    product = await db.products.find_one({"_id": to_object_id(product_id)})
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    existing = await db.reviews.find_one(
        {"product_id": product_id, "user_id": current_user.id}
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You've already reviewed this product.",
        )

    doc = {
        "user_id": current_user.id,
        "user_name": current_user.name,
        "product_id": product_id,
        "rating": payload.rating,
        "comment": payload.comment,
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.reviews.insert_one(doc)
    await _recompute_rating(db, product_id)

    created = await db.reviews.find_one({"_id": result.inserted_id})
    return ReviewInDB.model_validate(created)


@router.get("/products/{product_id}/reviews", response_model=list[ReviewInDB])
async def list_reviews(product_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    cursor = db.reviews.find({"product_id": product_id}).sort("created_at", -1)
    return [ReviewInDB.model_validate(doc) async for doc in cursor]
