import re
from datetime import datetime, timezone
from bson import ObjectId

ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]

STATUS = {
    "DRAFT": "DRAFT",
    "MENUNGGU_REVIEW": "MENUNGGU_REVIEW",
    "MENUNGGU_TTD": "MENUNGGU_TTD",
    "DITANDATANGANI": "DITANDATANGANI",
    "DITOLAK": "DITOLAK",
    "DIREVISI": "DIREVISI",
    "DIARSIPKAN": "DIARSIPKAN",
    "FINAL": "FINAL",
}

# Allowed transitions
TRANSITIONS = {
    "DRAFT": ["MENUNGGU_REVIEW", "MENUNGGU_TTD", "DIARSIPKAN"],
    "MENUNGGU_REVIEW": ["MENUNGGU_TTD", "DITOLAK", "DIREVISI"],
    "MENUNGGU_TTD": ["DITANDATANGANI", "DITOLAK", "DIREVISI"],
    "DITANDATANGANI": ["FINAL", "DIREVISI"],
    "DIREVISI": ["MENUNGGU_TTD", "MENUNGGU_REVIEW"],
    "FINAL": ["DIARSIPKAN", "DIREVISI"],
    "DITOLAK": ["DIREVISI"],
    "DIARSIPKAN": [],
}


def can_transition(current: str, new: str) -> bool:
    return new in TRANSITIONS.get(current, [])


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def oid(v):
    return ObjectId(v) if not isinstance(v, ObjectId) else v


def ser(doc: dict) -> dict:
    """Serialize a mongo document -> JSON-safe dict with id."""
    if doc is None:
        return None
    d = dict(doc)
    if "_id" in d:
        d["id"] = str(d.pop("_id"))
    for k, v in list(d.items()):
        if isinstance(v, ObjectId):
            d[k] = str(v)
    return d


def render_template(html: str, fields: dict) -> str:
    """Safe placeholder replacement: replaces {key} tokens only. No code execution."""
    def repl(m):
        key = m.group(1).strip()
        return str(fields.get(key, m.group(0)))
    return re.sub(r"\{([a-zA-Z0-9_]+)\}", repl, html or "")


def format_number(rule: dict, seq: int, year: int, month: int) -> str:
    fmt = rule.get("format") or "{prefix}/{seq:04d}/RH/{roman}/{year}"
    try:
        return fmt.format(prefix=rule["prefix"], seq=seq, roman=ROMAN[month], year=year, month=month)
    except Exception:
        return f"{rule['prefix']}/{seq:04d}/RH/{ROMAN[month]}/{year}"
