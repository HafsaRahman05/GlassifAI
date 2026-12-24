from typing import Literal

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel, Field

from app.api.deps import oauth2_scheme
from app.core.security import decode_access_token
from app.db.mongodb import get_db
from app.models.user import UserInDB
from app.services.agent import handle_chat_message

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatMessageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    language: Literal["en-US", "ur-PK"] = "en-US"


class ProductSummary(BaseModel):
    id: str = Field(alias="_id")
    name: str
    price: float
    discount_price: float | None
    image_url: str | None

    model_config = {"populate_by_name": True}


class ChatMessageResponse(BaseModel):
    reply: str
    products: list[ProductSummary]


async def _optional_user(
    token: str | None = Depends(oauth2_scheme),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> UserInDB | None:
    """The chatbot works for logged-out visitors too (product search, return
    policy) — only order-status lookups require a logged-in user. So auth
    here is optional rather than enforced by a dependency that 401s."""
    if token is None:
        return None
    payload = decode_access_token(token)
    if payload is None:
        return None
    try:
        doc = await db.users.find_one({"_id": ObjectId(payload["sub"])})
    except InvalidId:
        return None
    return UserInDB.model_validate(doc) if doc else None


@router.post("/message", response_model=ChatMessageResponse)
async def send_message(
    payload: ChatMessageRequest,
    current_user: UserInDB | None = Depends(_optional_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    result = await handle_chat_message(
        db, payload.message, current_user, payload.language
    )
    return ChatMessageResponse(**result)
