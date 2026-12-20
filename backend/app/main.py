from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import get_allowed_origins
from .routes.ai import router as ai_router
from .routes.memory import router as memory_router
from .routes.conversations import router as conversations_router
from .routes.auth import router as auth_router
from .routes.terminal import router as terminal_router
from .routes.books import router as books_router
from .auth.store import initialize_auth
from .providers.manager import provider_status

app = FastAPI(
    title="WEDNESDAY AI API",
    description="Private hybrid AI system backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)

MODULES = [
    {"id": "palmistry", "name": "Palmistry AI", "status": "beta"},
    {"id": "books", "name": "Voice Books", "status": "foundation"},
    {"id": "ai", "name": "AI Tools", "status": "foundation"},
    {"id": "vnc1", "name": "VNC Viewer 01", "status": "planned"},
    {"id": "vnc2", "name": "VNC Viewer 02", "status": "planned"},
]

app.include_router(auth_router)
app.include_router(terminal_router)
app.include_router(ai_router)
app.include_router(memory_router)
app.include_router(conversations_router)
app.include_router(books_router)

@app.on_event("startup")
async def startup_auth():
    initialize_auth()


@app.get("/")
async def root():
    return {
        "system": "WEDNESDAY AI",
        "message": "Private AI backend",
        "version": "1.0.0",
    }


@app.get("/api/health")
async def health():
    providers = provider_status()
    configured = (
        providers["local"]["configured"]
        or providers["cloud"]["configured"]
    )

    return {
        "status": "online",
        "backend": "FastAPI",
        "ai_architecture": "hybrid",
        "ai_status": "configured" if configured else "not_configured",
        "providers": providers,
    }


@app.get("/api/modules")
async def modules():
    return {"modules": MODULES}
