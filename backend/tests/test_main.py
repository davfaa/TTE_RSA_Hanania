"""Automated backend tests. Run: cd /app/backend && python -m pytest tests -q
Requires backend running on localhost:8001 (supervisor)."""
import requests

B = "http://localhost:8001/api"


def _tok(email, pw):
    r = requests.post(f"{B}/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return r.json()["access_token"], r.json()["user"]


def H(t):
    return {"Authorization": f"Bearer {t}"}


def test_health():
    assert requests.get(f"{B}/health").json()["status"] == "ok"


def test_login_invalid():
    assert requests.post(f"{B}/auth/login", json={"email": "x@y.z", "password": "bad"}).status_code == 401


def test_rbac_staff_cannot_manage_users():
    st, _ = _tok("andi@rumahhanania.id", "Staf#2026")
    assert requests.get(f"{B}/users", headers=H(st)).status_code == 403


def test_full_signing_and_integrity():
    st, sari = _tok("sari@rumahhanania.id", "Dokter#2026")
    did = requests.post(f"{B}/documents", headers=H(st), json={
        "title": "SK Uji Test", "type": "Surat Keputusan", "fields": {},
        "content_rendered": "Isi uji."}).json()["id"]
    requests.post(f"{B}/documents/{did}/assign-number", headers=H(st))
    requests.post(f"{B}/documents/{did}/signers", headers=H(st), json={
        "signers": [{"user_id": sari["id"], "name": sari["name"], "position": "Kepala Klinik", "sequence": 1}]})
    requests.post(f"{B}/documents/{did}/submit", headers=H(st))

    # wrong PIN
    assert requests.post(f"{B}/documents/{did}/sign", headers=H(st),
                         json={"pin": "000000", "position": "Kepala Klinik"}).status_code == 400
    # unauthorized signer
    atk, _ = _tok("andi@rumahhanania.id", "Staf#2026")
    assert requests.post(f"{B}/documents/{did}/sign", headers=H(atk), json={"pin": "123456"}).status_code == 403
    # correct sign
    assert requests.post(f"{B}/documents/{did}/sign", headers=H(st),
                         json={"pin": "123456", "position": "Kepala Klinik"}).status_code == 200
    # verify valid
    v = requests.get(f"{B}/documents/{did}/verify", headers=H(st)).json()
    assert v["signature_valid"] and v["integrity_verified"]
    # PDF
    assert requests.get(f"{B}/documents/{did}/pdf", headers=H(st)).status_code == 200
