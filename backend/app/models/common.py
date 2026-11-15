from typing import Annotated, Any

from bson import ObjectId
from pydantic import BeforeValidator

# Lets Pydantic models accept a Mongo ObjectId (from the DB) or a string
# (from JSON) and always serialize it back out as a plain string in API
# responses. Used as: id: PyObjectId = Field(alias="_id")
PyObjectId = Annotated[str, BeforeValidator(str)]


def validate_object_id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise ValueError(f"'{value}' is not a valid ObjectId")
    return ObjectId(value)
