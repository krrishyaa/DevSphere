from cryptography.fernet import Fernet, InvalidToken

from app.core.config import Settings


class CredentialDecryptionError(RuntimeError):
    pass


def encrypt_credential(settings: Settings, value: str) -> str:
    key = settings.github_token_encryption_key
    if not key:
        raise CredentialDecryptionError("GitHub token encryption is not configured.")
    return Fernet(key.get_secret_value().encode()).encrypt(value.encode()).decode()


def decrypt_credential(settings: Settings, value: str | None) -> str:
    key = settings.github_token_encryption_key
    if not key or not value:
        raise CredentialDecryptionError("GitHub credentials are unavailable. Reconnect GitHub.")
    try:
        return Fernet(key.get_secret_value().encode()).decrypt(value.encode()).decode()
    except (InvalidToken, ValueError) as exc:
        raise CredentialDecryptionError("Stored GitHub credentials cannot be decrypted. Reconnect GitHub.") from exc
