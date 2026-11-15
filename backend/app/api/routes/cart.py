from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.db.mongodb import get_db
from app.models.cart import CartItemView, CartView
from app.models.user import UserInDB
from app.services.products import to_object_id

router = APIRouter(prefix="/cart", tags=["cart"])


class AddCartItemRequest(BaseModel):
    product_id: str
    quantity: int = Field(gt=0, default=1)


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(gt=0)


async def _build_cart_view(db: AsyncIOMotorDatabase, items: list[dict]) -> CartView:
    view_items: list[CartItemView] = []
    subtotal = 0.0

    for item in items:
        product = await db.products.find_one({"_id": to_object_id(item["product_id"])})
        if product is None:
            # Product was deleted after being added to cart — skip it rather
            # than crash; the frontend empty/error state explains this.
            continue
        unit_price = product.get("discount_price") or product["price"]
        line_total = unit_price * item["quantity"]
        subtotal += line_total
        view_items.append(
            CartItemView(
                product_id=item["product_id"],
                name=product["name"],
                image_url=(product["image_urls"][0] if product["image_urls"] else None),
                unit_price=unit_price,
                quantity=item["quantity"],
                line_total=line_total,
                in_stock=product["stock"] >= item["quantity"],
            )
        )

    return CartView(items=view_items, subtotal=round(subtotal, 2))


@router.get("", response_model=CartView)
async def get_cart(
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    cart = await db.carts.find_one({"user_id": current_user.id})
    items = cart["items"] if cart else []
    return await _build_cart_view(db, items)


@router.post("/items", response_model=CartView, status_code=status.HTTP_201_CREATED)
async def add_cart_item(
    payload: AddCartItemRequest,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    product = await db.products.find_one({"_id": to_object_id(payload.product_id)})
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    cart = await db.carts.find_one({"user_id": current_user.id})
    existing = None
    if cart:
        existing = next(
            (i for i in cart["items"] if i["product_id"] == payload.product_id), None
        )
    already_in_cart = existing["quantity"] if existing else 0

    if already_in_cart + payload.quantity > product["stock"]:
        remaining = max(product["stock"] - already_in_cart, 0)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only {remaining} more of this item can be added (stock limit).",
        )

    if cart is None:
        await db.carts.insert_one(
            {
                "user_id": current_user.id,
                "items": [{"product_id": payload.product_id, "quantity": payload.quantity}],
                "updated_at": datetime.now(timezone.utc),
            }
        )
    else:
        existing = next(
            (i for i in cart["items"] if i["product_id"] == payload.product_id), None
        )
        if existing:
            await db.carts.update_one(
                {"user_id": current_user.id, "items.product_id": payload.product_id},
                {
                    "$inc": {"items.$.quantity": payload.quantity},
                    "$set": {"updated_at": datetime.now(timezone.utc)},
                },
            )
        else:
            await db.carts.update_one(
                {"user_id": current_user.id},
                {
                    "$push": {
                        "items": {"product_id": payload.product_id, "quantity": payload.quantity}
                    },
                    "$set": {"updated_at": datetime.now(timezone.utc)},
                },
            )

    cart = await db.carts.find_one({"user_id": current_user.id})
    return await _build_cart_view(db, cart["items"])


@router.patch("/items/{product_id}", response_model=CartView)
async def update_cart_item(
    product_id: str,
    payload: UpdateCartItemRequest,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    cart = await db.carts.find_one({"user_id": current_user.id, "items.product_id": product_id})
    if cart is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not in cart.")

    await db.carts.update_one(
        {"user_id": current_user.id, "items.product_id": product_id},
        {
            "$set": {
                "items.$.quantity": payload.quantity,
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
    cart = await db.carts.find_one({"user_id": current_user.id})
    return await _build_cart_view(db, cart["items"])


@router.delete("/items/{product_id}", response_model=CartView)
async def remove_cart_item(
    product_id: str,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    await db.carts.update_one(
        {"user_id": current_user.id},
        {
            "$pull": {"items": {"product_id": product_id}},
            "$set": {"updated_at": datetime.now(timezone.utc)},
        },
    )
    cart = await db.carts.find_one({"user_id": current_user.id})
    items = cart["items"] if cart else []
    return await _build_cart_view(db, items)
