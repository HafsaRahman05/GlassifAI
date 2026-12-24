from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.user import UserInDB
from app.services import agent_tools
from app.services.agent_router import classify_intent, extract_search_filters
from app.services.llm import LLMUnavailableError, generate_reply

SYSTEM_PROMPT = (
    "You are the shopping assistant for Eynak Onliine, an eyewear store. "
    "You will be given factual data retrieved from the store's database. "
    "Turn it into a short, friendly, natural-language reply (2-4 sentences). "
    "Never invent products, prices, stock levels, or order statuses that "
    "are not in the data you were given. If the data says there are no "
    "results, say so plainly — do not suggest alternatives that aren't in "
    "the data. Do not use markdown."
)


def _product_summary(doc: dict) -> dict:
    return {
        "_id": str(doc["_id"]),
        "name": doc["name"],
        "price": doc["price"],
        "discount_price": doc.get("discount_price"),
        "image_url": doc["image_urls"][0] if doc.get("image_urls") else None,
    }


async def _phrase(user_prompt: str, fallback: str, language: str) -> str:
    """Try the local LLM for natural phrasing; fall back to a deterministic
    template if Ollama isn't running. The chatbot must still work, in a
    reduced form, with zero AI infrastructure installed."""
    language_instruction = (
        "Reply in natural Pakistani Urdu using Urdu script."
        if language == "ur-PK"
        else "Reply in English."
    )
    try:
        return await generate_reply(
            f"{SYSTEM_PROMPT} {language_instruction}", user_prompt
        )
    except LLMUnavailableError:
        return fallback


async def handle_chat_message(
    db: AsyncIOMotorDatabase,
    message: str,
    current_user: UserInDB | None,
    language: str = "en-US",
) -> dict:
    intent = classify_intent(message)

    if intent == "return_policy":
        policy = agent_tools.tool_get_return_policy()
        fallback = (
            "آپ ڈیلیوری کے 30 دن کے اندر کوئی بھی غیر استعمال شدہ چیز مکمل رقم کی "
            "واپسی کے لیے واپس کر سکتے ہیں۔ نسخے والے لینز صرف مینوفیکچرنگ خرابی "
            "کی صورت میں واپس کیے جا سکتے ہیں۔ واپسی شروع کرنے کے لیے My Orders "
            "میں آرڈر کھولیں اور 'Request Return' منتخب کریں۔"
            if language == "ur-PK"
            else policy
        )
        reply = await _phrase(
            f"The user asked about returns. Our policy: {policy}",
            fallback,
            language,
        )
        return {"reply": reply, "products": []}

    if intent == "order_status":
        if current_user is None:
            return {
                "reply": (
                    "آپ کے آرڈر کی معلومات دیکھنے کے لیے براہِ کرم لاگ اِن کریں۔"
                    if language == "ur-PK"
                    else "Please log in so I can look up your order status."
                ),
                "products": [],
            }
        order = await agent_tools.tool_get_order_status(db, current_user.id, None)
        if order is None:
            fallback = (
                "مجھے ابھی آپ کے اکاؤنٹ پر کوئی آرڈر نہیں ملا۔"
                if language == "ur-PK"
                else "I couldn't find any orders on your account yet."
            )
            reply = await _phrase(
                "The user asked about their order status, but they have no orders "
                "in the database. Tell them that plainly.",
                fallback,
                language,
            )
            return {"reply": reply, "products": []}

        status_label = order["status"].replace("_", " ")
        fallback = (
            f"آپ کا تازہ ترین آرڈر (#{str(order['_id'])[-8:]}) اس وقت "
            f"{status_label} ہے۔"
            if language == "ur-PK"
            else f"Your most recent order (#{str(order['_id'])[-8:]}) is currently: {status_label}."
        )
        reply = await _phrase(
            f"The user asked about their order status. Order id ending "
            f"{str(order['_id'])[-8:]}, current status: {status_label}. "
            f"Report only this fact.",
            fallback,
            language,
        )
        return {"reply": reply, "products": []}

    # intent is 'search' or 'recommend' — both go through Smart Search
    # filter extraction and the same catalog query.
    filters = extract_search_filters(message)
    if intent == "recommend":
        docs = await agent_tools.tool_recommend_products(db, filters)
    else:
        docs = await agent_tools.tool_search_products(db, filters)

    if not docs:
        fallback = (
            "اس تلاش سے ملتی جلتی کوئی چیز نہیں ملی۔ قیمت یا رنگ جیسا کوئی فلٹر "
            "ہٹا کر دوبارہ کوشش کریں۔"
            if language == "ur-PK"
            else "I couldn't find any products matching that. Try loosening a filter, like the price or color."
        )
        reply = await _phrase(
            f"The user searched with these filters: {filters}. No products "
            f"matched. Tell them plainly and suggest trying fewer filters.",
            fallback,
            language,
        )
        return {"reply": reply, "products": []}

    names = ", ".join(d["name"] for d in docs[:3])
    fallback = (
        f"یہ فریمز ملے ہیں: {names}"
        + (f"، اور {len(docs) - 3} مزید۔" if len(docs) > 3 else "۔")
        if language == "ur-PK"
        else f"Here's what I found: {names}"
        + (f", and {len(docs) - 3} more." if len(docs) > 3 else ".")
    )
    reply = await _phrase(
        f"The user searched with filters: {filters}. Found {len(docs)} "
        f"products: {[{'name': d['name'], 'price': d['price']} for d in docs]}. "
        f"Present these results naturally in 1-2 sentences, don't list every field.",
        fallback,
        language,
    )
    return {"reply": reply, "products": [_product_summary(d) for d in docs]}
