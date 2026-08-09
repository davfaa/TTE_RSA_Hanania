# PRD — Sistem Persuratan Digital Rumah Hanania

## Problem Statement
Aplikasi full-stack internal & local-first untuk Klinik Pratama Rumah Hanania: manajemen persuratan/dokumen, generator surat berbasis template, penomoran otomatis, alur approval, prototipe tanda tangan digital RSA + SHA-256 dengan konfirmasi PIN, verifikasi tanda tangan & integritas, versioning, arsip, audit trail, laporan, notifikasi, dan administrasi RBAC. Bukan TTE tersertifikasi; tanpa integrasi pemerintah/BPJS/RME.

## Tech Stack (user-chosen)
React + FastAPI + MongoDB; JWT auth (email/password) + 6-digit signing PIN; ReportLab PDF; `cryptography` RSA-2048/SHA-256.

## Sumber Kebenaran (proposal)
Klinik: Klinik Pratama Rumah Hanania, Jln. Desa Sukadamai RT01/RW06, Tanah Sareal, Kota Bogor 16165, Telp 0857-1417-8178. 18 jenis surat, 5 peran, penomoran `PREFIX/NNNN/RH/{ROMAN}/{YYYY}`.

## User Personas
- Administrator (kelola sistem), Direktur/Pimpinan (approve/sign), Dokter & Bidan (buat + sign sesuai kewenangan), Staf/Petugas (buat/unggah draft).

## Implemented (2026-08-09)
- Auth JWT + PIN (bcrypt), brute-force lockout, PIN lockout, switch active position.
- RBAC: 24 permission, 5 peran, ditegakkan di backend (`require()`), route guard + sidebar hiding di frontend.
- Dokumen: CRUD, list (search/filter/sort/pagination), metadata, versi, revisi (versi baru), arsip/restore, upload PDF.
- Generator surat berbasis template (field dinamis, safe placeholder render) + pratinjau.
- Penomoran otomatis atomik anti-duplikat + riwayat + aturan.
- PDF berkop Rumah Hanania (ReportLab), pratinjau & unduh terautentikasi.
- Approval multi-signer, submit→MENUNGGU_TTD, approve/reject.
- Tanda tangan RSA+SHA-256 dengan PIN; private key dienkripsi Fernet (tidak diekspos).
- Verifikasi tanda tangan & integritas (by id & by number); tamper → gagal.
- Lampiran (validasi ext/size), audit trail (read-only), notifikasi, laporan (+form Puskesmas).
- Admin: users, roles/permission matrix, jabatan, signing authority, numbering, template editor, settings.
- 20+ halaman, responsif desktop+mobile (bottom nav), states loading/empty/error.
- Automated tests: `backend/tests/test_main.py` (4/4) + testing-agent suite (27/27) passing.

## Status
Semua acceptance criteria inti tercapai & terverifikasi. Signing flow end-to-end valid; tamper→invalid; wrong PIN→400; unauthorized→403.

## Backlog / Next (P1/P2)
- Template editor kanvas A4 WYSIWYG (saat ini editor field + konten teks).
- Export laporan ke PDF server-side (saat ini cetak browser).
- Delegasi signing authority & multi-step sequential enforcement lebih ketat.
- Upload signed PDF verification (hash file PDF).
