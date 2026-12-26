from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import admin, auth, cart, chat, health, orders, products, reviews, site_assets, stylist, wishlist
from app.core.config import settings
from app.db.indexes import ensure_indexes
from app.db.mongodb import close_mongo_connection, connect_to_mongo, database


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await connect_to_mongo()
    assert database.db is not None
    await ensure_indexes(database.db)
    yield
    # Shutdown
    await close_mongo_connection()


app = FastAPI(
    title="Eynak Online API",
    description="Backend for the AI-Powered Eyewear E-Commerce Platform.",
    version="0.1.0",
    lifespan=lifespan,
)

local_frontend_origins = {
    "http://localhost:3000",
    "http://127.0.0.1:3000",
}
configured_frontend_origin = settings.frontend_origin.rstrip("/")
allowed_frontend_origins = (
    sorted(local_frontend_origins)
    if configured_frontend_origin in local_frontend_origins
    else [configured_frontend_origin]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Route registration.
# Each feature module (auth, products, cart, orders, chat, stylist, admin...)
# gets its own router in app/api/routes/, added here as each phase is built.
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(wishlist.router)
app.include_router(orders.router)
app.include_router(reviews.router)
app.include_router(chat.router)
app.include_router(stylist.router)
app.include_router(admin.router)
app.include_router(site_assets.router)
