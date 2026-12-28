import os

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError

from .core.config import root
from .routes import auth, resources

app = FastAPI()
for router in (auth.router, resources.router):
    app.include_router(router, prefix="/api")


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
