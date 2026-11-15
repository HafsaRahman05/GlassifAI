from fastapi import APIRouter, Depends, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_user
from app.db.mongodb import get_db
from app.models.product import ProductInDB
from app.models.user import UserInDB
from app.services.products import to_object_id

router = APIRouter(prefix="/wishlist", tags=["wishlist"])


@router.get("", response_model=list[ProductInDB])
async def get_wishlist(
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    doc = await db.wishlist.find_one({"user_id": current_user.id})
    if not doc or not doc["product_ids"]:
        return []
    ids = [to_object_id(pid) for pid in doc["product_ids"]]
    cursor = db.products.find({"_id": {"$in": ids}})
    return [ProductInDB.model_validate(p) async for p in cursor]


@router.post("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def add_to_wishlist(
    product_id: str,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    await db.wishlist.update_one(
        {"user_id": current_user.id},
        {"$addToSet": {"product_ids": product_id}},
        upsert=True,
    )


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_from_wishlist(
    product_id: str,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    await db.wishlist.update_one(
        {"user_id": current_user.id}, {"$pull": {"product_ids": product_id}}
    )
