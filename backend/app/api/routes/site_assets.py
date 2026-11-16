from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.db.mongodb import get_db

router = APIRouter(prefix="/site-assets", tags=["site assets"])


class SiteAssetResponse(BaseModel):
    url: str | None


@router.get("/homepage-hero", response_model=SiteAssetResponse)
async def get_homepage_hero(db: AsyncIOMotorDatabase = Depends(get_db)):
    asset = await db.site_assets.find_one({"_id": "homepage_hero"})
    return SiteAssetResponse(url=asset.get("url") if asset else None)


@router.get("/logo", response_model=SiteAssetResponse)
async def get_logo(db: AsyncIOMotorDatabase = Depends(get_db)):
    asset = await db.site_assets.find_one({"_id": "logo"})
    return SiteAssetResponse(url=asset.get("url") if asset else None)
