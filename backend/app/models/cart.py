from datetime import datetime, timezone

from pydantic import BaseModel, Field

from app.models.common import PyObjectId


class CartItem(BaseModel):
    product_id: str
    quantity: int = Field(gt=0)


class CartInDB(BaseModel):
    id: PyObjectId = Field(alias="_id")
    user_id: str
    items: list[CartItem] = []
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}


class CartItemView(BaseModel):
    """Cart item enriched with product details for the frontend — avoids a
    second round trip from the client to fetch each product."""

    product_id: str
    name: str
    image_url: str | None
    unit_price: float
    quantity: int
    line_total: float
    in_stock: bool


class CartView(BaseModel):
    items: list[CartItemView]
    subtotal: float
