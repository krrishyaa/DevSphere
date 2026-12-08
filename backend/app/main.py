import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import (
    activity,
    analytics,
    assistant,
    dashboard,
    exports,
    health,
    integrations,
    notifications,
    productivity,
    profile,
    projects,
    search,
    tasks,
)
from app.core.config import get_settings
from app.core.logging import configure_logging

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)
    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="Private developer workspace API for DevSphere.",
        docs_url="/docs" if settings.app_env != "production" else None,
        redoc_url=None,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["Content-Disposition", "X-Export-Total", "X-Export-Truncated"],
    )

    @application.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        if settings.app_env == "production":
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
            response.headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        return response

    @application.exception_handler(Exception)
    async def unexpected_error_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled application error", extra={"error_type": type(exc).__name__})
        return JSONResponse(status_code=500, content={"detail": "An unexpected server error occurred."})

    prefix = settings.api_v1_prefix
    application.include_router(health.router)
    for route in (
        profile.router,
        projects.router,
        tasks.router,
        activity.router,
        dashboard.router,
        exports.router,
        integrations.router,
        notifications.router,
        assistant.router,
        analytics.router,
        search.router,
        productivity.router,
    ):
        application.include_router(route, prefix=prefix)
    return application


app = create_app()
