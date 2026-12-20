from fastapi import APIRouter, Depends, HTTPException

from ..auth.dependencies import require_authenticated_user
from ..conversations.store import (
    initialize, create_conversation, list_conversations,
    get_conversation, delete_conversation,
)

router = APIRouter(
    dependencies=[Depends(require_authenticated_user)],
    prefix="/api/conversations",
    tags=["Conversations"],
)


@router.get("")
async def get_conversations(user: dict = Depends(require_authenticated_user)):
    initialize()
    return {"conversations": list_conversations(user["id"])}


@router.post("")
async def new_conversation(user: dict = Depends(require_authenticated_user)):
    initialize()
    return {"conversation": create_conversation(user["id"])}


@router.get("/{conversation_id}")
async def read_conversation(
    conversation_id: int,
    user: dict = Depends(require_authenticated_user),
):
    if conversation_id < 1:
        raise HTTPException(status_code=422, detail="Invalid conversation ID")
    conversation = get_conversation(user["id"], conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"conversation": conversation}


@router.delete("/{conversation_id}")
async def remove_conversation(
    conversation_id: int,
    user: dict = Depends(require_authenticated_user),
):
    if conversation_id < 1:
        raise HTTPException(status_code=422, detail="Invalid conversation ID")
    if not delete_conversation(user["id"], conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"status": "deleted", "id": conversation_id}
