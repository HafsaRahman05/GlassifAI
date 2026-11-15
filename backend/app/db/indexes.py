from motor.motor_asyncio import AsyncIOMotorDatabase


async def ensure_indexes(db: AsyncIOMotorDatabase) -> None:
    """
    Creates all indexes required by the schema in the architecture review.
    Safe to call on every startup — create_index is a no-op if the index
    already exists with the same spec.
    """

    await db.users.create_index("email", unique=True)

    await db.products.create_index("category")
    await db.products.create_index("frame_shape")
    await db.products.create_index("frame_color")
    await db.products.create_index("price")
    await db.products.create_index([("name", "text"), ("description", "text")])

    await db.carts.create_index("user_id", unique=True)

    await db.orders.create_index("user_id")

    await db.reviews.create_index("product_id")

    await db.wishlist.create_index("user_id", unique=True)
