from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.api.deps import get_current_admin
from app.db.mongodb import get_db
from app.models.order import OrderInDB
from app.models.user import UserInDB

router = APIRouter(
    prefix="/admin", tags=["admin"], dependencies=[Depends(get_current_admin)]
)

LOW_STOCK_THRESHOLD = 5


class DayPoint(BaseModel):
    label: str
    revenue: float
    orders: int


class AnalyticsSummary(BaseModel):
    total_revenue: float
    total_orders: int
    total_customers: int
    low_stock_count: int
    revenue_last_7_days: list[DayPoint]


@router.get("/analytics/summary", response_model=AnalyticsSummary)
async def get_analytics_summary(db: AsyncIOMotorDatabase = Depends(get_db)):
    orders = [doc async for doc in db.orders.find({})]
    total_revenue = round(sum(o["total_amount"] for o in orders), 2)
    total_orders = len(orders)
    total_customers = await db.users.count_documents({"role": "customer"})
    low_stock_count = await db.products.count_documents({"stock": {"$lte": LOW_STOCK_THRESHOLD}})

    # Revenue/order count per day for the last 7 days — computed in Python
    # rather than a Mongo aggregation pipeline; at academic-project data
    # volumes this is simpler to read and just as correct. A $group
    # aggregation would be the right call at production scale.
    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]
    by_day: dict = {d: {"revenue": 0.0, "orders": 0} for d in days}
    for o in orders:
        order_date = o["created_at"].date()
        if order_date in by_day:
            by_day[order_date]["revenue"] += o["total_amount"]
            by_day[order_date]["orders"] += 1

    revenue_last_7_days = [
        DayPoint(
            label=d.strftime("%a"),
            revenue=round(by_day[d]["revenue"], 2),
            orders=by_day[d]["orders"],
        )
        for d in days
    ]

    return AnalyticsSummary(
        total_revenue=total_revenue,
        total_orders=total_orders,
        total_customers=total_customers,
        low_stock_count=low_stock_count,
        revenue_last_7_days=revenue_last_7_days,
    )


@router.get("/orders", response_model=list[OrderInDB])
async def list_all_orders(
    order_status: str | None = Query(default=None, alias="status"),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {"status": order_status} if order_status else {}
    cursor = db.orders.find(query).sort("created_at", -1).limit(200)
    return [OrderInDB.model_validate(doc) async for doc in cursor]


class CustomerSummary(BaseModel):
    id: str
    name: str
    email: str
    order_count: int
    total_spent: float


@router.get("/customers", response_model=list[CustomerSummary])
async def list_customers(db: AsyncIOMotorDatabase = Depends(get_db)):
    cursor = db.users.find({"role": "customer"}).sort("created_at", -1).limit(200)
    customers = [UserInDB.model_validate(doc) async for doc in cursor]

    results = []
    for customer in customers:
        customer_orders = [
            o async for o in db.orders.find({"user_id": customer.id})
        ]
        results.append(
            CustomerSummary(
                id=customer.id,
                name=customer.name,
                email=customer.email,
                order_count=len(customer_orders),
                total_spent=round(sum(o["total_amount"] for o in customer_orders), 2),
            )
        )
    return results
