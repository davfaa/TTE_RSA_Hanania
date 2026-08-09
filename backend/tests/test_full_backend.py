"""Comprehensive backend test suite for Klinik Pratama Rumah Hanania.
Tests the FULL public URL through ingress, mirroring what the frontend calls.
Run: pytest /app/backend/tests/test_full_backend.py -v
"""
import os
import io
import time
import pytest
import requests

BASE = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE:
    # fallback to reading frontend/.env
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE = line.split("=", 1)[1].strip().rstrip("/")
API = f"{BASE}/api"

CREDS = {
    "admin":  ("admin@rumahhanania.id",  "Admin#2026"),
    "sari":   ("sari@rumahhanania.id",   "Dokter#2026"),
    "gita":   ("gita@rumahhanania.id",   "Dokter#2026"),
    "ratna":  ("ratna@rumahhanania.id",  "Bidan#2026"),
    "andi":   ("andi@rumahhanania.id",   "Staf#2026"),
}


def H(t): return {"Authorization": f"Bearer {t}"}


def login(email, pw):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": pw}, timeout=15)
    return r


@pytest.fixture(scope="session")
def tokens():
    out = {}
    for k, (e, p) in CREDS.items():
        r = login(e, p)
        assert r.status_code == 200, f"login {k}: {r.status_code} {r.text}"
        out[k] = r.json()
    return out


# ---------------- Health / Auth ----------------
def test_health():
    r = requests.get(f"{API}/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_login_invalid_returns_401():
    r = requests.post(f"{API}/auth/login", json={"email": "nope@x.z", "password": "bad"})
    assert r.status_code == 401


def test_login_success_returns_token_user(tokens):
    for k, v in tokens.items():
        assert "access_token" in v
        assert v["user"]["email"] == CREDS[k][0]
        assert isinstance(v["user"]["permissions"], list)


def test_me_endpoint(tokens):
    t = tokens["sari"]["access_token"]
    r = requests.get(f"{API}/auth/me", headers=H(t))
    assert r.status_code == 200
    assert r.json()["email"] == "sari@rumahhanania.id"


# ---------------- RBAC ----------------
def test_rbac_staff_cannot_list_users(tokens):
    t = tokens["andi"]["access_token"]
    r = requests.get(f"{API}/users", headers=H(t))
    assert r.status_code == 403


def test_rbac_admin_can_list_users(tokens):
    t = tokens["admin"]["access_token"]
    r = requests.get(f"{API}/users", headers=H(t))
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) or isinstance(data.get("items"), list)


def test_rbac_staff_cannot_view_audit(tokens):
    t = tokens["andi"]["access_token"]
    r = requests.get(f"{API}/audit", headers=H(t))
    assert r.status_code == 403


# ---------------- Dashboard ----------------
def test_dashboard_stats(tokens):
    t = tokens["sari"]["access_token"]
    r = requests.get(f"{API}/dashboard/stats", headers=H(t))
    assert r.status_code == 200
    d = r.json()
    # ensure key groupings exist
    assert any(k in d for k in ("cards", "stats", "total", "counts", "by_type", "by_status"))


# ---------------- Templates & document-types ----------------
def test_templates_and_types(tokens):
    t = tokens["sari"]["access_token"]
    r1 = requests.get(f"{API}/templates", headers=H(t))
    r2 = requests.get(f"{API}/document-types", headers=H(t))
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert isinstance(r1.json(), list) or "items" in r1.json()
    assert isinstance(r2.json(), list) or "items" in r2.json()


# ---------------- Document CRUD & Numbering ----------------
@pytest.fixture(scope="session")
def draft_doc(tokens):
    t = tokens["sari"]["access_token"]
    r = requests.post(f"{API}/documents", headers=H(t), json={
        "title": "TEST_SK Draft", "type": "Surat Keputusan", "fields": {},
        "content_rendered": "Isi uji dokumen SK.",
    })
    assert r.status_code == 200, r.text
    return r.json()["id"], t


def test_document_get_and_list(draft_doc, tokens):
    did, t = draft_doc
    g = requests.get(f"{API}/documents/{did}", headers=H(t))
    assert g.status_code == 200
    assert g.json()["title"] == "TEST_SK Draft"
    l = requests.get(f"{API}/documents", headers=H(t), params={"q": "TEST_SK"})
    assert l.status_code == 200
    assert l.json()["total"] >= 1


