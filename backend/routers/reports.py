from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from core.db import db
from core.security import get_current_user, require
from core.audit import log
from core.helpers import ser, now_iso
from models import ReportIn

router = APIRouter(prefix="/api/reports", tags=["reports"])

REPORT_TYPES = [
    "Rekap Dokumen", "Rekap Surat Kelahiran", "Rekap Rujukan", "Rekap Imunisasi",
    "Rekap Persalinan", "Laporan Internal Klinik", "Laporan Puskesmas",
]


@router.get("/types")
async def report_types(user: dict = Depends(get_current_user)):
    return REPORT_TYPES


@router.get("")
async def list_reports(user: dict = Depends(get_current_user)):
    return [ser(r) async for r in db.generated_reports.find().sort("created_at", -1)]


@router.post("/generate")
async def generate_report(body: ReportIn, user: dict = Depends(require("GENERATE_REPORT"))):
    # Aggregate live document counts for the report window
    query = {}
    if body.document_type:
        query["type"] = body.document_type
    total = await db.documents.count_documents(query)
    selesai = await db.documents.count_documents({**query, "status": {"$in": ["FINAL", "DITANDATANGANI"]}})
    menunggu = await db.documents.count_documents({**query, "status": {"$in": ["MENUNGGU_TTD", "MENUNGGU_REVIEW"]}})
    ditolak = await db.documents.count_documents({**query, "status": "DITOLAK"})
    summary = {"total": total, "selesai": selesai, "menunggu": menunggu, "ditolak": ditolak}
    doc = {
        "report_type": body.report_type, "period_start": body.period_start, "period_end": body.period_end,
        "year": body.year, "document_type": body.document_type, "data": body.data, "summary": summary,
        "generated_by": user["name"], "created_at": now_iso(),
    }
    res = await db.generated_reports.insert_one(doc)
    await log(user, "GENERATE_REPORT", "reports", metadata={"type": body.report_type})
    return {"id": str(res.inserted_id), "summary": summary}


@router.get("/{rid}")
async def get_report(rid: str, user: dict = Depends(get_current_user)):
    r = await db.generated_reports.find_one({"_id": ObjectId(rid)})
    if not r:
        raise HTTPException(status_code=404, detail="Laporan tidak ditemukan")
    return ser(r)
