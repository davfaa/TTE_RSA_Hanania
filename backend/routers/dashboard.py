from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends
from core.db import db
from core.security import get_current_user
from core.helpers import ser

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats")
async def stats(user: dict = Depends(get_current_user)):
    base = {"archived": {"$ne": True}}
    total = await db.documents.count_documents({})
    menunggu = await db.documents.count_documents({"status": "MENUNGGU_TTD"})
    ditandatangani = await db.documents.count_documents({"status": {"$in": ["DITANDATANGANI", "FINAL"]}})
    revisi = await db.documents.count_documents({"status": "DIREVISI"})
    arsip = await db.documents.count_documents({"archived": True})

    # type distribution
    types = {}
    statuses = {}
    async for d in db.documents.find({}, {"type": 1, "status": 1}):
        types[d.get("type", "Lainnya")] = types.get(d.get("type", "Lainnya"), 0) + 1
        statuses[d.get("status", "DRAFT")] = statuses.get(d.get("status", "DRAFT"), 0) + 1

    # activity last 30 days
    activity = []
    today = datetime.now(timezone.utc).date()
    for i in range(29, -1, -1):
        day = today - timedelta(days=i)
        activity.append({"date": day.isoformat(), "count": 0})
    idx = {a["date"]: a for a in activity}
    async for d in db.documents.find({}, {"created_at": 1}):
        try:
            dd = d["created_at"][:10]
            if dd in idx:
                idx[dd]["count"] += 1
        except Exception:
            pass

    recent = []
    async for d in db.documents.find({}).sort("updated_at", -1).limit(6):
        s = ser(d)
        s.pop("versions", None)
        recent.append(s)

    activities = []
    async for a in db.audit_logs.find({}).sort("timestamp", -1).limit(8):
        activities.append(ser(a))

    return {
        "cards": {"total": total, "menunggu_ttd": menunggu, "ditandatangani": ditandatangani,
                  "revisi": revisi, "arsip": arsip},
        "type_distribution": [{"name": k, "value": v} for k, v in types.items()],
        "status_distribution": [{"name": k, "value": v} for k, v in statuses.items()],
        "activity": activity,
        "recent_documents": recent,
        "recent_activities": activities,
    }
