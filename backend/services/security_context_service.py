import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from connection import connect_azure_sql

# How long a token stays valid after login/register.
TOKEN_LIFETIME = timedelta(minutes=30)

bearer_scheme = HTTPBearer(auto_error=False)


def create_security_context(
    user_id: UUID,
    expires_in: timedelta,
) -> tuple[str, datetime]:
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    expires_at = datetime.now(timezone.utc) + expires_in

    conn = connect_azure_sql()
    query = """
    INSERT INTO dbo.SecurityContext (user_id, token_hash, expires_at)
    VALUES (%(user_id)s, %(token_hash)s, %(expires_at)s)
    """
    parameters = {
        "user_id": user_id,
        "token_hash": token_hash,
        "expires_at": expires_at.replace(tzinfo=None),
    }

    try:
        cursor = conn.cursor()
        cursor.execute(query, parameters)
        conn.commit()
        return token, expires_at
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_security_context(token: str) -> UUID | None:
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    conn = connect_azure_sql()
    query = """
    SELECT user_id
    FROM dbo.SecurityContext
    WHERE token_hash = %(token_hash)s
      AND expires_at > SYSUTCDATETIME()
      AND revoked_at IS NULL
    """

    try:
        cursor = conn.cursor()
        cursor.execute(query, {"token_hash": token_hash})
        row = cursor.fetchone()
        return row.user_id if row is not None else None
    finally:
        conn.close()


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    x_user_id: UUID | None = Header(None, alias="x-user-id"),
) -> UUID:
    """Use on any endpoint that needs a logged-in user.

    1. Reads "Authorization: Bearer <token>" and looks it up in SecurityContext
       (not expired, not revoked).
    2. If the client also sent "x-user-id", it must match the user_id stored
       for that token ("both are valid with each other").
    Returns the user_id from the database, or answers 401.
    """
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="User is not validated. Please log in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized

    user_id = get_security_context(credentials.credentials)
    if user_id is None:
        raise unauthorized

    if x_user_id is not None and x_user_id != user_id:
        raise unauthorized

    return user_id

# def revoke_security_context(token: str) -> bool:
#     token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
#     conn = connect_azure_sql()
#     query = """
#     UPDATE dbo.SecurityContext
#     SET revoked_at = SYSUTCDATETIME()
#     OUTPUT INSERTED.id
#     WHERE token_hash = %(token_hash)s
#       AND revoked_at IS NULL
#     """

#     try:
#         cursor = conn.cursor()
#         cursor.execute(query, {"token_hash": token_hash})
#         row = cursor.fetchone()
#         conn.commit()
#         return row is not None
#     except Exception:
#         conn.rollback()
#         raise
#     finally:
#         conn.close()
