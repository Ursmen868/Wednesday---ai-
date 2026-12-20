from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..auth.dependencies import require_authenticated_user
from ..memory.store import initialize, save_memory, list_memories, delete_memory

router = APIRouter(
    dependencies=[Depends(require_authenticated_user)],
    prefix="/api/memory",
    tags=["Memory"],
)


class MemoryRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


@router.post("")
async def create_memory(request: MemoryRequest,
                        user: dict = Depends(require_authenticated_user)):
    try:
        initialize()
        result = save_memory(user["id"], request.content)
        return {
            "status": "saved" if result["created"] else "already_exists",
            "memory": result,
        }
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("")
async def get_memories(user: dict = Depends(require_authenticated_user)):
    initialize()
    return {"memories": list_memories(user["id"])}


@router.delete("/{memory_id}")
async def remove_memory(memory_id: int,
                         user: dict = Depends(require_authenticated_user)):
    initialize()
    if memory_id < 1:
        raise HTTPException(status_code=422, detail="Invalid memory ID")
    if not delete_memory(user["id"], memory_id):
        raise HTTPException(status_code=404, detail="Memory not found")
    return {"status": "deleted", "id": memory_id}
