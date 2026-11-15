"""Add the four virtual try-on demo frames without removing existing products.

Run with: python -m app.db.seed_tryon_demo
"""

import asyncio
from datetime import datetime, timezone

from app.db.indexes import ensure_indexes
from app.db.mongodb import close_mongo_connection, connect_to_mongo, database

DEMO_PRODUCTS = [
    {
        "name": "Studio Steel Rectangle",
        "description": "Lightweight gunmetal rectangular frames with a clean, everyday profile.",
        "price": 89.0,
        "discount_price": None,
        "category": "eyeglasses",
        "gender": "unisex",
        "frame_shape": "rectangle",
        "frame_width": "medium",
        "frame_color": "gunmetal",
        "material": "metal",
        "style": "modern",
        "brand": "Eynak Studio",
        "image_urls": ["/products/demo-steel-rectangle.jpg"],
        "tryon_image_url": "/products/tryon/demo-steel-rectangle.png",
        "stock": 20,
    },
    {
        "name": "Studio Bold Black",
        "description": "Bold black square frames with a confident, versatile shape.",
        "price": 84.0,
        "discount_price": None,
        "category": "eyeglasses",
        "gender": "unisex",
        "frame_shape": "square",
        "frame_width": "wide",
        "frame_color": "black",
        "material": "acetate",
        "style": "bold",
        "brand": "Eynak Studio",
        "image_urls": ["/products/demo-bold-black.jpg"],
        "tryon_image_url": "/products/tryon/demo-bold-black.png",
        "stock": 18,
    },
    {
        "name": "Studio Round Gold",
        "description": "Fine gold-tone round frames with a lightweight metal construction.",
        "price": 79.0,
        "discount_price": None,
        "category": "eyeglasses",
        "gender": "unisex",
        "frame_shape": "round",
        "frame_width": "medium",
        "frame_color": "gold",
        "material": "metal",
        "style": "minimal",
        "brand": "Eynak Studio",
        "image_urls": ["/products/demo-round-gold.jpg"],
        "tryon_image_url": "/products/tryon/demo-round-gold.png",
        "stock": 16,
    },
    {
        "name": "Studio Black Aviator",
        "description": "A lightweight black aviator frame with a classic double-bridge silhouette.",
        "price": 95.0,
        "discount_price": None,
        "category": "sunglasses",
        "gender": "unisex",
        "frame_shape": "aviator",
        "frame_width": "wide",
        "frame_color": "black",
        "material": "metal",
        "style": "classic",
        "brand": "Eynak Studio",
        "image_urls": ["/products/demo-black-aviator.jpg"],
        "tryon_image_url": "/products/tryon/demo-black-aviator.png",
        "stock": 14,
    },
]


async def seed() -> None:
    await connect_to_mongo()
    try:
        db = database.db
        assert db is not None
        await ensure_indexes(db)

        now = datetime.now(timezone.utc)
        inserted = 0
        for product in DEMO_PRODUCTS:
            result = await db.products.update_one(
                {"name": product["name"]},
                {
                    "$setOnInsert": {
                        **product,
                        "rating_avg": 0.0,
                        "rating_count": 0,
                        "created_at": now,
                    }
                },
                upsert=True,
            )
            inserted += result.upserted_id is not None

        print(f"Added {inserted} new try-on demo products; existing products were preserved.")
    finally:
        await close_mongo_connection()


if __name__ == "__main__":
    asyncio.run(seed())
