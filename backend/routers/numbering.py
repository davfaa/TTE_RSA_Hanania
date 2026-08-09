from fastapi import APIRouter, Depends
from core.db import db
from core.security import get_current_user, require
from core.audit import log
from core.helpers import ser, now_iso
from models import NumberingRuleIn

router = APIRouter(prefix="/api/numbering", tags=["numbering"])


@router.get("/rules")
async def list_rules(user: dict = Depends(get_current_user)):
    return [ser(r) async for r in db.numbering_rules.find().sort("document_type", 1)]


@router.post("/rules")
async def upsert_rule(body: NumberingRuleIn, user: dict = Depends(require("MANAGE_NUMBERING"))):
    await db.numbering_rules.update_one({"document_type": body.document_type},
        {"$set": {"prefix": body.prefix, "format": body.format}}, upsert=True)
    await log(user, "MANAGE_NUMBERING", "numbering", metadata={"type": body.document_type})
    return {"message": "Aturan penomoran disimpan"}


@router.get("/history")
async def history(user: dict = Depends(get_current_user)):
    return [ser(n) async for n in db.letter_numbers.find().sort("created_at", -1).limit(100)]
