from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.api.deps import get_current_admin, get_current_user
from app.db.mongodb import get_db
from app.models.order import OrderCreate, OrderInDB, OrderStatus
from app.models.user import UserInDB
from app.services.orders import advance_order_status, create_order_from_cart

router = APIRouter(prefix="/orders", tags=["orders"])


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


@router.post("", response_model=OrderInDB, status_code=status.HTTP_201_CREATED)
async def checkout(
    payload: OrderCreate,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    order = await create_order_from_cart(db, current_user.id, payload.shipping_address)
    return OrderInDB.model_validate(order)


@router.get("", response_model=list[OrderInDB])
async def get_my_orders(
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    cursor = db.orders.find({"user_id": current_user.id}).sort("created_at", -1)
    return [OrderInDB.model_validate(doc) async for doc in cursor]


@router.get("/{order_id}", response_model=OrderInDB)
async def get_order(
    order_id: str,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    try:
        oid = ObjectId(order_id)
    except InvalidId:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    order = await db.orders.find_one({"_id": oid})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    # Customers may only view their own orders; admins may view any order.
    if order["user_id"] != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your order.")

    return OrderInDB.model_validate(order)


@router.patch(
    "/{order_id}/status",
    response_model=OrderInDB,
    dependencies=[Depends(get_current_admin)],
)
async def update_order_status(
    order_id: str, payload: OrderStatusUpdate, db: AsyncIOMotorDatabase = Depends(get_db)
):
    order = await advance_order_status(db, order_id, payload.status)
    return OrderInDB.model_validate(order)
