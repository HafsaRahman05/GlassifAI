from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check() -> dict:
    """Simple liveness check used by the README setup steps and CI later on."""
    return {"status": "ok"}
