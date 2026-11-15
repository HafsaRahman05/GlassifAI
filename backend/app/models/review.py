from datetime import datetime, timezone

from pydantic import BaseModel, Field

from app.models.common import PyObjectId


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=1, max_length=1000)


class ReviewInDB(BaseModel):
    id: PyObjectId = Field(alias="_id")
    user_id: str
    user_name: str
    product_id: str
    rating: int
    comment: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}


class WishlistInDB(BaseModel):
    id: PyObjectId = Field(alias="_id")
    user_id: str
    product_ids: list[str] = []

    model_config = {"populate_by_name": True}
