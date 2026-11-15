from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.db.mongodb import get_db
from app.services.llm import LLMUnavailableError, generate_reply
from app.services.products import to_object_id
from app.services.stylist import compute_compatibility

router = APIRouter(prefix="/stylist", tags=["stylist"])

STYLIST_SYSTEM_PROMPT = (
    "You are a friendly eyewear stylist. You will be given a structured "
    "compatibility result (already calculated, not your job to calculate) "
    "between a customer's face shape and a pair of glasses. Write a short, "
    "warm explanation (2-3 sentences) of why this is or isn't a great "
    "match, based only on the facts given. Do not state or imply a "
    "numeric accuracy percentage. Do not claim certainty — frame it as a "
    "style recommendation, not a guarantee. Do not use markdown."
)


class StylistAnalyzeRequest(BaseModel):
    face_shape: str
    face_width: str
    product_id: str


class StylistAnalyzeResponse(BaseModel):
    compatibility: str
    explanation: str
    face_shape: str
    frame_shape: str


def _fallback_explanation(result: dict, product_name: str) -> str:
    level = result["compatibility"]
    if level == "High":
        base = f"The {result['frame_shape'].replace('_', ' ')} shape of {product_name} pairs nicely with a {result['face_shape']} face — a solid pick."
    elif level == "Medium":
        base = f"{product_name} is a reasonable match for a {result['face_shape']} face, though not the most flattering shape available."
    else:
        base = f"{product_name} may not be the most flattering shape for a {result['face_shape']} face — you might prefer something more contrasting."
    if result["width_mismatch"]:
        base += " The frame width may also be a bit off for your face width."
    return base


@router.post("/analyze", response_model=StylistAnalyzeResponse)
async def analyze(
    payload: StylistAnalyzeRequest, db: AsyncIOMotorDatabase = Depends(get_db)
):
    try:
        oid = to_object_id(payload.product_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    product = await db.products.find_one({"_id": oid})
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    result = compute_compatibility(
        payload.face_shape, payload.face_width, product["frame_shape"], product["frame_width"]
    )
    fallback = _fallback_explanation(result, product["name"])

    try:
        explanation = await generate_reply(
            STYLIST_SYSTEM_PROMPT,
            f"Compatibility result: {result}. Product name: {product['name']}. "
            f"Explain this to the customer.",
        )
    except LLMUnavailableError:
        explanation = fallback

    return StylistAnalyzeResponse(
        compatibility=result["compatibility"],
        explanation=explanation,
        face_shape=payload.face_shape,
        frame_shape=product["frame_shape"],
    )
