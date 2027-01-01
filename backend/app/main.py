import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError

from .core.config import database_url, root
from .routes import auth, resources


@asynccontextmanager
async def lifespan(app):
    database_url()  # Fail at startup if the selected environment is unconfigured.
    yield


app = FastAPI(lifespan=lifespan)
for router in (auth.router, resources.router):
    app.include_router(router, prefix="/api")


class BodyLimit:
    """Limit JSON bytes as they arrive, including chunked requests."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            return await self.app(scope, receive, send)
        remaining = (
            2 * 1024 * 1024 if scope["path"].endswith("/submissions") else 256 * 1024
        )

        async def limited():
            nonlocal remaining
            message = await receive()
            remaining -= len(message.get("body", b""))
            if remaining < 0:
                raise HTTPException(413, "Request too large.")
            return message

        await self.app(scope, limited, send)


app.add_middleware(BodyLimit)


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    # Only return known field names. Pydantic errors can contain passwords and journal text.
    issue = exc.errors()[0]
    field = next(
        (
            key
            for key in issue["loc"]
            if key
            in {
                "email",
                "password",
                "title",
                "description",
                "next_steps",
                "name",
                "color",
                "questions",
                "answers",
                "area_id",
                "entry_date",
                "target_date",
                "start_date",
                "next_review_date",
                "interval_unit",
                "interval_value",
                "submitted_date",
                "version",
                "start",
                "end",
                "timezone",
                "calendar_scene",
                "calendar_palette",
                "accent_color",
                "theme_mode",
                "status",
                "date",
                "page",
                "limit",
            }
        ),
        None,
    )
    return JSONResponse({"detail": "Invalid request.", "field": field}, status_code=422)


@app.middleware("http")
async def protect(request, call_next):
    api = request.url.path.startswith("/api/")
    if (
        api
        and request.method in {"POST", "PUT", "DELETE", "PATCH"}
        and request.headers.get("x-journal") != "1"
    ):
        return JSONResponse({"detail": "Missing request header"}, status_code=403)
    response = await call_next(request)
    if api:
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(IntegrityError)
async def conflict(request, exc):
    return JSONResponse(
        {"detail": "This record conflicts with existing data."}, status_code=409
    )


frontend = root / "frontend" / "dist"
if not os.getenv("VERCEL") and frontend.is_dir():
    app.mount("/", StaticFiles(directory=frontend, html=True))
