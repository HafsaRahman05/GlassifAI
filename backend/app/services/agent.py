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


async def _phrase(user_prompt: str, fallback: str) -> str:
    """Try the local LLM for natural phrasing; fall back to a deterministic
    template if Ollama isn't running. The chatbot must still work, in a
    reduced form, with zero AI infrastructure installed."""
    try:
        return await generate_reply(SYSTEM_PROMPT, user_prompt)
    except LLMUnavailableError:
        return fallback


async def handle_chat_message(
    db: AsyncIOMotorDatabase, message: str, current_user: UserInDB | None
) -> dict:
    intent = classify_intent(message)

    if intent == "return_policy":
        policy = agent_tools.tool_get_return_policy()
        reply = await _phrase(
            f"The user asked about returns. Our policy: {policy}", policy
        )
        return {"reply": reply, "products": []}

    if intent == "order_status":
        if current_user is None:
            return {
                "reply": "Please log in so I can look up your order status.",
                "products": [],
            }
        order = await agent_tools.tool_get_order_status(db, current_user.id, None)
        if order is None:
            fallback = "I couldn't find any orders on your account yet."
            reply = await _phrase(
                "The user asked about their order status, but they have no orders "
                "in the database. Tell them that plainly.",
                fallback,
            )
            return {"reply": reply, "products": []}

        status_label = order["status"].replace("_", " ")
        fallback = f"Your most recent order (#{str(order['_id'])[-8:]}) is currently: {status_label}."
        reply = await _phrase(
            f"The user asked about their order status. Order id ending "
            f"{str(order['_id'])[-8:]}, current status: {status_label}. "
            f"Report only this fact.",
            fallback,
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
        fallback = "I couldn't find any products matching that. Try loosening a filter, like the price or color."
        reply = await _phrase(
            f"The user searched with these filters: {filters}. No products "
            f"matched. Tell them plainly and suggest trying fewer filters.",
            fallback,
        )
        return {"reply": reply, "products": []}

    names = ", ".join(d["name"] for d in docs[:3])
    fallback = f"Here's what I found: {names}" + (
        f", and {len(docs) - 3} more." if len(docs) > 3 else "."
    )
    reply = await _phrase(
        f"The user searched with filters: {filters}. Found {len(docs)} "
        f"products: {[{'name': d['name'], 'price': d['price']} for d in docs]}. "
        f"Present these results naturally in 1-2 sentences, don't list every field.",
        fallback,
    )
    return {"reply": reply, "products": [_product_summary(d) for d in docs]}
