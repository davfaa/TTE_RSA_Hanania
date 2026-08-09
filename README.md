# Sistem Manajemen Persuratan & Dokumen Terintegrasi dengan Tanda Tangan Digital RSA — Klinik Pratama Rumah Hanania

Aplikasi full-stack internal & local-first untuk manajemen persuratan, penomoran otomatis, alur persetujuan, dan **prototipe tanda tangan digital RSA + SHA-256** dengan verifikasi integritas.

> ⚠️ Tanda tangan digital pada sistem ini adalah **prototipe teknis (RSA-2048 + SHA-256)**, **bukan** Tanda Tangan Elektronik (TTE) tersertifikasi. Sistem tidak terintegrasi dengan sistem pemerintah/BPJS/RME.

## Arsitektur & Teknologi
- **Frontend**: React 18 + React Router + Tailwind CSS + Recharts + lucide-react
- **Backend**: Python + FastAPI (OpenAPI/Swagger di `/docs`)
- **Database**: MongoDB (motor async)
- **Kriptografi**: `cryptography` (RSA-2048, SHA-256); private key dienkripsi at-rest dengan Fernet
- **PDF**: ReportLab (kop surat Rumah Hanania)
- **Auth**: JWT Bearer + bcrypt (password & PIN)

```
backend/
  server.py            # entrypoint FastAPI + startup seed & index
  core/                # config, db, security(RBAC), crypto_util(RSA), pdf_util, audit, helpers
  routers/             # auth, admin, documents, templates, numbering, reports, notifications, audit, dashboard
  models.py            # Pydantic schemas
  seed.py              # roles, positions, users, templates, doc types, numbering, demo docs
  tests/test_main.py   # automated tests (auth, RBAC, signing, integrity)
frontend/
  src/lib/             # api, auth context, ui kit, render
  src/components/       # Layout, Logo, PdfPreview, PinModal
  src/pages/            # 20+ pages (dashboard, documents, generator, approval, admin, reports...)
```

## Menjalankan (environment ini)
Backend, frontend, dan MongoDB dikelola oleh supervisor dan sudah berjalan.
```bash
sudo supervisorctl restart backend frontend
```
- Frontend: `REACT_APP_BACKEND_URL` (lihat `frontend/.env`)
- API docs: `<REACT_APP_BACKEND_URL>/docs`

## Menjalankan secara lokal (VS Code)
```bash
# 1. MongoDB
docker compose up -d        # menjalankan MongoDB (lihat docker-compose.yml)

# 2. Backend
cd backend
cp .env.example .env        # sesuaikan nilai
pip install -r requirements.txt
uvicorn server:app --reload --port 8001

# 3. Frontend
cd frontend
cp .env.example .env        # set REACT_APP_BACKEND_URL=http://localhost:8001
yarn install
yarn start
```

## Environment Variables (backend/.env)
| Var | Deskripsi |
|-----|-----------|
| MONGO_URL | URL koneksi MongoDB |
| DB_NAME | Nama database |
| JWT_SECRET | Secret penandatangan JWT |
| ENCRYPTION_KEY | Fernet key (32-byte base64) untuk enkripsi private key |
| ACCESS_TOKEN_MINUTES | Masa berlaku token |
| ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_PIN | Kredensial admin awal (seed) |
| STORAGE_ROOT | Root penyimpanan file/lampiran |
| CORS_ORIGINS | Daftar origin (`*` atau dipisah koma) |

## Kredensial Demo
Lihat `memory/test_credentials.md`. PIN tanda tangan semua akun demo: `123456`.

## Fitur Utama
Autentikasi JWT + PIN, RBAC (5 peran, 24 permission ditegakkan di backend), multi-jabatan per user dengan konteks tanda tangan aktif, generator surat berbasis template (field dinamis), penomoran otomatis anti-duplikat, PDF berkop, alur approval multi-signer, tanda tangan RSA+SHA-256 dengan konfirmasi PIN & rate-limit, verifikasi tanda tangan & integritas, versioning, arsip, audit trail, notifikasi, laporan internal (termasuk form Puskesmas), manajemen user/role/jabatan/signing authority/penomoran/template.

## Kriptografi — cara kerja
1. Kanonikalisasi metadata + isi versi dokumen → JSON stabil.
2. SHA-256 → digest.
3. RSA-2048 (PKCS1v15) menandatangani digest dengan private key penanda tangan (dienkripsi Fernet, tidak pernah diekspos).
4. Verifikasi menghitung ulang digest dari versi tersimpan lalu memverifikasi dengan public key. Perubahan isi → integritas gagal.

## Testing
```bash
cd backend && python -m pytest tests -q
```
Mencakup: login invalid, RBAC 403, alur tanda tangan lengkap (PIN salah ditolak, penanda tak berwenang ditolak, tanda tangan sah valid, tamper → verifikasi gagal, PDF).
