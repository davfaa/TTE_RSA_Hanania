# Test Credentials — Sistem Persuratan Digital Rumah Hanania

Backend: FastAPI (port 8001) · Frontend: React (port 3000) · DB: MongoDB (`rumah_hanania`)

## Accounts (password login + PIN `123456` for signing)

| Role | Name | Email | Password | Active Position (signing) |
|------|------|-------|----------|---------------------------|
| Administrator | Administrator | admin@rumahhanania.id | Admin#2026 | Administrator Sistem (no TTD) |
| Dokter / Direktur | dr. Sari Handayani | sari@rumahhanania.id | Dokter#2026 | Kepala Klinik (TTD ✔) |
| Direktur | dr. Gita Marissa | gita@rumahhanania.id | Dokter#2026 | Direktur Operasional (TTD ✔) |
| Bidan | Bidan Ratna Sari | ratna@rumahhanania.id | Bidan#2026 | Bidan Penolong (TTD ✔) |
| Staf | Andi Petugas | andi@rumahhanania.id | Staf#2026 | Staf Administrasi (no TTD) |

Signing PIN for all demo users: **123456**

## Key auth endpoints
- POST /api/auth/login  (body: {email, password}) → {access_token, user}
- GET  /api/auth/me     (Bearer token)
- POST /api/auth/pin    (set 6-digit PIN)
- POST /api/auth/switch-position
- Auth scheme: JWT Bearer token in `Authorization` header (stored in localStorage `rh_token`).

## Core signing flow test
create doc → POST /api/documents/{id}/assign-number → /signers → /submit → /sign (pin) → GET /verify
