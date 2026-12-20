import platform
import sys
from json import dumps

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..auth.dependencies import require_authenticated_user
from ..memory.store import initialize as initialize_memory
from ..memory.store import list_memories
from ..providers.manager import provider_status

router = APIRouter(
    prefix="/api/terminal",
    tags=["terminal"],
    dependencies=[Depends(require_authenticated_user)],
)


class TerminalRequest(BaseModel):
    command: str = Field(min_length=1, max_length=32)


HELP_TEXT = """WEDNESDAY AI CONTROL TERMINAL

Available commands:
  help      Show this command list
  status    Show backend and AI provider status
  info      Show backend runtime information
  memory    Show the number of saved memories

Only these commands are supported.
This terminal does not execute operating-system shell commands."""


@router.post("/execute")
async def execute_terminal_command(
    payload: TerminalRequest,
    user: dict = Depends(require_authenticated_user),
):
    command = payload.command.strip().lower()
    if command == "help":
        output = HELP_TEXT
    elif command == "status":
        output = dumps({
            "backend": "online",
            "service": "WEDNESDAY AI API",
            "providers": provider_status(),
            "linux_runtime": "not_connected",
        }, indent=2, sort_keys=True)
    elif command == "info":
        output = dumps({
            "system": "WEDNESDAY AI",
            "backend": "FastAPI",
            "python": sys.version.split()[0],
            "platform": platform.system(),
            "architecture": platform.machine(),
            "linux_runtime": "not_connected",
        }, indent=2, sort_keys=True)
    elif command == "memory":
        initialize_memory()
        output = (
            f"Saved memories: {len(list_memories(user['id']))}\n"
            "Memory contents are not displayed in the terminal."
        )
    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported command. Type help to see available commands.",
        )
    return {"ok": True, "command": command, "output": output}
