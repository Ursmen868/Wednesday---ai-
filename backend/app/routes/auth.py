import hmac
import os
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from ..config import env_bool, get_allowed_origins
from ..auth.cookies import COOKIE_NAME, COOKIE_MAX_AGE, sign_session_token, unsign_session_cookie
from ..auth.limiter import is_locked, record_failure, reset_attempts
from ..auth.dependencies import require_authenticated_user
from ..auth.service import (authenticate_user, create_authenticated_session, register_user, revoke_session, validate_session, update_account_credentials)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

class LoginRequest(BaseModel):
    login: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=32)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=12, max_length=128)
    invite_code: str = Field(min_length=1, max_length=256)


class AccountUpdateRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    username: str | None = Field(default=None, min_length=3, max_length=32)
    new_password: str | None = Field(default=None, min_length=12, max_length=128)

def require_allowed_browser(request):
    origin = request.headers.get("origin","").rstrip("/")
    client = request.client
    if not origin or origin not in get_allowed_origins():
        raise HTTPException(status_code=403,detail="Website origin not allowed")
    return client.host if client else origin

def _set_cookie(response, token):
    response.set_cookie(
        key=COOKIE_NAME,
        value=sign_session_token(token),
        max_age=COOKIE_MAX_AGE,
        httponly=True,
        secure=env_bool("COOKIE_SECURE",os.getenv("APP_ENV","development").lower()=="production"),
        samesite="strict",
        path="/",
    )

def _valid_invite(supplied):
    expected = os.getenv("HELLBOT_REGISTRATION_SECRET","").strip()
    return bool(expected) and hmac.compare_digest(expected,supplied)

@router.get("/status")
async def auth_status(request: Request):
    token = unsign_session_cookie(request.cookies.get(COOKIE_NAME))
    user = validate_session(token)
    return {
        "setup_required": False,
        "registration_enabled": bool(os.getenv("HELLBOT_REGISTRATION_SECRET","").strip()),
        "authenticated": user is not None,
        "user": user,
    }

@router.post("/register")
async def register(request: Request, body: RegisterRequest, response: Response):
    client_key = require_allowed_browser(request)
    if is_locked("register:"+client_key):
        raise HTTPException(status_code=429,detail="Too many attempts. Try again later.")
    if not _valid_invite(body.invite_code):
        record_failure("register:"+client_key)
        raise HTTPException(status_code=403,detail="Invalid registration code")
    try:
        user = register_user(body.username,body.email,body.password)
    except ValueError as exc:
        raise HTTPException(status_code=400,detail=str(exc))
    reset_attempts("register:"+client_key)
    token,_ = create_authenticated_session(user["id"])
    _set_cookie(response,token)
    return {"success":True,"authenticated":True,"user":{
        "id":user["id"],"username":user["username"],
        "email":user["email"],"is_active":bool(user["is_active"])
    }}

@router.post("/login")
async def login(request: Request, body: LoginRequest, response: Response):
    client_key = require_allowed_browser(request)
    identifier = body.login.strip().lower()[:254]
    key = "login:"+client_key+":"+identifier
    if is_locked(key) or is_locked("login-ip:"+client_key):
        raise HTTPException(status_code=429,detail="Too many failed attempts. Try again later.")
    user = authenticate_user(body.login,body.password)
    if user is None:
        record_failure(key)
        record_failure("login-ip:"+client_key)
        raise HTTPException(status_code=401,detail="Invalid username/email or password")
    reset_attempts(key)
    reset_attempts("login-ip:"+client_key)
    token,_ = create_authenticated_session(user["id"])
    _set_cookie(response,token)
    return {"success":True,"authenticated":True,"user":user}

@router.post("/logout")
async def logout(request: Request, response: Response):
    require_allowed_browser(request)
    token = unsign_session_cookie(request.cookies.get(COOKIE_NAME))
    if token:
        revoke_session(token)
    response.delete_cookie(
        key=COOKIE_NAME,path="/",httponly=True,
        secure=env_bool("COOKIE_SECURE",os.getenv("APP_ENV","development").lower()=="production"),
        samesite="strict",
    )
    return {"success":True,"authenticated":False}

@router.get("/verify")
async def verify_gateway_session(request: Request):
    token = unsign_session_cookie(request.cookies.get(COOKIE_NAME))
    if token is None or not validate_session(token):
        raise HTTPException(status_code=401,detail="Authentication required")
    return Response(status_code=204)


@router.post("/account")
async def update_account(
    request: Request,
    body: AccountUpdateRequest,
    response: Response,
    user=Depends(require_authenticated_user),
):
    client_key = require_allowed_browser(request)
    limiter_key = f"account:{client_key}:{user['id']}"

    if is_locked(limiter_key):
        raise HTTPException(
            status_code=429,
            detail="Too many account update attempts. Try again later.",
        )

    try:
        updated = update_account_credentials(
            user["id"],
            body.current_password,
            username=body.username,
            new_password=body.new_password,
        )
    except ValueError as exc:
        message = str(exc)

        if message == "Current password is incorrect":
            record_failure(limiter_key)
            raise HTTPException(status_code=401, detail=message)

        raise HTTPException(status_code=400, detail=message)

    reset_attempts(limiter_key)

    token, _ = create_authenticated_session(updated["id"])
    _set_cookie(response, token)

    return {
        "success": True,
        "authenticated": True,
        "user": updated,
    }
