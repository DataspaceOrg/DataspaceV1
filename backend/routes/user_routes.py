from fastapi import APIRouter, HTTPException
import logging
from datetime import datetime, timezone
from services.user_service import create_user, login
from models.user_models import UserCreate, PublicUser, LoginResponse, LoginChallenge

from services.security_context_service import (
    create_security_context,
    get_current_user_id,
    TOKEN_LIFETIME,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/register", status_code=201)
def register_user(body: UserCreate) -> LoginResponse:

    try:
        new_user = create_user(body)
        if not new_user:
            raise HTTPException(
                status_code=500, detail="Could not create the account.")

        token, expires_at = create_security_context(new_user.id, TOKEN_LIFETIME)

        return LoginResponse(
            message="Account created successfully",
            user=new_user,
            access_time=datetime.now(timezone.utc),
            access_token=token,
            expires_at=expires_at
        )

    except Exception as e:
        raise HTTPException(
            status_code=400, detail=f"Could not create user: {e}")


@router.post("/login", status_code=201)
def login_user(body: LoginChallenge) -> LoginResponse:
    user = login(body)

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )

    token, expires_at = create_security_context(user.id, TOKEN_LIFETIME)

    return LoginResponse(
        message="Logged in successfully",
        user=user,
        access_time=datetime.now(timezone.utc),
        access_token=token,
        expires_at=expires_at
    )
