from fastapi import HTTPException, Request
from .cookies import COOKIE_NAME, unsign_session_cookie
from .service import validate_session

def require_authenticated_user(request: Request):
    token = unsign_session_cookie(request.cookies.get(COOKIE_NAME))
    user = validate_session(token)
    if user is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user
