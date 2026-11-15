from datetime import datetime, timezone

from bson import ObjectId
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.order import ORDER_STATUS_SEQUENCE, OrderStatus
from app.models.user import Address


async def create_order_from_cart(
    db: AsyncIOMotorDatabase, user_id: str, shipping_address: Address
) -> dict:
    cart = await db.carts.find_one({"user_id": user_id})
    if not cart or not cart["items"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your cart is empty — add items before checking out.",
        )

    order_items = []
    total_amount = 0.0

    # Validate stock and build order line items using CURRENT product data
    # (price/name at time of purchase), not stale cart data.
    for item in cart["items"]:
        product = await db.products.find_one({"_id": ObjectId(item["product_id"])})
        if product is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An item in your cart is no longer available. Please review your cart.",
            )
        if product["stock"] < item["quantity"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"'{product['name']}' only has {product['stock']} left in stock.",
            )
        unit_price = product.get("discount_price") or product["price"]
        order_items.append(
            {
                "product_id": item["product_id"],
                "name": product["name"],
                "price": unit_price,
                "quantity": item["quantity"],
            }
        )
        total_amount += unit_price * item["quantity"]

    now = datetime.now(timezone.utc)
    order_doc = {
        "user_id": user_id,
        "items": order_items,
        "total_amount": round(total_amount, 2),
        "shipping_address": shipping_address.model_dump(),
        "status": OrderStatus.processing.value,
        "status_history": [{"status": OrderStatus.processing.value, "timestamp": now}],
        "created_at": now,
        "updated_at": now,
    }

    # Decrement stock for each item. Not wrapped in a Mongo transaction
    # (requires a replica set, which is extra setup for an academic
    # project) — acceptable for this scope, documented as a known
    # limitation in README rather than silently ignored.
    for item in order_items:
        await db.products.update_one(
            {"_id": ObjectId(item["product_id"])},
            {"$inc": {"stock": -item["quantity"]}},
        )

    result = await db.orders.insert_one(order_doc)
    await db.carts.update_one(
        {"user_id": user_id}, {"$set": {"items": [], "updated_at": now}}
    )

    return await db.orders.find_one({"_id": result.inserted_id})


async def advance_order_status(
    db: AsyncIOMotorDatabase, order_id: str, new_status: OrderStatus
) -> dict:
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    current_index = ORDER_STATUS_SEQUENCE.index(OrderStatus(order["status"]))
    new_index = ORDER_STATUS_SEQUENCE.index(new_status)

    if new_index <= current_index:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Cannot move order status from '{order['status']}' back to "
                f"'{new_status.value}'. Status can only move forward."
            ),
        )
    if new_index != current_index + 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Cannot skip statuses. Next valid status after "
                f"'{order['status']}' is "
                f"'{ORDER_STATUS_SEQUENCE[current_index + 1].value}'."
            ),
        )

    now = datetime.now(timezone.utc)
    await db.orders.update_one(
        {"_id": ObjectId(order_id)},
        {
            "$set": {"status": new_status.value, "updated_at": now},
            "$push": {"status_history": {"status": new_status.value, "timestamp": now}},
        },
    )
    return await db.orders.find_one({"_id": ObjectId(order_id)})
