from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from core.db import db
from core.security import get_current_user, require
from core.audit import log
from core.helpers import ser, now_iso, render_template
from models import TemplateIn

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.get("")
async def list_templates(user: dict = Depends(get_current_user), q: str = "", type: str = "", active: str = ""):
    query = {}
    if q:
        query["name"] = {"$regex": q, "$options": "i"}
    if type:
        query["type"] = type
    if active == "true":
        query["active"] = True
    out = []
    async for t in db.templates.find(query).sort("name", 1):
        out.append(ser(t))
    return out


@router.get("/{tid}")
async def get_template(tid: str, user: dict = Depends(get_current_user)):
    t = await db.templates.find_one({"_id": ObjectId(tid)})
    if not t:
        raise HTTPException(status_code=404, detail="Template tidak ditemukan")
    return ser(t)


@router.post("")
async def create_template(body: TemplateIn, user: dict = Depends(require("CREATE_TEMPLATE"))):
    doc = {**body.model_dump(), "versions": [{"version": 1, "content_html": body.content_html,
           "created_at": now_iso(), "created_by": user["name"]}],
           "created_at": now_iso(), "created_by": user["id"]}
    res = await db.templates.insert_one(doc)
    await log(user, "CREATE_TEMPLATE", "templates", metadata={"name": body.name})
    return {"id": str(res.inserted_id)}


@router.put("/{tid}")
async def update_template(tid: str, body: TemplateIn, user: dict = Depends(require("EDIT_TEMPLATE"))):
    t = await db.templates.find_one({"_id": ObjectId(tid)})
    if not t:
        raise HTTPException(status_code=404, detail="Template tidak ditemukan")
    versions = t.get("versions", [])
    versions.append({"version": len(versions) + 1, "content_html": body.content_html,
                     "created_at": now_iso(), "created_by": user["name"]})
    await db.templates.update_one({"_id": ObjectId(tid)}, {"$set": {**body.model_dump(),
                                  "versions": versions, "updated_at": now_iso()}})
    await log(user, "EDIT_TEMPLATE", "templates", metadata={"name": body.name})
    return {"message": "Template diperbarui"}


@router.post("/{tid}/duplicate")
async def duplicate_template(tid: str, user: dict = Depends(require("CREATE_TEMPLATE"))):
    t = await db.templates.find_one({"_id": ObjectId(tid)})
    if not t:
        raise HTTPException(status_code=404, detail="Template tidak ditemukan")
    t.pop("_id")
    t["name"] = t["name"] + " (Salinan)"
    t["created_at"] = now_iso()
    res = await db.templates.insert_one(t)
    await log(user, "DUPLICATE_TEMPLATE", "templates")
    return {"id": str(res.inserted_id)}


@router.post("/{tid}/toggle")
async def toggle_template(tid: str, user: dict = Depends(require("EDIT_TEMPLATE"))):
    t = await db.templates.find_one({"_id": ObjectId(tid)})
    await db.templates.update_one({"_id": ObjectId(tid)}, {"$set": {"active": not t.get("active", True)}})
    return {"active": not t.get("active", True)}


@router.delete("/{tid}")
async def delete_template(tid: str, user: dict = Depends(require("DELETE_TEMPLATE"))):
    await db.templates.delete_one({"_id": ObjectId(tid)})
    await log(user, "DELETE_TEMPLATE", "templates")
    return {"message": "Template dihapus"}


@router.post("/{tid}/preview")
async def preview_template(tid: str, fields: dict, user: dict = Depends(get_current_user)):
    t = await db.templates.find_one({"_id": ObjectId(tid)})
    if not t:
        raise HTTPException(status_code=404, detail="Template tidak ditemukan")
    return {"content": render_template(t["content_html"], fields)}
