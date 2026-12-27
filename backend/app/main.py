import json
from contextlib import closing
from datetime import date

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.staticfiles import StaticFiles

from .auth import current, router
from .storage import connect, root
from .schemas import Journal
from .reports import render_report

app = FastAPI()
app.include_router(router)
frontend = root / "frontend" / "dist"


@app.middleware("http")
async def protect(request, call_next):
    if request.url.path.startswith("/api/") and request.method in ("POST", "PUT"):
        if request.headers.get("x-journal") != "1":
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": "Missing request header"}, status_code=403)
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


def read(owner):
    with closing(connect()) as con:
        data = con.execute("SELECT data FROM accounts WHERE id=?", (owner,)).fetchone()[0]
        return json.loads(data) if data else None


@app.get("/api/journal")
def journal(user=Depends(current)):
    return {"user": user, "journal": read(user["id"])}


@app.put("/api/journal")
def save(journal: Journal, x_account: int = Header(), user=Depends(current)):
    if x_account != user["id"]:
        raise HTTPException(409, "Account changed. Reload before editing.")
    with closing(connect()) as con, con:
        con.execute("BEGIN IMMEDIATE")
        data = con.execute("SELECT data FROM accounts WHERE id=?", (x_account,)).fetchone()[0]
        if journal.version != (json.loads(data)["version"] if data else 0):
            raise HTTPException(409, "Journal changed in another tab. Refresh before editing.")
        journal.version += 1
        con.execute("UPDATE accounts SET data=? WHERE id=?", (journal.model_dump_json(), x_account))
    return journal


@app.get("/api/report")
def report(start: date, end: date, area: str = "", user=Depends(current)):
    journal = read(user["id"]) or {}
    entries = [e for e in journal.get("entries", []) if str(start) <= e["day"] <= str(end)
               and (not area or e["area"] == area)]
    if not entries:
        raise HTTPException(404, "No entries in this range")
    return render_report(entries, start, end, area)


if frontend.is_dir():
    app.mount("/", StaticFiles(directory=frontend, html=True))
