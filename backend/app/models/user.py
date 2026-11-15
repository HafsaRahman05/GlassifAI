from datetime import datetime, timezone
from enum import Enum

from pydantic import BaseModel, EmailStr, Field

from app.models.common import PyObjectId


class UserRole(str, Enum):
    customer = "customer"
    admin = "admin"


class Address(BaseModel):
    label: str
    line1: str
    city: str
    postal_code: str
    phone: str


class UserBase(BaseModel):
    name: str
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(min_length=8)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserInDB(UserBase):
    id: PyObjectId = Field(alias="_id")
    password_hash: str
    role: UserRole = UserRole.customer
    addresses: list[Address] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"populate_by_name": True}


class UserPublic(UserBase):
    """What the API returns — never includes password_hash."""

    id: PyObjectId = Field(alias="_id")
    role: UserRole
    addresses: list[Address] = []

    model_config = {"populate_by_name": True}
