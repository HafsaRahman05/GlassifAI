"""Upload local GLB files to Cloudinary and add them to the product catalog.

Run from the backend directory with:
    python -m app.db.import_3d_products "C:\\Users\\DELL\\Downloads\\3D frames"

Existing products with the same generated name and brand are updated in place.
"""

import argparse
import asyncio
import os
import re
import subprocess
import tempfile
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from app.core.config import settings
from app.db.mongodb import close_mongo_connection, connect_to_mongo, database
from app.services.cloudinary_storage import (
    CloudinaryNotConfiguredError,
    CloudinaryUploadError,
    is_cloudinary_url,
    upload_model,
)

BRAND = "Eynak Studio"
DEFAULT_PRICE = 89.0
DEFAULT_STOCK = 20
MAX_CLOUDINARY_FILE_BYTES = 10 * 1024 * 1024


def product_name(filename: str) -> str:
    words = re.sub(r"[_-]+", " ", Path(filename).stem).split()
    return " ".join(word if word.isdigit() else word.capitalize() for word in words)


def product_shape(filename: str) -> str:
    name = Path(filename).stem.lower().replace("-", "_")
    if "cat_eye" in name or "cateye" in name:
        return "cat_eye"
    if "aviator" in name:
        return "aviator"
    if "square" in name:
        return "square"
    if "rectangle" in name or "rectangular" in name:
        return "rectangle"
    if "oval" in name:
        return "oval"
    if "round" in name or "heart" in name or "circle" in name:
        return "round"
    return "rectangle"


def product_category(filename: str) -> str:
    name = Path(filename).stem.lower()
    return "sunglasses" if "sun" in name or "shade" in name else "eyeglasses"


def product_details(filename: str, model_url: str) -> dict:
    name = product_name(filename)
    return {
        "name": name,
        "description": f"{name}, with an interactive 3D preview and virtual try-on.",
        "price": DEFAULT_PRICE,
        "discount_price": None,
        "category": product_category(filename),
        "gender": "unisex",
        "frame_shape": product_shape(filename),
        "frame_width": "medium",
        "frame_color": "assorted",
        "material": "not specified",
        "style": "3D collection",
        "brand": BRAND,
        "image_urls": [],
        "tryon_image_url": None,
        "tryon_model_url": model_url,
        "stock": DEFAULT_STOCK,
    }


@contextmanager
def optimized_model(path: Path):
    if path.stat().st_size <= MAX_CLOUDINARY_FILE_BYTES:
        yield path
        return

    with tempfile.TemporaryDirectory(prefix="eynak-glb-") as temp_dir:
        output_path = Path(temp_dir) / "optimized.glb"
        command = [
            "cmd.exe",
            "/d",
            "/c",
            "npx.cmd",
        ] if os.name == "nt" else ["npx"]
        command.extend([
            "--yes",
            "@gltf-transform/cli",
            "optimize",
            str(path),
            str(output_path),
            "--compress",
            "meshopt",
            "--texture-compress",
            "webp",
            "--texture-size",
            "1024",
            "--simplify",
            "false",
            "--flatten",
            "false",
            "--instance",
            "false",
            "--palette",
            "false",
            "--join",
            "false",
            "--weld",
            "false",
        ])
        env = os.environ.copy()
        env["NODE_OPTIONS"] = "--max-old-space-size=1024"
        result = subprocess.run(
            command, capture_output=True, text=True, check=False, env=env
        )
        if result.returncode:
            output = (result.stderr + "\n" + result.stdout).strip()
            raise RuntimeError(f"Could not optimize {path.name}: {output}")

        if output_path.stat().st_size > MAX_CLOUDINARY_FILE_BYTES:
            raise ValueError(
                f"Optimized {path.name} is still larger than Cloudinary's "
                "10 MB upload limit."
            )
        print(
            f"Optimized {path.name}: {path.stat().st_size // 1024} KB -> "
            f"{output_path.stat().st_size // 1024} KB"
        )
        yield output_path


async def import_models(asset_dir: Path) -> None:
    if not all(
        (
            settings.cloudinary_cloud_name,
            settings.cloudinary_api_key,
            settings.cloudinary_api_secret,
        )
    ):
        raise CloudinaryNotConfiguredError(
            "Set Cloudinary credentials in backend/.env before importing models."
        )

    files = sorted(
        (path for path in asset_dir.iterdir() if path.is_file() and path.suffix.lower() == ".glb"),
        key=lambda path: path.name.casefold(),
    )
    if not files:
        raise FileNotFoundError(f"No .glb files found in {asset_dir}")

    await connect_to_mongo()
    db = database.db
    if db is None:
        raise RuntimeError("MongoDB did not initialize.")

    try:
        print(f"Importing {len(files)} GLB models into '{settings.mongodb_db_name}'.")
        for path in files:
            name = product_name(path.name)
            existing = await db.products.find_one({"name": name, "brand": BRAND})
            model_url = existing.get("tryon_model_url") if existing else None
            if not is_cloudinary_url(model_url):
                with optimized_model(path) as upload_path:
                    model_url = upload_model(str(upload_path), path.name)

            values = product_details(path.name, model_url)
            if existing:
                await db.products.update_one(
                    {"_id": existing["_id"]},
                    {
                        "$set": {
                        "tryon_model_url": model_url,
                        "category": values["category"],
                        "frame_shape": values["frame_shape"],
                        }
                    },
                )
            else:
                await db.products.insert_one(
                    {
                        **values,
                        "rating_avg": 0.0,
                        "rating_count": 0,
                        "created_at": datetime.now(timezone.utc),
                    }
                )
            print(f"Saved {name}: {model_url}")
    finally:
        await close_mongo_connection()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "asset_dir",
        nargs="?",
        type=Path,
        default=Path.home() / "Downloads" / "3D frames",
        help="Directory containing the supplied .glb files.",
    )
    args = parser.parse_args()
    if not args.asset_dir.is_dir():
        raise NotADirectoryError(f"3D model directory not found: {args.asset_dir}")
    asyncio.run(import_models(args.asset_dir))


if __name__ == "__main__":
    main()
