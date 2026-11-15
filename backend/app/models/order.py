from datetime import datetime, timezone
from enum import Enum

from pydantic import BaseModel, Field

from app.models.common import PyObjectId
from app.models.user import Address


class OrderStatus(str, Enum):
    processing = "processing"
    shipped = "shipped"
    out_for_delivery = "out_for_delivery"
    delivered = "delivered"


# The only forward transitions allowed — enforced in the orders service so
# an order's status can never move backward or skip in a way that would
# confuse order tracking or the chatbot.
ORDER_STATUS_SEQUENCE = [
    OrderStatus.processing,
    OrderStatus.shipped,
    OrderStatus.out_for_delivery,
    OrderStatus.delivered,
]


class OrderItem(BaseModel):
    product_id: str
    name: str
    price: float
    quantity: int


class StatusEvent(BaseModel):
    status: OrderStatus
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class OrderCreate(BaseModel):
    shipping_address: Address


class OrderInDB(BaseModel):
    id: PyObjectId = Field(alias="_id")
    user_id: str
    items: list[OrderItem]
    total_amount: float
    shipping_address: Address
    status: OrderStatus = OrderStatus.processing
    status_history: list[StatusEvent] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}
