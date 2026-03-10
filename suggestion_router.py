import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database.db import get_db
from app.models.user import User
from app.models.code_snippet import CodeSnippet
from app.models.suggestion import AISuggestion
from app.schemas.snippet_schema import SuggestionRequest, SuggestionResponse, SuggestionAccept
from app.services.ai_service import generate_suggestion
from app.utils.security import get_current_user

router = APIRouter(prefix="/snippets", tags=["AI Suggestions"])

VALID_TYPES = {"refactor", "bugfix", "optimize", "docstring", "explain"}
VALID_PROVIDERS = {"anthropic", "openai"}


@router.post("/{snippet_id}/suggestions", response_model=SuggestionResponse, status_code=201)
async def create_suggestion(
    snippet_id: uuid.UUID,
    payload: SuggestionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.suggestion_type not in VALID_TYPES:
        raise HTTPException(
            status_code=422,
            detail=f"suggestion_type must be one of: {', '.join(VALID_TYPES)}",
        )
    if payload.ai_provider not in VALID_PROVIDERS:
        raise HTTPException(
            status_code=422,
            detail=f"ai_provider must be one of: {', '.join(VALID_PROVIDERS)}",
        )

    # Verify snippet ownership
    result = await db.execute(
        select(CodeSnippet).where(
            CodeSnippet.id == snippet_id, CodeSnippet.user_id == current_user.id
        )
    )
    snippet = result.scalar_one_or_none()
    if not snippet:
        raise HTTPException(status_code=404, detail="Snippet not found")

    # Call AI
    try:
        ai_result = await generate_suggestion(
            code=snippet.content,
            task_type=payload.suggestion_type,
            provider=payload.ai_provider,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI service error: {str(e)}")

    suggestion = AISuggestion(
        snippet_id=snippet.id,
        suggestion_type=payload.suggestion_type,
        suggestion_content=ai_result["code"],
        explanation=ai_result.get("explanation"),
        ai_model=ai_result["model"],
        ai_provider=ai_result["provider"],
    )
    db.add(suggestion)
    await db.commit()
    await db.refresh(suggestion)
    return suggestion


@router.get("/{snippet_id}/suggestions", response_model=list[SuggestionResponse])
async def list_suggestions(
    snippet_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Verify ownership
    result = await db.execute(
        select(CodeSnippet).where(
            CodeSnippet.id == snippet_id, CodeSnippet.user_id == current_user.id
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Snippet not found")

    result = await db.execute(
        select(AISuggestion)
        .where(AISuggestion.snippet_id == snippet_id)
        .order_by(AISuggestion.created_at.desc())
    )
    return result.scalars().all()


@router.patch("/{snippet_id}/suggestions/{suggestion_id}", response_model=SuggestionResponse)
async def accept_suggestion(
    snippet_id: uuid.UUID,
    suggestion_id: uuid.UUID,
    payload: SuggestionAccept,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Verify ownership via snippet
    result = await db.execute(
        select(CodeSnippet).where(
            CodeSnippet.id == snippet_id, CodeSnippet.user_id == current_user.id
        )
    )
    snippet = result.scalar_one_or_none()
    if not snippet:
        raise HTTPException(status_code=404, detail="Snippet not found")

    result = await db.execute(
        select(AISuggestion).where(
            AISuggestion.id == suggestion_id,
            AISuggestion.snippet_id == snippet_id,
        )
    )
    suggestion = result.scalar_one_or_none()
    if not suggestion:
        raise HTTPException(status_code=404, detail="Suggestion not found")

    suggestion.accepted = payload.accepted

    # If accepted, update snippet content
    if payload.accepted:
        snippet.content = suggestion.suggestion_content

    await db.commit()
    await db.refresh(suggestion)
    return suggestion
