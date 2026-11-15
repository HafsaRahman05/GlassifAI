from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

SORT_OPTIONS = {
    "price_asc": [("price", 1)],
    "price_desc": [("price", -1)],
    "newest": [("created_at", -1)],
    "rating": [("rating_avg", -1)],
}


def to_object_id(product_id: str) -> ObjectId:
    try:
        return ObjectId(product_id)
    except InvalidId:
        raise ValueError(f"'{product_id}' is not a valid product id")


async def list_products(
    db: AsyncIOMotorDatabase,
    *,
    category: str | None = None,
    frame_shape: str | None = None,
    frame_color: str | None = None,
    gender: str | None = None,
    price_min: float | None = None,
    price_max: float | None = None,
    search: str | None = None,
    sort: str = "newest",
    page: int = 1,
    page_size: int = 12,
) -> tuple[list[dict], int]:
    query: dict = {}

    if category:
        query["category"] = category
    if frame_shape:
        query["frame_shape"] = frame_shape
    if frame_color:
        query["frame_color"] = frame_color
    if gender:
        query["gender"] = gender
    if price_min is not None or price_max is not None:
        price_filter: dict = {}
        if price_min is not None:
            price_filter["$gte"] = price_min
        if price_max is not None:
            price_filter["$lte"] = price_max
        query["price"] = price_filter
    if search:
        query["$text"] = {"$search": search}

    sort_spec = SORT_OPTIONS.get(sort, SORT_OPTIONS["newest"])
    skip = max(page - 1, 0) * page_size

    total = await db.products.count_documents(query)
    cursor = db.products.find(query).sort(sort_spec).skip(skip).limit(page_size)
    products = [doc async for doc in cursor]

    return products, total


async def get_product_by_id(db: AsyncIOMotorDatabase, product_id: str) -> dict | None:
    try:
        oid = to_object_id(product_id)
    except ValueError:
        return None
    return await db.products.find_one({"_id": oid})
