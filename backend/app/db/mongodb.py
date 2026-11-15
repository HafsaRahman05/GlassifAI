from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.core.config import settings


class Database:
    """
    Holds the single Motor client/database instance for the app's lifetime.
    Connected on startup and closed on shutdown (see app/main.py).
    """

    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None


database = Database()


async def connect_to_mongo() -> None:
    database.client = AsyncIOMotorClient(settings.mongodb_uri)
    database.db = database.client[settings.mongodb_db_name]


async def close_mongo_connection() -> None:
    if database.client:
        database.client.close()


def get_db() -> AsyncIOMotorDatabase:
    """
    Dependency-injectable accessor for routes:
        db: AsyncIOMotorDatabase = Depends(get_db)
    """
    if database.db is None:
        raise RuntimeError("Database not initialized — connect_to_mongo() was not called.")
    return database.db
