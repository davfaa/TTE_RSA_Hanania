from fastapi import APIRouter, Depends
from core.db import db
from core.security import require
from core.helpers import ser

router = APIRouter(prefix="/api/audit", tags=["audit"])


@router.get("")
async def list_audit(user: dict = Depends(require("VIEW_AUDIT")), q: str = "", action: str = "",
                     page: int = 1, page_size: int = 50):
    query = {}
    if action:
        query["action"] = action
    if q:
        query["$or"] = [
            {"user_name": {"$regex": q, "$options": "i"}},
            {"action": {"$regex": q, "$options": "i"}},
            {"resource": {"$regex": q, "$options": "i"}},
        ]
    total = await db.audit_logs.count_documents(query)
    cursor = db.audit_logs.find(query).sort("timestamp", -1).skip((page - 1) * page_size).limit(page_size)
    items = [ser(a) async for a in cursor]
    return {"items": items, "total": total, "page": page, "page_size": page_size}
