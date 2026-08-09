"""RSA + SHA-256 digital signature prototype with encrypted private-key storage."""
import base64
import hashlib
import json

from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.fernet import Fernet

from core.config import ENCRYPTION_KEY

_fernet = Fernet(ENCRYPTION_KEY.encode() if isinstance(ENCRYPTION_KEY, str) else ENCRYPTION_KEY)


def generate_keypair():
    """Return (private_pem_encrypted_b64, public_pem_str)."""
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    priv_pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    pub_pem = key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    enc = _fernet.encrypt(priv_pem)
    return base64.b64encode(enc).decode(), pub_pem.decode()


def _load_private(enc_b64: str):
    enc = base64.b64decode(enc_b64)
    priv_pem = _fernet.decrypt(enc)
    return serialization.load_pem_private_key(priv_pem, password=None)


def _load_public(pub_pem: str):
    return serialization.load_pem_public_key(pub_pem.encode())


def canonical_hash(payload: dict) -> str:
    data = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    return hashlib.sha256(data).hexdigest()


def sign_hash(enc_priv_b64: str, digest_hex: str) -> str:
    key = _load_private(enc_priv_b64)
    signature = key.sign(
        bytes.fromhex(digest_hex),
        padding.PKCS1v15(),
        hashes.SHA256(),
    )
    return base64.b64encode(signature).decode()


def verify_signature(pub_pem: str, digest_hex: str, signature_b64: str) -> bool:
    try:
        key = _load_public(pub_pem)
        key.verify(
            base64.b64decode(signature_b64),
            bytes.fromhex(digest_hex),
            padding.PKCS1v15(),
            hashes.SHA256(),
        )
        return True
    except Exception:
        return False