def test_assign_number_unique(draft_doc, tokens):
    did, t = draft_doc
    r = requests.post(f"{API}/documents/{did}/assign-number", headers=H(t))
    assert r.status_code == 200
    num = r.json()["document_number"]
    assert "/" in num and "RH" in num
    # calling again returns same number (idempotent)
    r2 = requests.post(f"{API}/documents/{did}/assign-number", headers=H(t))
    assert r2.json()["document_number"] == num


# ---------------- Full signing + integrity ----------------
@pytest.fixture(scope="session")
def signed_doc(tokens):
    t = tokens["sari"]["access_token"]
    sari = tokens["sari"]["user"]
    d = requests.post(f"{API}/documents", headers=H(t), json={
        "title": "TEST_SK Signing", "type": "Surat Keputusan", "fields": {},
        "content_rendered": "Isi untuk uji tanda tangan.",
    }).json()
    did = d["id"]
    requests.post(f"{API}/documents/{did}/assign-number", headers=H(t))
    requests.post(f"{API}/documents/{did}/signers", headers=H(t), json={
        "signers": [{"user_id": sari["id"], "name": sari["name"], "position": "Kepala Klinik", "sequence": 1}]
    })
    s = requests.post(f"{API}/documents/{did}/submit", headers=H(t))
    assert s.status_code == 200, s.text
    return did, t


def test_sign_wrong_pin_returns_400(signed_doc, tokens):
    did, t = signed_doc
    r = requests.post(f"{API}/documents/{did}/sign", headers=H(t),
                      json={"pin": "000000", "position": "Kepala Klinik"})
    assert r.status_code == 400


def test_sign_unauthorized_user_returns_403(signed_doc, tokens):
    did, _ = signed_doc
    tandi = tokens["andi"]["access_token"]
    r = requests.post(f"{API}/documents/{did}/sign", headers=H(tandi),
                      json={"pin": "123456"})
    assert r.status_code == 403


def test_sign_success_and_verify(signed_doc, tokens):
    did, t = signed_doc
    r = requests.post(f"{API}/documents/{did}/sign", headers=H(t),
                     json={"pin": "123456", "position": "Kepala Klinik"})
    assert r.status_code == 200, r.text

    v = requests.get(f"{API}/documents/{did}/verify", headers=H(t)).json()
    assert v["signature_valid"] is True
    assert v["integrity_verified"] is True


def test_verify_by_number(signed_doc, tokens):
    did, t = signed_doc
    d = requests.get(f"{API}/documents/{did}", headers=H(t)).json()
    num = d.get("document_number")
    assert num
    r = requests.get(f"{API}/documents/verify/by-number/{num}", headers=H(t))
    assert r.status_code == 200
    assert r.json()["signature_valid"] is True


def test_pdf_download(signed_doc, tokens):
    did, t = signed_doc
    r = requests.get(f"{API}/documents/{did}/pdf", headers=H(t))
    assert r.status_code == 200
    assert r.headers.get("content-type", "").startswith("application/pdf")
    assert r.content[:4] == b"%PDF"


def test_integrity_fail_after_tamper(tokens):
    """Tamper version content directly in DB via pymongo, expect verify=false."""
    import pymongo
    from bson import ObjectId
    t = tokens["sari"]["access_token"]
    sari = tokens["sari"]["user"]
    d = requests.post(f"{API}/documents", headers=H(t), json={
        "title": "TEST_Tamper", "type": "Surat Keputusan", "fields": {},
        "content_rendered": "Isi asli.",
    }).json()
    did = d["id"]
    requests.post(f"{API}/documents/{did}/assign-number", headers=H(t))
    requests.post(f"{API}/documents/{did}/signers", headers=H(t), json={
        "signers": [{"user_id": sari["id"], "name": sari["name"], "position": "Kepala Klinik", "sequence": 1}]
    })
    requests.post(f"{API}/documents/{did}/submit", headers=H(t))
    r = requests.post(f"{API}/documents/{did}/sign", headers=H(t),
                      json={"pin": "123456", "position": "Kepala Klinik"})
    assert r.status_code == 200

    v = requests.get(f"{API}/documents/{did}/verify", headers=H(t)).json()
    assert v["signature_valid"] and v["integrity_verified"]

    # Tamper
    cli = pymongo.MongoClient("mongodb://localhost:27017")
    col = cli["rumah_hanania"]["documents"]
    doc = col.find_one({"_id": ObjectId(did)})
    doc["versions"][-1]["content_rendered"] = "Isi TAMPERED."
    col.update_one({"_id": ObjectId(did)}, {"$set": {"versions": doc["versions"]}})
    v2 = requests.get(f"{API}/documents/{did}/verify", headers=H(t)).json()
    assert v2["signature_valid"] is False
    assert v2["integrity_verified"] is False


