"""Add the four virtual try-on demo frames without removing existing products.

Run with: python -m app.db.seed_tryon_demo
"""

import asyncio
from datetime import datetime, timezone
from pathlib import Path

from app.db.indexes import ensure_indexes
from app.db.mongodb import close_mongo_connection, connect_to_mongo, database
from app.services.cloudinary_storage import is_cloudinary_url, upload_image
from starlette.concurrency import run_in_threadpool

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
        "_image_file": "demo-steel-rectangle.jpg",
        "_tryon_image_file": "tryon/demo-steel-rectangle.png",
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
        "_image_file": "demo-bold-black.jpg",
        "_tryon_image_file": "tryon/demo-bold-black.png",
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
        "_image_file": "demo-round-gold.jpg",
        "_tryon_image_file": "tryon/demo-round-gold.png",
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
        "_image_file": "demo-black-aviator.jpg",
        "_tryon_image_file": "tryon/demo-black-aviator.png",
        "stock": 14,
    },
]

PRODUCT_IMAGE_DIRECTORY = (
    Path(__file__).resolve().parents[3] / "frontend" / "public" / "products"
)
LOGO_IMAGE_PATH = (
    Path(__file__).resolve().parents[3]
    / "frontend"
    / "public"
    / "images"
    / "logo-mark.svg"
)
HOMEPAGE_HERO_PATH = (
    Path(__file__).resolve().parents[3]
    / "frontend"
    / "public"
    / "images"
    / "hero-eyewear.png"
)


async def seed() -> None:
    await connect_to_mongo()
    try:
        db = database.db
        assert db is not None
        await ensure_indexes(db)

        now = datetime.now(timezone.utc)
        inserted = 0
        for product in DEMO_PRODUCTS:
            existing = await db.products.find_one({"name": product["name"]})
            existing_images = existing.get("image_urls", []) if existing else []
            cloudinary_images = [
                url for url in existing_images if is_cloudinary_url(url)
            ]
            tryon_url = (
                existing.get("tryon_image_url")
                if existing and is_cloudinary_url(existing.get("tryon_image_url", ""))
                else None
            )

            if not cloudinary_images:
                image_path = PRODUCT_IMAGE_DIRECTORY / product["_image_file"]
                image_url = await run_in_threadpool(
                    upload_image, image_path.read_bytes(), "product_image"
                )
                cloudinary_images = [image_url]
            if tryon_url is None:
                tryon_path = PRODUCT_IMAGE_DIRECTORY / product["_tryon_image_file"]
                tryon_url = await run_in_threadpool(
                    upload_image, tryon_path.read_bytes(), "tryon_image"
                )

            product_data = {
                key: value for key, value in product.items() if not key.startswith("_")
            }
            product_data["image_urls"] = cloudinary_images
            product_data["tryon_image_url"] = tryon_url

            if existing:
                await db.products.update_one(
                    {"_id": existing["_id"]},
                    {
                        "$set": {
                            "image_urls": product_data["image_urls"],
                            "tryon_image_url": product_data["tryon_image_url"],
                        }
                    },
                )
            else:
                await db.products.insert_one(
                    {
                        **product_data,
                        "rating_avg": 0.0,
                        "rating_count": 0,
                        "created_at": now,
                    }
                )
                inserted += 1

        hero = await db.site_assets.find_one({"_id": "homepage_hero"})
        hero_url = hero.get("url") if hero else None
        if not is_cloudinary_url(hero_url):
            hero_url = await run_in_threadpool(
                upload_image, HOMEPAGE_HERO_PATH.read_bytes(), "extra_images"
            )
        await db.site_assets.update_one(
            {"_id": "homepage_hero"},
            {
                "$set": {
                    "url": hero_url,
                    "updated_at": now,
                }
            },
            upsert=True,
        )

        logo = await db.site_assets.find_one({"_id": "logo"})
        logo_url = logo.get("url") if logo else None
        if not is_cloudinary_url(logo_url):
            logo_url = await run_in_threadpool(
                upload_image, LOGO_IMAGE_PATH.read_bytes(), "logo_image"
            )
        await db.site_assets.update_one(
            {"_id": "logo"},
            {
                "$set": {
                    "url": logo_url,
                    "updated_at": now,
                }
            },
            upsert=True,
        )

        print(
            f"Added {inserted} new try-on demo products; Cloudinary URLs were "
            "saved for product, try-on, logo, and hero images."
        )
    finally:
        await close_mongo_connection()


if __name__ == "__main__":
    asyncio.run(seed())
