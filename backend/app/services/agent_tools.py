from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.services.products import list_products, to_object_id

RETURN_POLICY_TEXT = (
    "You can return any unworn item within 30 days of delivery for a full "
    "refund. Prescription lenses are returnable only if there's a "
    "manufacturing defect. To start a return, go to My Orders, open the "
    "order, and select 'Request Return'."
)


async def tool_search_products(db: AsyncIOMotorDatabase, filters: dict) -> list[dict]:
    """Tool: search_products() — the only way the agent is allowed to query
    the catalog. Always goes through the same filtering logic as the Shop
    page, so chatbot results and Shop page results never disagree."""
    docs, _ = await list_products(
        db,
        category=filters.get("category"),
        frame_shape=filters.get("frame_shape"),
        frame_color=filters.get("frame_color"),
        gender=filters.get("gender"),
        price_min=filters.get("price_min"),
        price_max=filters.get("price_max"),
        search=filters.get("search"),
        sort="newest",
        page=1,
        page_size=6,
    )
    return docs


async def tool_get_product_details(db: AsyncIOMotorDatabase, product_id: str) -> dict | None:
    """Tool: get_product_details()"""
    try:
        oid = to_object_id(product_id)
    except ValueError:
        return None
    return await db.products.find_one({"_id": oid})


async def tool_recommend_products(db: AsyncIOMotorDatabase, filters: dict) -> list[dict]:
    """Tool: recommend_products() — same underlying query as search, kept as
    a separate named tool because the agent's system prompt treats
    'recommend me something' and 'search for X' as distinct intents, even
    though today they resolve to the same deterministic catalog query."""
    return await tool_search_products(db, filters)


async def tool_get_order_status(
    db: AsyncIOMotorDatabase, user_id: str, order_id: str | None
) -> dict | None:
    """Tool: get_order_status() — scoped to the requesting user's own
    orders only, and never guesses a status the database doesn't have."""
    query: dict = {"user_id": user_id}
    if order_id:
        try:
            query["_id"] = ObjectId(order_id)
        except InvalidId:
            return None
        return await db.orders.find_one(query)

    # No specific order id given — return the most recent order.
    return await db.orders.find_one(query, sort=[("created_at", -1)])


def tool_get_return_policy() -> str:
    """Tool: get_return_policy() — static company policy, not user data,
    so no database lookup is needed; still routed through a tool function
    rather than hardcoded into the LLM prompt, keeping the 'facts come from
    tools, not the model' rule consistent everywhere."""
    return RETURN_POLICY_TEXT


async def tool_check_inventory(db: AsyncIOMotorDatabase, product_id: str) -> int | None:
    """Tool: check_inventory()"""
    product = await tool_get_product_details(db, product_id)
    return product["stock"] if product else None
