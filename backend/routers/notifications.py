from fastapi import APIRouter, Depends
from bson import ObjectId
from core.db import db
from core.security import get_current_user
from core.helpers import ser

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("")
async def list_notifications(user: dict = Depends(get_current_user)):
    items = [ser(n) async for n in db.notifications.find({"user_id": user["id"]}).sort("created_at", -1).limit(50)]
    unread = await db.notifications.count_documents({"user_id": user["id"], "read": False})
    return {"items": items, "unread": unread}


@router.post("/{nid}/read")
async def mark_read(nid: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"_id": ObjectId(nid), "user_id": user["id"]}, {"$set": {"read": True}})
    return {"message": "ok"}


@router.post("/read-all")
async def mark_all_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["id"]}, {"$set": {"read": True}})
    return {"message": "ok"}
