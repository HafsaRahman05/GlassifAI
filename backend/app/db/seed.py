"""
Populates the `products` collection with sample data so every later phase
(catalog, search, cart, try-on, stylist) has something real to work with.

Run with:  python -m app.db.seed
Safe to re-run — clears and re-inserts `products` each time.

The starter catalog has no product photography. Add product images through
the admin panel so Cloudinary URLs are stored with each product.
"""

import asyncio
from datetime import datetime, timezone

from app.core.config import settings
from app.db.indexes import ensure_indexes
from app.db.mongodb import close_mongo_connection, connect_to_mongo, database

SAMPLE_PRODUCTS = [
    {
        "name": "Wayfarer Classic",
        "description": "A timeless square frame with bold acetate temples. Reliable everyday sunglasses that suit most face shapes.",
        "price": 89.0,
        "discount_price": None,
        "category": "sunglasses",
        "gender": "unisex",
        "frame_shape": "square",
        "frame_width": "medium",
        "frame_color": "black",
        "material": "acetate",
        "style": "classic",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 24,
    },
    {
        "name": "Oval Gold Line",
        "description": "Slim metal oval frame with a thin gold-tone bridge. Understated and lightweight for daily wear.",
        "price": 76.0,
        "discount_price": 65.0,
        "category": "sunglasses",
        "gender": "unisex",
        "frame_shape": "oval",
        "frame_width": "narrow",
        "frame_color": "gold",
        "material": "metal",
        "style": "minimal",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 15,
    },
    {
        "name": "Round Tortoise",
        "description": "Round tortoiseshell-pattern frame, a retro-inspired silhouette that pairs well with softer, angular faces.",
        "price": 82.0,
        "discount_price": None,
        "category": "sunglasses",
        "gender": "unisex",
        "frame_shape": "round",
        "frame_width": "medium",
        "frame_color": "tortoise",
        "material": "acetate",
        "style": "vintage",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 18,
    },
    {
        "name": "Rectangle Steel",
        "description": "Clean rectangular metal frame with a matte finish. A versatile shape for a polished, everyday look.",
        "price": 94.0,
        "discount_price": None,
        "category": "eyeglasses",
        "gender": "men",
        "frame_shape": "rectangle",
        "frame_width": "wide",
        "frame_color": "gunmetal",
        "material": "metal",
        "style": "modern",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 20,
    },
    {
        "name": "Cat-Eye Rose",
        "description": "Softly upswept cat-eye frame in a warm rose acetate. Adds a feminine, retro accent to any outfit.",
        "price": 88.0,
        "discount_price": 74.0,
        "category": "sunglasses",
        "gender": "women",
        "frame_shape": "cat_eye",
        "frame_width": "medium",
        "frame_color": "rose",
        "material": "acetate",
        "style": "bold",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 12,
    },
    {
        "name": "Aviator Original",
        "description": "The original teardrop aviator shape in polished gold metal with green lenses.",
        "price": 99.0,
        "discount_price": None,
        "category": "sunglasses",
        "gender": "unisex",
        "frame_shape": "aviator",
        "frame_width": "medium",
        "frame_color": "gold",
        "material": "metal",
        "style": "classic",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 22,
    },
    {
        "name": "Minimal Round Silver",
        "description": "A pared-back round frame in brushed silver metal, built for a light-on-the-face everyday feel.",
        "price": 71.0,
        "discount_price": None,
        "category": "eyeglasses",
        "gender": "unisex",
        "frame_shape": "round",
        "frame_width": "narrow",
        "frame_color": "silver",
        "material": "metal",
        "style": "minimal",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 30,
    },
    {
        "name": "Bold Square Onyx",
        "description": "Oversized square frame in matte black, made for a statement look.",
        "price": 92.0,
        "discount_price": None,
        "category": "sunglasses",
        "gender": "men",
        "frame_shape": "square",
        "frame_width": "wide",
        "frame_color": "black",
        "material": "acetate",
        "style": "bold",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 9,
    },
    {
        "name": "Everyday Oval Brown",
        "description": "Warm brown acetate oval frame, sized for narrower faces and daily prescription wear.",
        "price": 68.0,
        "discount_price": 59.0,
        "category": "eyeglasses",
        "gender": "women",
        "frame_shape": "oval",
        "frame_width": "narrow",
        "frame_color": "brown",
        "material": "acetate",
        "style": "classic",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 17,
    },
    {
        "name": "Clear Rim Rectangle",
        "description": "Translucent rectangular frame with a light, modern feel — suits most face widths.",
        "price": 79.0,
        "discount_price": None,
        "category": "eyeglasses",
        "gender": "unisex",
        "frame_shape": "rectangle",
        "frame_width": "medium",
        "frame_color": "clear",
        "material": "plastic",
        "style": "modern",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 26,
    },
    {
        "name": "Sport Wrap Black",
        "description": "Lightweight wraparound frame built for active use, with a secure, wide fit.",
        "price": 64.0,
        "discount_price": None,
        "category": "sunglasses",
        "gender": "men",
        "frame_shape": "rectangle",
        "frame_width": "wide",
        "frame_color": "black",
        "material": "plastic",
        "style": "sport",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 14,
    },
    {
        "name": "Chain Accessory — Amber Beads",
        "description": "A glasses chain with amber and gold-tone beads, to keep your frames close when not in use.",
        "price": 22.0,
        "discount_price": None,
        "category": "accessories",
        "gender": "unisex",
        "frame_shape": "round",
        "frame_width": "medium",
        "frame_color": "amber",
        "material": "beaded",
        "style": "classic",
        "brand": "Eynak Studio",
        "image_urls": [],
        "tryon_image_url": None,
        "stock": 40,
    },
]


async def seed() -> None:
    await connect_to_mongo()
    db = database.db
    assert db is not None

    await ensure_indexes(db)

    result = await db.products.delete_many({})
    print(f"Cleared {result.deleted_count} existing products.")

    now = datetime.now(timezone.utc)
    docs = [
        {**product, "rating_avg": 0.0, "rating_count": 0, "created_at": now}
        for product in SAMPLE_PRODUCTS
    ]
    insert_result = await db.products.insert_many(docs)
    print(f"Inserted {len(insert_result.inserted_ids)} products into '{settings.mongodb_db_name}'.")

    await close_mongo_connection()


if __name__ == "__main__":
    asyncio.run(seed())
