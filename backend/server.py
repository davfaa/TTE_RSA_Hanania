from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from core.config import CORS_ORIGINS, CLINIC
from core.db import db
from seed import seed

from routers import auth, admin, documents, templates, numbering, reports, notifications, audit, dashboard

app = FastAPI(title="Sistem Persuratan Digital Rumah Hanania",
              description="Manajemen persuratan & dokumen terintegrasi dengan tanda tangan digital RSA + SHA-256.",
              version="1.0.0")

origins = ["*"] if CORS_ORIGINS.strip() == "*" else [o.strip() for o in CORS_ORIGINS.split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    import traceback
    traceback.print_exc()
    return JSONResponse(status_code=500, content={"detail": "Terjadi kesalahan pada server"})


for r in (auth.router, admin.router, documents.router, templates.router, numbering.router,
          reports.router, notifications.router, audit.router, dashboard.router):
    app.include_router(r)


@app.get("/api/health")
async def health():
    return {"status": "ok", "clinic": CLINIC["name"]}


@app.get("/api/clinic")
async def clinic_info():
    return CLINIC


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.documents.create_index("document_number")
    await db.documents.create_index("status")
    await db.letter_numbers.create_index("number", unique=True)
    await db.audit_logs.create_index("timestamp")
    await db.notifications.create_index("user_id")
    await seed()
