from datetime import datetime, timezone
import os
import io

from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from bson import ObjectId
from pymongo import ReturnDocument

from core.db import db
from core.security import get_current_user, require, verify_pin
from core.audit import log, notify
from core.helpers import ser, now_iso, oid, render_template, can_transition, format_number
from core.crypto_util import generate_keypair, sign_hash, verify_signature, canonical_hash
from core.pdf_util import build_document_pdf
from core.config import STORAGE_ROOT
from models import DocumentCreate, DocumentUpdate, SignersIn, ApproveIn, RejectIn, SignIn

router = APIRouter(prefix="/api/documents", tags=["documents"])

ALLOWED_UPLOAD = {".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx", ".xlsx"}
MAX_SIZE = 15 * 1024 * 1024


def _version_payload(doc: dict, version: dict) -> dict:
    return {
        "document_id": str(doc.get("_id", doc.get("id", ""))),
        "number": doc.get("document_number"),
        "title": doc.get("title"),
        "type": doc.get("type"),
        "version": version.get("version"),
        "content": version.get("content_rendered", ""),
        "fields": version.get("fields", {}),
    }


async def _ensure_keypair(user_id: str, user_name: str):
    rec = await db.signature_keys.find_one({"user_id": user_id, "active": True})
    if rec:
        return rec
    enc_priv, pub = generate_keypair()
    key_id = f"RH-KEY-{user_id[-6:]}-{int(datetime.now().timestamp())}"
    doc = {
        "user_id": user_id, "user_name": user_name, "key_id": key_id,
        "public_key_pem": pub, "private_key_enc": enc_priv,
        "algorithm": "RSA-2048", "hash_algorithm": "SHA-256",
        "active": True, "created_at": now_iso(),
    }
    await db.signature_keys.insert_one(doc)
    return doc


# ---------------- List / Create ----------------
@router.get("")
async def list_documents(user: dict = Depends(require("VIEW_DOCUMENTS")),
                         q: str = "", status: str = "", type: str = "",
                         archived: str = "false", page: int = 1, page_size: int = 20,
                         sort: str = "-created_at"):
    query = {}
    if archived == "true":
        query["archived"] = True
    elif archived == "false":
        query["archived"] = {"$ne": True}
    if status:
        query["status"] = status
    if type:
        query["type"] = type
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"document_number": {"$regex": q, "$options": "i"}},
            {"subject": {"$regex": q, "$options": "i"}},
        ]
    total = await db.documents.count_documents(query)
    field = sort.lstrip("-")
    direction = -1 if sort.startswith("-") else 1
    cursor = db.documents.find(query).sort(field, direction).skip((page - 1) * page_size).limit(page_size)
    items = []
    async for d in cursor:
        s = ser(d)
        s.pop("versions", None)
        items.append(s)
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post("")
async def create_document(body: DocumentCreate, user: dict = Depends(require("CREATE_DOCUMENT"))):
    content = body.content_rendered
    template = None
    if body.template_id:
        template = await db.templates.find_one({"_id": ObjectId(body.template_id)})
        if template and not content:
            content = render_template(template["content_html"], body.fields)
    v1 = {
        "version": 1, "content_rendered": content or "", "fields": body.fields,
        "status": "DRAFT", "change_description": "Dokumen dibuat", "signature_status": "none",
        "created_by": user["id"], "created_by_name": user["name"], "created_at": now_iso(),
    }
    doc = {
        "document_number": None, "title": body.title, "type": body.type,
        "subject": body.subject, "description": body.description,
        "date": now_iso(), "status": "DRAFT", "current_version": 1,
        "template_id": body.template_id, "fields": body.fields,
        "creator_id": user["id"], "creator_name": user["name"],
        "signers": [], "signatures": [], "attachments": [], "approvals": [],
        "versions": [v1], "archived": False,
        "created_at": now_iso(), "updated_at": now_iso(),
        "created_by": user["id"],
    }
    res = await db.documents.insert_one(doc)
    await log(user, "CREATE_DOCUMENT", "documents", document_id=str(res.inserted_id),
              metadata={"title": body.title})
    return {"id": str(res.inserted_id)}


