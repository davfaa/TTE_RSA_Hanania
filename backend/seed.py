from datetime import datetime, timezone, timedelta
from core.db import db
from core.config import ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PIN
from core.security import hash_password, hash_pin, ROLE_PERMISSIONS
from core.helpers import now_iso

POSITIONS = [
    {"name": "Direktur Operasional", "signing_authority": True},
    {"name": "Kepala Klinik", "signing_authority": True},
    {"name": "Dokter Penanggung Jawab", "signing_authority": True},
    {"name": "Dokter Umum", "signing_authority": True},
    {"name": "Bidan Penolong", "signing_authority": True},
    {"name": "Bidan Pendamping", "signing_authority": False},
    {"name": "Staf Administrasi", "signing_authority": False},
    {"name": "Administrator Sistem", "signing_authority": False},
]

DOC_TYPES = [
    ("Surat Keterangan Sakit", "SKS"), ("Surat Keterangan Sehat", "SKSH"), ("Surat Cuti", "SC"),
    ("Surat Keterangan Hamil", "SKH"), ("Surat Keterangan Kematian", "SKK"),
    ("Surat Keterangan Kelahiran", "SKL"), ("Surat Rujukan", "SR"), ("Surat Rujukan Laboratorium", "SRL"),
    ("Surat Layak Terbang", "SLT"), ("Surat Tugas", "ST"), ("Surat Imunisasi", "SI"),
    ("Surat Hasil Laboratorium", "SHL"), ("Surat Undangan", "SU"), ("Surat Rapat", "SRP"),
    ("Surat Keputusan", "SK"), ("Standar Operasional Prosedur", "SOP"),
    ("Laporan Internal Klinik", "LIK"), ("Laporan Puskesmas", "LP"),
]

TEMPLATES = [
    {
        "name": "Surat Keterangan Sakit", "type": "Surat Keterangan Sakit", "active": True,
        "fields": [
            {"key": "nama_pasien", "label": "Nama Pasien", "type": "text", "required": True},
            {"key": "usia", "label": "Usia", "type": "text", "required": True},
            {"key": "alamat", "label": "Alamat", "type": "text", "required": True},
            {"key": "diagnosis", "label": "Diagnosis", "type": "text", "required": True},
            {"key": "lama_istirahat", "label": "Lama Istirahat (hari)", "type": "text", "required": True},
            {"key": "nama_dokter", "label": "Nama Dokter", "type": "text", "required": True},
        ],
        "content_html": ("Yang bertanda tangan di bawah ini, dokter Klinik Pratama Rumah Hanania, menerangkan bahwa:\n\n"
                         "Nama: {nama_pasien}\nUsia: {usia}\nAlamat: {alamat}\n\n"
                         "Berdasarkan hasil pemeriksaan, pasien tersebut menderita {diagnosis} dan memerlukan istirahat "
                         "selama {lama_istirahat} hari terhitung sejak tanggal surat ini dikeluarkan.\n\n"
                         "Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.\n\n"
                         "Dokter Pemeriksa,\n{nama_dokter}"),
    },
    {
        "name": "Surat Keterangan Kelahiran", "type": "Surat Keterangan Kelahiran", "active": True,
        "fields": [
            {"key": "nama_bayi", "label": "Nama Bayi", "type": "text", "required": True},
            {"key": "jenis_kelamin", "label": "Jenis Kelamin", "type": "text", "required": True},
            {"key": "tanggal_lahir", "label": "Tanggal Lahir", "type": "date", "required": True},
            {"key": "berat_lahir", "label": "Berat Lahir (gram)", "type": "text", "required": True},
            {"key": "panjang_lahir", "label": "Panjang Lahir (cm)", "type": "text", "required": True},
            {"key": "nama_ibu", "label": "Nama Ibu", "type": "text", "required": True},
            {"key": "nama_ayah", "label": "Nama Ayah", "type": "text", "required": True},
        ],
        "content_html": ("Klinik Pratama Rumah Hanania menerangkan bahwa telah lahir seorang bayi dengan data sebagai berikut:\n\n"
                         "Nama Bayi: {nama_bayi}\nJenis Kelamin: {jenis_kelamin}\nTanggal Lahir: {tanggal_lahir}\n"
                         "Berat Lahir: {berat_lahir} gram\nPanjang Lahir: {panjang_lahir} cm\n"
                         "Nama Ibu: {nama_ibu}\nNama Ayah: {nama_ayah}\n\n"
                         "Demikian surat keterangan kelahiran ini dibuat dengan sebenarnya."),
    },
    {
        "name": "Surat Tugas", "type": "Surat Tugas", "active": True,
        "fields": [
            {"key": "nama_petugas", "label": "Nama Petugas", "type": "text", "required": True},
            {"key": "jabatan", "label": "Jabatan", "type": "text", "required": True},
            {"key": "tujuan", "label": "Tujuan", "type": "text", "required": True},
            {"key": "tanggal_tugas", "label": "Tanggal Tugas", "type": "date", "required": True},
            {"key": "keperluan", "label": "Keperluan", "type": "text", "required": True},
        ],
        "content_html": ("Dengan ini menugaskan:\n\nNama: {nama_petugas}\nJabatan: {jabatan}\n\n"
                         "Untuk melaksanakan tugas ke {tujuan} pada tanggal {tanggal_tugas} dengan keperluan {keperluan}.\n\n"
                         "Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab."),
    },
    {
        "name": "Surat Keputusan", "type": "Surat Keputusan", "active": True,
        "fields": [
            {"key": "tentang", "label": "Tentang", "type": "text", "required": True},
            {"key": "menimbang", "label": "Menimbang", "type": "text", "required": True},
            {"key": "memutuskan", "label": "Memutuskan", "type": "text", "required": True},
        ],
        "content_html": ("SURAT KEPUTUSAN\nTentang: {tentang}\n\nMenimbang: {menimbang}\n\n"
                         "MEMUTUSKAN:\n{memutuskan}\n\nKeputusan ini berlaku sejak tanggal ditetapkan."),
    },
]


