from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.logging import setup_logging
from app.core.database import DatabaseManager
from app.queue.redis import QueueManager
from app.middleware.request_id import RequestContextMiddleware
from app.middleware.security_headers import SecurityHeadersMiddleware
from app.middleware.error_handler import register_error_handlers
from app.api.v1.router import api_v1_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    setup_logging()
    await DatabaseManager.connect()
    from app.repositories.plan_repository import PlanRepository
    await PlanRepository.ensure_default_plans()
    yield
    # Shutdown
    await QueueManager.close()
    await DatabaseManager.close()


def create_app() -> FastAPI:
    env = (settings.ENVIRONMENT or settings.APP_ENV or "development").lower().strip()
    is_prod = env in ("production", "prod", "staging")
    expose_docs = getattr(settings, "ENABLE_API_DOCS", False) or not is_prod

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.VERSION,
        description="High-performance Certificate Automation SaaS API",
        docs_url="/docs" if expose_docs else None,
        redoc_url="/redoc" if expose_docs else None,
        openapi_url="/openapi.json" if expose_docs else None,
        lifespan=lifespan
    )

    # 1. Custom Request ID & Structured Logging Middleware
    app.add_middleware(RequestContextMiddleware)

    # 2. Production Security Headers Middleware
    app.add_middleware(SecurityHeadersMiddleware)

    # 3. CORS Middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Content-Type",
            "Authorization",
            "X-Requested-With",
            "Accept",
            "Origin",
            "X-CSRF-Token",
            "X-Request-ID",
            "Idempotency-Key",
            "X-Organization-Id",
            "x-organization-id",
        ],
        expose_headers=["X-Request-ID"]
    )

    # 3. Register centralized error handlers
    register_error_handlers(app)

    # 4. Root health & metrics endpoints
    @app.get("/health", tags=["Health"], summary="Root health check")
    async def root_health():
        return {
            "status": "ok",
            "service": "certificate-api",
            "version": settings.VERSION
        }

    @app.get("/health/ready", tags=["Health"], summary="Root readiness probe")
    async def root_health_ready():
        from app.api.v1.health import readiness_check
        return await readiness_check()

    @app.get("/metrics", tags=["Observability"], summary="Root Prometheus metrics")
    async def root_metrics(request: Request):
        from app.api.v1.health import get_metrics
        return await get_metrics(request)

    # 5. Mount API v1 router
    app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)

    return app


app = create_app()
