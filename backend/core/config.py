import os
from dotenv import load_dotenv

load_dotenv()

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
ENCRYPTION_KEY = os.environ["ENCRYPTION_KEY"]
ACCESS_TOKEN_MINUTES = int(os.environ.get("ACCESS_TOKEN_MINUTES", "720"))
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@rumahhanania.id")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Admin#2026")
ADMIN_PIN = os.environ.get("ADMIN_PIN", "123456")
STORAGE_ROOT = os.environ.get("STORAGE_ROOT", "/app/backend/storage")
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "*")

# Clinic identity (source of truth from proposal)
CLINIC = {
    "name": "Klinik Pratama Rumah Hanania",
    "address": "Jln. Desa Sukadamai No. RT 01/RW 06, Sukadamai, Tanah Sareal, Kota Bogor, Jawa Barat 16165",
    "phone": "0857-1417-8178",
    "email": "info@rumahhanania.id",
}

os.makedirs(STORAGE_ROOT, exist_ok=True)
os.makedirs(os.path.join(STORAGE_ROOT, "documents"), exist_ok=True)
os.makedirs(os.path.join(STORAGE_ROOT, "attachments"), exist_ok=True)
