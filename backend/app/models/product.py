from datetime import datetime, timezone
from enum import Enum

from pydantic import BaseModel, Field

from app.models.common import PyObjectId


class Gender(str, Enum):
    men = "men"
    women = "women"
    unisex = "unisex"


class FrameShape(str, Enum):
    round = "round"
    square = "square"
    rectangle = "rectangle"
    oval = "oval"
    cat_eye = "cat_eye"
    aviator = "aviator"


class ProductBase(BaseModel):
    name: str
    description: str
    price: float = Field(gt=0)
    discount_price: float | None = Field(default=None, gt=0)
    category: str  # e.g. "sunglasses" | "eyeglasses" | "accessories"
    gender: Gender
    frame_shape: FrameShape
    frame_width: str  # "narrow" | "medium" | "wide"
    frame_color: str
    material: str
    style: str  # e.g. "classic", "minimal", "bold"
    brand: str
    image_urls: list[str] = []
    tryon_image_url: str | None = None
    tryon_model_url: str | None = None
    stock: int = Field(ge=0, default=0)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    """All fields optional — partial update for admin PUT/PATCH."""

    name: str | None = None
    description: str | None = None
    price: float | None = None
    discount_price: float | None = None
    category: str | None = None
    gender: Gender | None = None
    frame_shape: FrameShape | None = None
    frame_width: str | None = None
    frame_color: str | None = None
    material: str | None = None
    style: str | None = None
    brand: str | None = None
    image_urls: list[str] | None = None
    tryon_image_url: str | None = None
    tryon_model_url: str | None = None
    stock: int | None = None


class ProductInDB(ProductBase):
    id: PyObjectId = Field(alias="_id")
    rating_avg: float = 0.0
    rating_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}