# ---------------- Versioning ----------------
def test_revise_creates_new_version_and_clears_signatures(signed_doc, tokens):
    did, t = signed_doc
    r = requests.post(f"{API}/documents/{did}/revise", headers=H(t),
                      json={"content_rendered": "Isi versi baru", "change_description": "revisi uji"})
    assert r.status_code == 200
    ver = r.json()["version"]
    assert ver >= 2
    d = requests.get(f"{API}/documents/{did}", headers=H(t)).json()
    assert d["current_version"] == ver
    assert d["signatures"] == []


# ---------------- Archive / restore ----------------
def test_archive_and_restore(draft_doc, tokens):
    did, t = draft_doc
    tadmin = tokens["admin"]["access_token"]
    a = requests.post(f"{API}/documents/{did}/archive", headers=H(tadmin))
    assert a.status_code == 200
    r = requests.post(f"{API}/documents/{did}/restore", headers=H(tadmin))
    assert r.status_code == 200


# ---------------- Attachments ----------------
def test_attachment_reject_bad_ext(draft_doc, tokens):
    did, t = draft_doc
    files = {"file": ("bad.exe", b"MZ\x00\x00", "application/octet-stream")}
    r = requests.post(f"{API}/documents/{did}/attachments", headers=H(t), files=files)
    assert r.status_code == 400


def test_attachment_upload_ok(draft_doc, tokens):
    did, t = draft_doc
    files = {"file": ("ok.pdf", b"%PDF-1.4\n%test\n", "application/pdf")}
    r = requests.post(f"{API}/documents/{did}/attachments", headers=H(t), files=files)
    assert r.status_code == 200, r.text
    assert "id" in r.json()


# ---------------- Reports ----------------
def test_reports_types(tokens):
    t = tokens["admin"]["access_token"]
    r = requests.get(f"{API}/reports/types", headers=H(t))
    assert r.status_code == 200


def test_reports_generate(tokens):
    t = tokens["admin"]["access_token"]
    r = requests.post(f"{API}/reports/generate", headers=H(t),
                     json={"report_type": "documents_summary",
                           "period_start": "2025-01-01", "period_end": "2026-12-31"})
    assert r.status_code == 200, r.text


# ---------------- Notifications ----------------
def test_notifications(tokens):
    t = tokens["sari"]["access_token"]
    r = requests.get(f"{API}/notifications", headers=H(t))
    assert r.status_code == 200
    d = r.json()
    assert "items" in d or isinstance(d, list)


# ---------------- Audit ----------------
def test_audit_admin_can_view(tokens):
    t = tokens["admin"]["access_token"]
    r = requests.get(f"{API}/audit", headers=H(t))
    assert r.status_code == 200


# ---------------- PIN & password mgmt ----------------
def test_set_pin_validation(tokens):
    t = tokens["sari"]["access_token"]
    r = requests.post(f"{API}/auth/pin", headers=H(t), json={"pin": "abc"})
    assert r.status_code in (400, 422)
    r2 = requests.post(f"{API}/auth/pin", headers=H(t), json={"pin": "123456"})
    assert r2.status_code == 200


def test_switch_position_invalid(tokens):
    t = tokens["sari"]["access_token"]
    r = requests.post(f"{API}/auth/switch-position", headers=H(t),
                     json={"position": "Jabatan Palsu Xyz"})
    assert r.status_code == 400
