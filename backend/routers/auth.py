from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from bson import ObjectId

from core.db import db
from core.security import (
    verify_password, hash_password, create_access_token, get_current_user,
    hash_pin, verify_pin, permissions_for,
)
from core.audit import log
from models import LoginIn, ChangePasswordIn, SetPinIn, SwitchPositionIn

router = APIRouter(prefix="/api/auth", tags=["auth"])

MAX_ATTEMPTS = 5
LOCK_MINUTES = 15


@router.post("/login")
async def login(body: LoginIn, request: Request):
    email = body.email.lower().strip()
    ident = f"{request.client.host if request.client else 'x'}:{email}"
    rec = await db.login_attempts.find_one({"identifier": ident})
    now = datetime.now(timezone.utc)
    if rec and rec.get("locked_until") and datetime.fromisoformat(rec["locked_until"]) > now:
        raise HTTPException(status_code=429, detail="Terlalu banyak percobaan. Coba lagi nanti.")

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user.get("password_hash", "")):
        attempts = (rec.get("attempts", 0) if rec else 0) + 1
        upd = {"identifier": ident, "attempts": attempts}
        if attempts >= MAX_ATTEMPTS:
            from datetime import timedelta
            upd["locked_until"] = (now + timedelta(minutes=LOCK_MINUTES)).isoformat()
            upd["attempts"] = 0
        await db.login_attempts.update_one({"identifier": ident}, {"$set": upd}, upsert=True)
        raise HTTPException(status_code=401, detail="Email atau kata sandi salah")

    if user.get("status") == "inactive":
        raise HTTPException(status_code=403, detail="Akun dinonaktifkan")

    await db.login_attempts.delete_one({"identifier": ident})
    token = create_access_token(str(user["_id"]), email)
    await log({"id": str(user["_id"]), "name": user["name"], "active_position": user.get("active_position")},
              "LOGIN", "auth", result="success", ip=request.client.host if request.client else None)
    perms = await permissions_for(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(user["_id"]), "name": user["name"], "email": user["email"],
            "roles": user.get("roles", []), "positions": user.get("positions", []),
            "active_position": user.get("active_position"), "permissions": perms,
            "has_pin": bool(user.get("pin_hash")), "status": user.get("status", "active"),
        },
    }


@router.post("/logout")
async def logout(request: Request, user: dict = Depends(get_current_user)):
    await log(user, "LOGOUT", "auth", ip=request.client.host if request.client else None)
    return {"message": "Berhasil keluar"}


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    return {
        "id": user["id"], "name": user["name"], "email": user["email"],
        "roles": user.get("roles", []), "positions": full.get("positions", []),
        "active_position": full.get("active_position"), "permissions": user["permissions"],
        "has_pin": bool(full.get("pin_hash")), "status": full.get("status", "active"),
    }


@router.post("/password")
async def change_password(body: ChangePasswordIn, user: dict = Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    if not verify_password(body.current_password, full.get("password_hash", "")):
        raise HTTPException(status_code=400, detail="Kata sandi saat ini salah")
    await db.users.update_one({"_id": ObjectId(user["id"])},
                              {"$set": {"password_hash": hash_password(body.new_password)}})
    await log(user, "CHANGE_PASSWORD", "auth")
    return {"message": "Kata sandi diperbarui"}


@router.post("/pin")
async def set_pin(body: SetPinIn, user: dict = Depends(get_current_user)):
    if not body.pin.isdigit() or len(body.pin) != 6:
        raise HTTPException(status_code=400, detail="PIN harus 6 digit angka")
    await db.users.update_one({"_id": ObjectId(user["id"])},
                              {"$set": {"pin_hash": hash_pin(body.pin), "pin_attempts": 0}})
    await log(user, "SET_PIN", "auth")
    return {"message": "PIN berhasil diatur"}


@router.post("/switch-position")
async def switch_position(body: SwitchPositionIn, user: dict = Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    names = [p["name"] for p in full.get("positions", [])]
    if body.position not in names:
        raise HTTPException(status_code=400, detail="Jabatan tidak dimiliki pengguna")
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$set": {"active_position": body.position}})
    await log(user, "SWITCH_POSITION", "auth", metadata={"position": body.position})
    return {"message": "Jabatan aktif diperbarui", "active_position": body.position}
