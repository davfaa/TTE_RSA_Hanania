import jwt
import bcrypt
from datetime import datetime, timezone, timedelta
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from bson import ObjectId

from core.config import JWT_SECRET, ACCESS_TOKEN_MINUTES
from core.db import db

ALGO = "HS256"
bearer = HTTPBearer(auto_error=False)

# ---------------- Permissions ----------------
PERMISSIONS = [
    "VIEW_DOCUMENTS", "CREATE_DOCUMENT", "EDIT_DOCUMENT", "UPLOAD_DOCUMENT", "DELETE_DOCUMENT",
    "APPROVE_DOCUMENT", "REJECT_DOCUMENT", "SIGN_DOCUMENT", "ARCHIVE_DOCUMENT", "VIEW_ARCHIVE",
    "CREATE_TEMPLATE", "EDIT_TEMPLATE", "DELETE_TEMPLATE",
    "MANAGE_USERS", "MANAGE_ROLES", "MANAGE_POSITIONS", "MANAGE_SIGNING_AUTHORITY", "MANAGE_NUMBERING",
    "VIEW_AUDIT", "EXPORT_AUDIT", "GENERATE_REPORT", "EXPORT_REPORT", "SYSTEM_SETTINGS",
]

ROLE_PERMISSIONS = {
    "Administrator": PERMISSIONS,
    "Direktur/Pimpinan": [
        "VIEW_DOCUMENTS", "CREATE_DOCUMENT", "EDIT_DOCUMENT", "UPLOAD_DOCUMENT", "APPROVE_DOCUMENT",
        "REJECT_DOCUMENT", "SIGN_DOCUMENT", "ARCHIVE_DOCUMENT", "VIEW_ARCHIVE", "VIEW_AUDIT",
        "GENERATE_REPORT", "EXPORT_REPORT",
    ],
    "Dokter": [
        "VIEW_DOCUMENTS", "CREATE_DOCUMENT", "EDIT_DOCUMENT", "UPLOAD_DOCUMENT", "SIGN_DOCUMENT",
        "APPROVE_DOCUMENT", "VIEW_ARCHIVE", "GENERATE_REPORT",
    ],
    "Bidan": [
        "VIEW_DOCUMENTS", "CREATE_DOCUMENT", "EDIT_DOCUMENT", "UPLOAD_DOCUMENT", "SIGN_DOCUMENT",
        "VIEW_ARCHIVE", "GENERATE_REPORT",
    ],
    "Staf/Petugas": [
        "VIEW_DOCUMENTS", "CREATE_DOCUMENT", "EDIT_DOCUMENT", "UPLOAD_DOCUMENT", "VIEW_ARCHIVE",
    ],
}


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def hash_pin(pin: str) -> str:
    return bcrypt.hashpw(pin.encode(), bcrypt.gensalt()).decode()


def verify_pin(pin: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pin.encode(), hashed.encode())
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id, "email": email, "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=ALGO)


async def permissions_for(user: dict) -> list:
    perms = set()
    for r in user.get("roles", []):
        perms.update(ROLE_PERMISSIONS.get(r, []))
    # allow custom role docs to override
    async for role in db.roles.find({"name": {"$in": user.get("roles", [])}}):
        perms.update(role.get("permissions", []))
    return sorted(perms)


async def get_current_user(request: Request, creds: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
    token = creds.credentials if creds else request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Tidak terautentikasi")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sesi telah berakhir")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token tidak valid")
    user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
    if not user:
        raise HTTPException(status_code=401, detail="Pengguna tidak ditemukan")
    if user.get("status") == "inactive":
        raise HTTPException(status_code=403, detail="Akun dinonaktifkan")
    user["id"] = str(user.pop("_id"))
    user["permissions"] = await permissions_for(user)
    user.pop("password_hash", None)
    user.pop("pin_hash", None)
    return user


def require(*perms: str):
    async def dep(user: dict = Depends(get_current_user)) -> dict:
        if not set(perms).issubset(set(user.get("permissions", []))):
            raise HTTPException(status_code=403, detail="Anda tidak memiliki izin untuk aksi ini")
        return user
    return dep
