from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from core.db import db
from core.security import get_current_user, require, hash_password, hash_pin, PERMISSIONS, ROLE_PERMISSIONS
from core.audit import log
from core.helpers import ser, now_iso
from models import UserCreate, UserUpdate, RoleIn, PositionIn, SigningAuthorityIn

router = APIRouter(prefix="/api", tags=["admin"])


# ---------------- Users ----------------
@router.get("/users")
async def list_users(user: dict = Depends(require("MANAGE_USERS"))):
    out = []
    async for u in db.users.find().sort("name", 1):
        d = ser(u)
        d.pop("password_hash", None)
        d["has_pin"] = bool(d.pop("pin_hash", None))
        out.append(d)
    return out


@router.post("/users")
async def create_user(body: UserCreate, user: dict = Depends(require("MANAGE_USERS"))):
    if await db.users.find_one({"email": body.email.lower()}):
        raise HTTPException(status_code=400, detail="Email sudah terdaftar")
    positions = [p.model_dump() for p in body.positions]
    doc = {
        "name": body.name, "email": body.email.lower(),
        "password_hash": hash_password(body.password),
        "pin_hash": hash_pin(body.pin) if body.pin else None,
        "roles": body.roles, "positions": positions,
        "active_position": positions[0]["name"] if positions else None,
        "status": "active", "pin_attempts": 0,
        "created_at": now_iso(), "created_by": user["id"],
    }
    res = await db.users.insert_one(doc)
    await log(user, "CREATE_USER", "users", metadata={"email": body.email})
    return {"id": str(res.inserted_id)}


@router.put("/users/{uid}")
async def update_user(uid: str, body: UserUpdate, user: dict = Depends(require("MANAGE_USERS"))):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    if "positions" in upd:
        upd["positions"] = [p if isinstance(p, dict) else p.model_dump() for p in upd["positions"]]
    if upd:
        upd["updated_at"] = now_iso()
        await db.users.update_one({"_id": ObjectId(uid)}, {"$set": upd})
    await log(user, "UPDATE_USER", "users", metadata={"uid": uid})
    return {"message": "Pengguna diperbarui"}


@router.post("/users/{uid}/reset-pin")
async def reset_pin(uid: str, user: dict = Depends(require("MANAGE_USERS"))):
    await db.users.update_one({"_id": ObjectId(uid)}, {"$set": {"pin_hash": None, "pin_attempts": 0}})
    await log(user, "RESET_PIN", "users", metadata={"uid": uid})
    return {"message": "PIN direset. Pengguna harus mengatur PIN baru."}


@router.post("/users/{uid}/toggle")
async def toggle_user(uid: str, user: dict = Depends(require("MANAGE_USERS"))):
    u = await db.users.find_one({"_id": ObjectId(uid)})
    new = "inactive" if u.get("status") == "active" else "active"
    await db.users.update_one({"_id": ObjectId(uid)}, {"$set": {"status": new}})
    await log(user, "TOGGLE_USER", "users", metadata={"uid": uid, "status": new})
    return {"status": new}


# ---------------- Roles & Permissions ----------------
@router.get("/permissions")
async def list_permissions(user: dict = Depends(get_current_user)):
    return {"permissions": PERMISSIONS, "role_defaults": ROLE_PERMISSIONS}


@router.get("/roles")
async def list_roles(user: dict = Depends(get_current_user)):
    roles = []
    async for r in db.roles.find().sort("name", 1):
        roles.append(ser(r))
    return roles


@router.post("/roles")
async def upsert_role(body: RoleIn, user: dict = Depends(require("MANAGE_ROLES"))):
    await db.roles.update_one({"name": body.name},
                              {"$set": {"permissions": body.permissions, "updated_at": now_iso()}}, upsert=True)
    await log(user, "UPDATE_ROLE", "roles", metadata={"role": body.name})
    return {"message": "Peran disimpan"}


# ---------------- Positions ----------------
@router.get("/positions")
async def list_positions(user: dict = Depends(get_current_user)):
    return [ser(p) async for p in db.positions.find().sort("name", 1)]


@router.post("/positions")
async def create_position(body: PositionIn, user: dict = Depends(require("MANAGE_POSITIONS"))):
    await db.positions.update_one({"name": body.name},
                                  {"$set": {"signing_authority": body.signing_authority}}, upsert=True)
    await log(user, "MANAGE_POSITION", "positions", metadata={"name": body.name})
    return {"message": "Jabatan disimpan"}


@router.delete("/positions/{pid}")
async def delete_position(pid: str, user: dict = Depends(require("MANAGE_POSITIONS"))):
    await db.positions.delete_one({"_id": ObjectId(pid)})
    await log(user, "DELETE_POSITION", "positions", metadata={"pid": pid})
    return {"message": "Jabatan dihapus"}


# ---------------- Signing Authorities ----------------
@router.get("/signing-authorities")
async def list_authorities(user: dict = Depends(get_current_user)):
    return [ser(a) async for a in db.signing_authorities.find().sort("document_type", 1)]


@router.post("/signing-authorities")
async def create_authority(body: SigningAuthorityIn, user: dict = Depends(require("MANAGE_SIGNING_AUTHORITY"))):
    res = await db.signing_authorities.insert_one({**body.model_dump(), "created_at": now_iso()})
    await log(user, "MANAGE_SIGNING_AUTHORITY", "signing_authorities", metadata=body.model_dump())
    return {"id": str(res.inserted_id)}


@router.delete("/signing-authorities/{aid}")
async def delete_authority(aid: str, user: dict = Depends(require("MANAGE_SIGNING_AUTHORITY"))):
    await db.signing_authorities.delete_one({"_id": ObjectId(aid)})
    await log(user, "DELETE_SIGNING_AUTHORITY", "signing_authorities")
    return {"message": "Kewenangan dihapus"}


# ---------------- Settings ----------------
@router.get("/settings")
async def get_settings(user: dict = Depends(get_current_user)):
    s = await db.settings.find_one({"_id": "app"})
    return ser(s) if s else {"id": "app"}


@router.put("/settings")
async def update_settings(body: dict, user: dict = Depends(require("SYSTEM_SETTINGS"))):
    body.pop("id", None)
    await db.settings.update_one({"_id": "app"}, {"$set": body}, upsert=True)
    await log(user, "UPDATE_SETTINGS", "settings")
    return {"message": "Pengaturan disimpan"}


# ---------------- Document types ----------------
@router.get("/document-types")
async def doc_types(user: dict = Depends(get_current_user)):
    return [ser(t) async for t in db.document_types.find().sort("name", 1)]


@router.post("/document-types")
async def add_doc_type(body: dict, user: dict = Depends(require("SYSTEM_SETTINGS"))):
    await db.document_types.update_one({"name": body["name"]},
                                       {"$set": {"prefix": body.get("prefix", "SR")}}, upsert=True)
    await log(user, "MANAGE_DOC_TYPE", "document_types")
    return {"message": "Jenis dokumen disimpan"}