async def seed():
    # Roles
    for name, perms in ROLE_PERMISSIONS.items():
        await db.roles.update_one({"name": name}, {"$set": {"name": name, "permissions": perms}}, upsert=True)

    # Positions
    for p in POSITIONS:
        await db.positions.update_one({"name": p["name"]}, {"$set": p}, upsert=True)

    # Document types
    for name, prefix in DOC_TYPES:
        await db.document_types.update_one({"name": name}, {"$set": {"name": name, "prefix": prefix}}, upsert=True)

    # Numbering rules
    for name, prefix in DOC_TYPES:
        await db.numbering_rules.update_one({"document_type": name},
            {"$setOnInsert": {"document_type": name, "prefix": prefix,
             "format": "{prefix}/{seq:04d}/RH/{roman}/{year}"}}, upsert=True)

    # Templates
    for t in TEMPLATES:
        exists = await db.templates.find_one({"name": t["name"]})
        if not exists:
            await db.templates.insert_one({**t, "versions": [{"version": 1, "content_html": t["content_html"],
                "created_at": now_iso(), "created_by": "system"}], "created_at": now_iso(), "created_by": "system"})

    # Users
    admin = await db.users.find_one({"email": ADMIN_EMAIL})
    if not admin:
        await db.users.insert_one({
            "name": "Administrator", "email": ADMIN_EMAIL, "password_hash": hash_password(ADMIN_PASSWORD),
            "pin_hash": hash_pin(ADMIN_PIN), "roles": ["Administrator"],
            "positions": [{"name": "Administrator Sistem", "signing_authority": False}],
            "active_position": "Administrator Sistem", "status": "active", "pin_attempts": 0,
            "created_at": now_iso(),
        })
    else:
        await db.users.update_one({"email": ADMIN_EMAIL}, {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}})

    demo_users = [
        ("dr. Sari Handayani", "sari@rumahhanania.id", "Dokter#2026", ["Dokter", "Direktur/Pimpinan"],
         [{"name": "Kepala Klinik", "signing_authority": True},
          {"name": "Dokter Penanggung Jawab", "signing_authority": True}], "Kepala Klinik"),
        ("dr. Gita Marissa", "gita@rumahhanania.id", "Dokter#2026", ["Direktur/Pimpinan", "Dokter"],
         [{"name": "Direktur Operasional", "signing_authority": True}], "Direktur Operasional"),
        ("Bidan Ratna Sari", "ratna@rumahhanania.id", "Bidan#2026", ["Bidan"],
         [{"name": "Bidan Penolong", "signing_authority": True}], "Bidan Penolong"),
        ("Andi Petugas", "andi@rumahhanania.id", "Staf#2026", ["Staf/Petugas"],
         [{"name": "Staf Administrasi", "signing_authority": False}], "Staf Administrasi"),
    ]
    for name, email, pw, roles, positions, active in demo_users:
        if not await db.users.find_one({"email": email}):
            await db.users.insert_one({
                "name": name, "email": email, "password_hash": hash_password(pw), "pin_hash": hash_pin("123456"),
                "roles": roles, "positions": positions, "active_position": active,
                "status": "active", "pin_attempts": 0, "created_at": now_iso(),
            })

    # Signing authorities
    if await db.signing_authorities.count_documents({}) == 0:
        auths = [
            ("Surat Keputusan", "Direktur Operasional", 1), ("Surat Keputusan", "Kepala Klinik", 1),
            ("Surat Tugas", "Kepala Klinik", 1), ("Surat Keterangan Sakit", "Dokter Penanggung Jawab", 1),
            ("Surat Keterangan Sakit", "Dokter Umum", 1), ("Surat Keterangan Kelahiran", "Bidan Penolong", 1),
            ("Standar Operasional Prosedur", "Kepala Klinik", 1), ("Surat Rujukan", "Dokter Penanggung Jawab", 1),
        ]
        for dt, pos, seq in auths:
            await db.signing_authorities.insert_one({"document_type": dt, "position": pos, "sequence": seq,
                                                     "status": "active", "created_at": now_iso()})

    # Demo documents
    if await db.documents.count_documents({}) == 0:
        from core.crypto_util import generate_keypair, sign_hash, canonical_hash
        sari = await db.users.find_one({"email": "sari@rumahhanania.id"})
        creator_id = str(sari["_id"]) if sari else None

        # ensure a signing keypair for the demo signer
        keyrec = await db.signature_keys.find_one({"user_id": creator_id, "active": True})
        if not keyrec:
            enc_priv, pub = generate_keypair()
            key_id = f"RH-KEY-{(creator_id or '000000')[-6:]}-DEMO"
            keyrec = {"user_id": creator_id, "user_name": "dr. Sari Handayani", "key_id": key_id,
                      "public_key_pem": pub, "private_key_enc": enc_priv, "algorithm": "RSA-2048",
                      "hash_algorithm": "SHA-256", "active": True, "created_at": now_iso()}
            await db.signature_keys.insert_one(keyrec)

        demo = [
            ("SK/0018/RH/VIII/2026", "Penetapan Jadwal Dokter", "Surat Keputusan", "MENUNGGU_TTD"),
            ("ST/0012/RH/VIII/2026", "Tugas Pelayanan Poli Umum", "Surat Tugas", "MENUNGGU_TTD"),
            ("SOP/0007/RH/VIII/2026", "SOP Pendaftaran Pasien", "Standar Operasional Prosedur", "DITANDATANGANI"),
            ("SK/0017/RH/VIII/2026", "Penetapan Penanggung Jawab", "Surat Keputusan", "FINAL"),
            ("SR/0045/RH/VIII/2026", "Permohonan Data ke Dinas", "Surat Rujukan", "FINAL"),
        ]
        now = datetime.now(timezone.utc)
        for i, (num, title, dtype, status) in enumerate(demo):
            signed = status in ("DITANDATANGANI", "FINAL")
            content = f"Isi dokumen {title} yang diterbitkan oleh Klinik Pratama Rumah Hanania."
            v = {"version": 1, "content_rendered": content, "fields": {},
                 "status": status, "signature_status": "signed" if signed else "none",
                 "change_description": "Dokumen dibuat", "created_by": creator_id,
                 "created_by_name": "dr. Sari Handayani", "created_at": (now - timedelta(days=i)).isoformat()}
            doc = {
                "document_number": num, "title": title, "type": dtype, "subject": title, "description": "",
                "date": (now - timedelta(days=i)).isoformat(), "status": status, "current_version": 1,
                "fields": {}, "creator_id": creator_id, "creator_name": "dr. Sari Handayani",
                "signers": [], "signatures": [], "attachments": [], "approvals": [], "versions": [v],
                "archived": False, "created_at": (now - timedelta(days=i)).isoformat(),
                "updated_at": (now - timedelta(days=i)).isoformat(), "created_by": creator_id,
            }
            res = await db.documents.insert_one(doc)
            if signed:
                payload = {"document_id": str(res.inserted_id), "number": num, "title": title,
                           "type": dtype, "version": 1, "content": content, "fields": {}}
                digest = canonical_hash(payload)
                sig = {"signer_id": creator_id, "signer_name": "dr. Sari Handayani", "position": "Kepala Klinik",
                       "document_version": 1, "algorithm": "RSA-2048", "hash_algorithm": "SHA-256",
                       "hash": digest, "signature": sign_hash(keyrec["private_key_enc"], digest),
                       "public_key_id": keyrec["key_id"], "timestamp": (now - timedelta(days=i)).isoformat(),
                       "valid": True}
                await db.documents.update_one({"_id": res.inserted_id}, {"$push": {"signatures": sig}})
