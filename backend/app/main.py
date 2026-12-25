from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app import models  # noqa: F401 - registers all SQLAlchemy tables
from app.api.v1 import auth as auth_router
from app.api.v1 import qb_ai as qb_ai_router
from app.api.v1 import qb_auth as qb_auth_router
from app.api.v1 import qb_orders as qb_orders_router
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.redis_client import redis_client
from app.services.qb_seed import seed_restaurants_if_empty
from app.ws import signaling as signaling_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_restaurants_if_empty(db)
    yield


app = FastAPI(
    title="QuickBite API",
    description="AI-Powered Private Communication System (Customer & Delivery Partner)",
    version="1.0.0",
    lifespan=lifespan,
)

# In development, allow local Wi-Fi phones to call this API.
# In production, restrict allow_origins to your exact HTTPS domain(s).
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://.*" if settings.environment.lower() == "development" else None,
    allow_origins=[] if settings.environment.lower() == "development" else settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router, prefix="/api/v1")
app.include_router(qb_auth_router.router, prefix="/api/v1")
app.include_router(qb_orders_router.router, prefix="/api/v1")
app.include_router(qb_ai_router.router, prefix="/api/v1")
app.include_router(signaling_router.router)


@app.get("/", tags=["System"])
def root():
    return {
        "service": "QuickBite API",
        "environment": settings.environment,
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health", tags=["System"])
def health_check():
    db_status = "error"
    redis_status = "error"

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as exc:
        db_status = f"error: {exc.__class__.__name__}"

    try:
        if redis_client.ping():
            redis_status = "connected"
    except Exception as exc:
        redis_status = f"error: {exc.__class__.__name__}"

    overall = "ok" if db_status == "connected" and redis_status == "connected" else "degraded"
    return {
        "status": overall,
        "database": db_status,
        "redis": redis_status,
    }