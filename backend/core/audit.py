from datetime import datetime, timezone
from core.db import db


async def log(user: dict = None, action: str = "", resource: str = "", document_id=None,
              result: str = "success", ip: str = None, metadata: dict = None):
    await db.audit_logs.insert_one({
        "user_id": user.get("id") if user else None,
        "user_name": user.get("name") if user else "system",
        "position": (user or {}).get("active_position"),
        "action": action,
        "resource": resource,
        "document_id": document_id,
        "result": result,
        "ip": ip,
        "metadata": metadata or {},
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })


async def notify(user_id: str, ntype: str, title: str, message: str, document_id=None):
    await db.notifications.insert_one({
        "user_id": user_id,
        "type": ntype,
        "title": title,
        "message": message,
        "document_id": document_id,
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