@router.get("/{did}")
async def get_document(did: str, user: dict = Depends(require("VIEW_DOCUMENTS"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    return ser(d)


@router.put("/{did}")
async def update_document(did: str, body: DocumentUpdate, user: dict = Depends(require("EDIT_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    if d["status"] in ("FINAL", "DITANDATANGANI"):
        raise HTTPException(status_code=409, detail="Dokumen final/ditandatangani tidak dapat diedit. Buat revisi (versi baru).")
    upd = {k: v for k, v in body.model_dump().items() if v is not None and k != "change_description"}
    versions = d["versions"]
    cur = versions[-1]
    if body.content_rendered is not None:
        cur["content_rendered"] = body.content_rendered
    if body.fields is not None:
        cur["fields"] = body.fields
    upd["versions"] = versions
    upd["updated_at"] = now_iso()
    await db.documents.update_one({"_id": oid(did)}, {"$set": upd})
    await log(user, "EDIT_DOCUMENT", "documents", document_id=did)
    return {"message": "Dokumen diperbarui"}


@router.delete("/{did}")
async def delete_document(did: str, user: dict = Depends(require("DELETE_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if d and d["status"] in ("FINAL", "DITANDATANGANI"):
        raise HTTPException(status_code=409, detail="Dokumen final tidak dapat dihapus")
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"deleted": True, "archived": True, "status": "DIARSIPKAN"}})
    await log(user, "DELETE_DOCUMENT", "documents", document_id=did)
    return {"message": "Dokumen dihapus"}


# ---------------- Numbering assignment ----------------
@router.post("/{did}/assign-number")
async def assign_number(did: str, user: dict = Depends(require("CREATE_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    if d.get("document_number"):
        return {"document_number": d["document_number"]}
    rule = await db.numbering_rules.find_one({"document_type": d["type"]})
    if not rule:
        rule = {"document_type": d["type"], "prefix": "SR", "format": "{prefix}/{seq:04d}/RH/{roman}/{year}"}
        await db.numbering_rules.insert_one({**rule, "counter": 0})
    year = datetime.now().year
    month = datetime.now().month
    # atomic counter increment scoped to type+year
    counter_doc = await db.number_counters.find_one_and_update(
        {"document_type": d["type"], "year": year},
        {"$inc": {"seq": 1}},
        upsert=True, return_document=ReturnDocument.AFTER,
    )
    seq = counter_doc["seq"]
    number = format_number(rule, seq, year, month)
    # uniqueness guard
    while await db.letter_numbers.find_one({"number": number}):
        counter_doc = await db.number_counters.find_one_and_update(
            {"document_type": d["type"], "year": year}, {"$inc": {"seq": 1}},
            return_document=ReturnDocument.AFTER)
        seq = counter_doc["seq"]
        number = format_number(rule, seq, year, month)
    await db.letter_numbers.insert_one({
        "number": number, "document_type": d["type"], "document_id": did,
        "seq": seq, "year": year, "created_at": now_iso(), "created_by": user["id"],
    })
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"document_number": number, "updated_at": now_iso()}})
    await log(user, "ASSIGN_NUMBER", "documents", document_id=did, metadata={"number": number})
    return {"document_number": number}


# ---------------- Versions ----------------
@router.get("/{did}/versions")
async def get_versions(did: str, user: dict = Depends(require("VIEW_DOCUMENTS"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    return d.get("versions", [])


@router.post("/{did}/revise")
async def create_revision(did: str, body: DocumentUpdate, user: dict = Depends(require("EDIT_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    new_v = d["current_version"] + 1
    prev = d["versions"][-1]
    version = {
        "version": new_v,
        "content_rendered": body.content_rendered if body.content_rendered is not None else prev.get("content_rendered", ""),
        "fields": body.fields if body.fields is not None else prev.get("fields", {}),
        "status": "DIREVISI", "signature_status": "none",
        "change_description": body.change_description or f"Revisi v{new_v}",
        "created_by": user["id"], "created_by_name": user["name"], "created_at": now_iso(),
    }
    await db.documents.update_one({"_id": oid(did)}, {
        "$push": {"versions": version},
        "$set": {"current_version": new_v, "status": "DIREVISI", "signatures": [], "updated_at": now_iso()},
    })
    await log(user, "REVISION", "documents", document_id=did, metadata={"version": new_v})
    return {"version": new_v}


# ---------------- Approval workflow ----------------
@router.post("/{did}/signers")
async def set_signers(did: str, body: SignersIn, user: dict = Depends(require("EDIT_DOCUMENT"))):
    signers = []
    for i, s in enumerate(body.signers):
        signers.append({
            "user_id": s["user_id"], "name": s["name"], "position": s.get("position", ""),
            "sequence": s.get("sequence", i + 1), "status": "waiting", "timestamp": None,
        })
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"signers": signers}})
    await log(user, "SET_SIGNERS", "documents", document_id=did)
    return {"message": "Penanda tangan diperbarui"}


@router.post("/{did}/submit")
async def submit_for_review(did: str, user: dict = Depends(require("CREATE_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not can_transition(d["status"], "MENUNGGU_TTD"):
        raise HTTPException(status_code=409, detail=f"Transisi status tidak valid dari {d['status']}")
    if not d.get("document_number"):
        raise HTTPException(status_code=400, detail="Nomor surat belum diberikan")
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"status": "MENUNGGU_TTD", "updated_at": now_iso()}})
    for s in d.get("signers", []):
        await notify(s["user_id"], "Approval Required", "Dokumen menunggu tanda tangan",
                     f"{d['title']} ({d.get('document_number')})", document_id=did)
    await log(user, "SUBMIT_APPROVAL", "documents", document_id=did)
    return {"message": "Dokumen dikirim untuk persetujuan"}


@router.post("/{did}/approve")
async def approve(did: str, body: ApproveIn, user: dict = Depends(require("APPROVE_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    approvals = d.get("approvals", [])
    approvals.append({"user_id": user["id"], "name": user["name"], "note": body.note,
                      "action": "approve", "timestamp": now_iso()})
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"approvals": approvals, "updated_at": now_iso()}})
    await log(user, "APPROVE_DOCUMENT", "documents", document_id=did)
    await notify(d["creator_id"], "Document Signed", "Dokumen disetujui", d["title"], document_id=did)
    return {"message": "Dokumen disetujui"}


@router.post("/{did}/reject")
async def reject(did: str, body: RejectIn, user: dict = Depends(require("REJECT_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"status": "DITOLAK", "updated_at": now_iso()},
                                  "$push": {"approvals": {"user_id": user["id"], "name": user["name"],
                                            "action": "reject", "note": body.reason, "timestamp": now_iso()}}})
    await log(user, "REJECT_DOCUMENT", "documents", document_id=did, metadata={"reason": body.reason})
    await notify(d["creator_id"], "Document Rejected", "Dokumen ditolak", body.reason, document_id=did)
    return {"message": "Dokumen ditolak"}


# ---------------- Signing (RSA + SHA-256 + PIN) ----------------
@router.post("/{did}/sign")
async def sign_document(did: str, body: SignIn, request: Request, user: dict = Depends(require("SIGN_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    if d["status"] not in ("MENUNGGU_TTD",):
        raise HTTPException(status_code=409, detail=f"Dokumen tidak dalam status menunggu tanda tangan")

    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    # PIN checks with lockout
    if not full.get("pin_hash"):
        raise HTTPException(status_code=400, detail="PIN belum diatur. Atur PIN di menu Keamanan.")
    if full.get("pin_attempts", 0) >= 5:
        raise HTTPException(status_code=429, detail="PIN terkunci karena terlalu banyak percobaan salah")
    if not verify_pin(body.pin, full["pin_hash"]):
        await db.users.update_one({"_id": ObjectId(user["id"])}, {"$inc": {"pin_attempts": 1}})
        await log(user, "SIGN_PIN_FAIL", "documents", document_id=did, result="fail")
        raise HTTPException(status_code=400, detail="PIN salah")
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$set": {"pin_attempts": 0}})

    # Authority check
    position = body.position or full.get("active_position")
    signer_entry = next((s for s in d.get("signers", []) if s["user_id"] == user["id"]), None)
    authorized = False
    # position-level authority
    pos = await db.positions.find_one({"name": position})
    if pos and pos.get("signing_authority"):
        authorized = True
    # signing authority table for doc type
    auth = await db.signing_authorities.find_one({"document_type": d["type"], "position": position, "status": "active"})
    if auth:
        authorized = True
    if signer_entry is None and not authorized:
        await log(user, "SIGN_UNAUTHORIZED", "documents", document_id=did, result="fail")
        raise HTTPException(status_code=403, detail="Anda tidak memiliki kewenangan menandatangani dokumen ini")
    if not authorized:
        await log(user, "SIGN_UNAUTHORIZED", "documents", document_id=did, result="fail")
        raise HTTPException(status_code=403, detail="Jabatan aktif tidak berwenang menandatangani jenis dokumen ini")

    # Perform RSA signature over SHA-256 canonical hash of current version
    version = d["versions"][-1]
    keyrec = await _ensure_keypair(user["id"], user["name"])
    digest = canonical_hash(_version_payload(d, version))
    signature_b64 = sign_hash(keyrec["private_key_enc"], digest)
    ts = datetime.now(timezone.utc).isoformat()
    signature = {
        "signer_id": user["id"], "signer_name": user["name"], "position": position,
        "document_version": version["version"], "algorithm": "RSA-2048", "hash_algorithm": "SHA-256",
        "hash": digest, "signature": signature_b64, "public_key_id": keyrec["key_id"],
        "timestamp": ts, "valid": True,
    }
    # update signer status
    signers = d.get("signers", [])
    for s in signers:
        if s["user_id"] == user["id"]:
            s["status"] = "completed"
            s["timestamp"] = ts
    all_done = all(s["status"] == "completed" for s in signers) if signers else True
    new_status = "DITANDATANGANI"
    version["signature_status"] = "signed"
    await db.documents.update_one({"_id": oid(did)}, {
        "$push": {"signatures": signature},
        "$set": {"status": new_status, "signers": signers, "versions": d["versions"], "updated_at": now_iso()},
    })
    await log(user, "SIGN_DOCUMENT", "documents", document_id=did,
             metadata={"key_id": keyrec["key_id"], "version": version["version"]},
             ip=request.client.host if request.client else None)
    await notify(d["creator_id"], "Signing Completed", "Dokumen telah ditandatangani",
                 d["title"], document_id=did)
    return {"message": "Dokumen berhasil ditandatangani", "signature": {
        "signer_name": user["name"], "position": position, "algorithm": "RSA-2048",
        "hash_algorithm": "SHA-256", "public_key_id": keyrec["key_id"], "timestamp": ts,
    }}


@router.post("/{did}/finalize")
async def finalize(did: str, user: dict = Depends(require("SIGN_DOCUMENT"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if d["status"] != "DITANDATANGANI":
        raise HTTPException(status_code=409, detail="Dokumen harus ditandatangani sebelum difinalisasi")
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"status": "FINAL", "updated_at": now_iso()}})
    await log(user, "FINALIZE", "documents", document_id=did)
    return {"message": "Dokumen difinalisasi"}


# ---------------- Verification & Integrity ----------------
@router.get("/{did}/verify")
async def verify_document(did: str, user: dict = Depends(get_current_user)):
    return await _verify(did)


@router.get("/verify/by-number/{number:path}")
async def verify_by_number(number: str, user: dict = Depends(get_current_user)):
    d = await db.documents.find_one({"document_number": number})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    return await _verify(str(d["_id"]))


async def _verify(did: str):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    if not d.get("signatures"):
        return {"signature_valid": False, "integrity_verified": False, "message": "Dokumen belum ditandatangani",
                "document": {"title": d["title"], "number": d.get("document_number")}, "results": []}
    results = []
    all_ok = True
    for sig in d["signatures"]:
        version = next((v for v in d["versions"] if v["version"] == sig["document_version"]), None)
        keyrec = await db.signature_keys.find_one({"key_id": sig["public_key_id"]})
        if not version or not keyrec:
            results.append({**_sig_meta(sig), "signature_valid": False, "integrity_verified": False})
            all_ok = False
            continue
        recomputed = canonical_hash(_version_payload(d, version))
        integrity = recomputed == sig["hash"]
        valid = verify_signature(keyrec["public_key_pem"], recomputed, sig["signature"]) and integrity
        if not valid:
            all_ok = False
        results.append({**_sig_meta(sig), "signature_valid": valid, "integrity_verified": integrity})
    return {
        "signature_valid": all_ok, "integrity_verified": all_ok,
        "document": {"title": d["title"], "number": d.get("document_number"),
                     "type": d["type"], "version": d["current_version"], "status": d["status"]},
        "results": results,
    }


def _sig_meta(sig):
    return {
        "signer": sig["signer_name"], "position": sig["position"], "timestamp": sig["timestamp"],
        "algorithm": sig["algorithm"], "hash_algorithm": sig["hash_algorithm"],
        "version": sig["document_version"], "public_key_id": sig["public_key_id"],
    }


# ---------------- Archive ----------------
@router.post("/{did}/archive")
async def archive(did: str, user: dict = Depends(require("ARCHIVE_DOCUMENT"))):
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"archived": True, "status": "DIARSIPKAN", "updated_at": now_iso()}})
    await log(user, "ARCHIVE_DOCUMENT", "documents", document_id=did)
    return {"message": "Dokumen diarsipkan"}


@router.post("/{did}/restore")
async def restore(did: str, user: dict = Depends(require("ARCHIVE_DOCUMENT"))):
    await db.documents.update_one({"_id": oid(did)}, {"$set": {"archived": False, "status": "FINAL", "updated_at": now_iso()}})
    await log(user, "RESTORE_DOCUMENT", "documents", document_id=did)
    return {"message": "Dokumen dipulihkan"}


# ---------------- PDF ----------------
@router.get("/{did}/pdf")
async def document_pdf(did: str, user: dict = Depends(require("VIEW_DOCUMENTS"))):
    d = await db.documents.find_one({"_id": oid(did)})
    if not d:
        raise HTTPException(status_code=404, detail="Dokumen tidak ditemukan")
    version = d["versions"][-1]
    pdf_bytes = build_document_pdf(d, version, d.get("signatures", []))
    return StreamingResponse(io.BytesIO(pdf_bytes), media_type="application/pdf",
                             headers={"Content-Disposition": f'inline; filename="{did}.pdf"'})


# ---------------- Attachments ----------------
@router.post("/{did}/attachments")
async def upload_attachment(did: str, file: UploadFile = File(...), user: dict = Depends(require("UPLOAD_DOCUMENT"))):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_UPLOAD:
        raise HTTPException(status_code=400, detail=f"Tipe file tidak diizinkan: {ext}")
    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="Ukuran file melebihi 15MB")
    safe = f"{did}_{int(datetime.now().timestamp())}{ext}"
    path = os.path.join(STORAGE_ROOT, "attachments", safe)
    with open(path, "wb") as f:
        f.write(content)
    meta = {
        "id": safe, "filename": file.filename, "stored": safe, "size": len(content),
        "mime": file.content_type, "uploaded_by": user["name"], "uploaded_at": now_iso(),
    }
    await db.documents.update_one({"_id": oid(did)}, {"$push": {"attachments": meta}})
    await log(user, "UPLOAD_ATTACHMENT", "documents", document_id=did, metadata={"filename": file.filename})
    return meta


@router.get("/{did}/attachments/{aid}")
async def download_attachment(did: str, aid: str, user: dict = Depends(require("VIEW_DOCUMENTS"))):
    path = os.path.join(STORAGE_ROOT, "attachments", aid)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Lampiran tidak ditemukan")
    return StreamingResponse(open(path, "rb"), media_type="application/octet-stream",
                             headers={"Content-Disposition": f'attachment; filename="{aid}"'})


@router.delete("/{did}/attachments/{aid}")
async def delete_attachment(did: str, aid: str, user: dict = Depends(require("UPLOAD_DOCUMENT"))):
    await db.documents.update_one({"_id": oid(did)}, {"$pull": {"attachments": {"id": aid}}})
    p = os.path.join(STORAGE_ROOT, "attachments", aid)
    if os.path.exists(p):
        os.remove(p)
    await log(user, "DELETE_ATTACHMENT", "documents", document_id=did)
    return {"message": "Lampiran dihapus"}


# ---------------- Upload PDF as document ----------------
@router.post("/upload")
async def upload_pdf_document(file: UploadFile = File(...), title: str = Form(...), type: str = Form(...),
                              subject: str = Form(""), user: dict = Depends(require("UPLOAD_DOCUMENT"))):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext != ".pdf":
        raise HTTPException(status_code=400, detail="Hanya file PDF yang diizinkan")
    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="Ukuran file melebihi 15MB")
    safe = f"upload_{int(datetime.now().timestamp())}.pdf"
    with open(os.path.join(STORAGE_ROOT, "documents", safe), "wb") as f:
        f.write(content)
    v1 = {"version": 1, "content_rendered": f"[Dokumen PDF diunggah: {file.filename}]", "fields": {},
          "status": "DRAFT", "signature_status": "none", "change_description": "PDF diunggah",
          "uploaded_file": safe, "created_by": user["id"], "created_by_name": user["name"], "created_at": now_iso()}
    doc = {
        "document_number": None, "title": title, "type": type, "subject": subject, "description": "",
        "date": now_iso(), "status": "DRAFT", "current_version": 1, "fields": {},
        "creator_id": user["id"], "creator_name": user["name"], "signers": [], "signatures": [],
        "attachments": [], "approvals": [], "versions": [v1], "archived": False,
        "uploaded": True, "created_at": now_iso(), "updated_at": now_iso(), "created_by": user["id"],
    }
    res = await db.documents.insert_one(doc)
    await log(user, "UPLOAD_DOCUMENT", "documents", document_id=str(res.inserted_id))
    return {"id": str(res.inserted_id)}
