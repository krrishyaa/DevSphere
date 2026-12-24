from dataclasses import dataclass
from functools import lru_cache
from time import time
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient, PyJWTError

from app.core.config import Settings, get_settings

bearer_scheme = HTTPBearer(auto_error=False)
# Supabase's signed token iat was measured ~222 seconds ahead of this backend.
# Keep exp/nbf strict; tolerate only a bounded forward skew in iat below.
MAX_JWT_IAT_FUTURE_SKEW_SECONDS = 300


@dataclass(frozen=True)
class UserIdentity:
    id: UUID
    email: str | None = None
    display_name: str | None = None
    avatar_url: str | None = None


@lru_cache(maxsize=8)
def _jwks_client(url: str) -> PyJWKClient:
    return PyJWKClient(url, cache_keys=True, lifespan=300)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> UserIdentity:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to continue.")
    if not settings.supabase_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured. Set SUPABASE_URL in backend/.env and configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.",
        )

    issuer = settings.supabase_url.rstrip("/") + "/auth/v1"
    jwks_url = issuer + "/.well-known/jwks.json"
    token = credentials.credentials
    try:
        key = _jwks_client(jwks_url).get_signing_key_from_jwt(token).key
        claims = jwt.decode(
            token,
            key,
            algorithms=["RS256", "ES256"],
            audience="authenticated",
            issuer=issuer,
            options={"require": ["exp", "iat", "sub", "iss", "aud"], "verify_iat": False},
        )
        issued_at = claims["iat"]
        if not isinstance(issued_at, (int, float)) or isinstance(issued_at, bool):
            raise TypeError("JWT issued-at claim is invalid")
        if issued_at > time() + MAX_JWT_IAT_FUTURE_SKEW_SECONDS:
            raise ValueError("JWT was issued too far in the future")
        user_id = UUID(claims["sub"])
    except (PyJWTError, ValueError, TypeError, KeyError) as exc:
        raise HTTPException(status_code=401, detail="The access token is invalid or expired.") from exc

    metadata = claims.get("user_metadata") or {}
    return UserIdentity(
        id=user_id,
        email=claims.get("email"),
        display_name=metadata.get("full_name") or metadata.get("name"),
        avatar_url=metadata.get("avatar_url"),
    )
