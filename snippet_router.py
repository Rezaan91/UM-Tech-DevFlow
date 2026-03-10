import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.database.db import get_db
from app.models.user import User
from app.models.code_snippet import CodeSnippet
from app.models.suggestion import AISuggestion
from app.schemas.snippet_schema import SnippetCreate, SnippetUpdate, SnippetResponse
from app.utils.security import get_current_user

router = APIRouter(prefix="/snippets", tags=["Code Snippets"])


async def _get_snippet_or_404(
    snippet_id: uuid.UUID,
    user: User,
    db: AsyncSession,
) -> CodeSnippet:
    result = await db.execute(
        select(CodeSnippet).where(
            CodeSnippet.id == snippet_id,
            CodeSnippet.user_id == user.id,
        )
    )
    snippet = result.scalar_one_or_none()
    if not snippet:
        raise HTTPException(status_code=404, detail="Snippet not found")
    return snippet


@router.post("", response_model=SnippetResponse, status_code=201)
async def create_snippet(
    payload: SnippetCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    snippet = CodeSnippet(**payload.model_dump(), user_id=current_user.id)
    db.add(snippet)
    await db.commit()
    await db.refresh(snippet)

    # Count suggestions (0 for new)
    response = SnippetResponse.model_validate(snippet)
    response.suggestion_count = 0
    return response


@router.get("", response_model=list[SnippetResponse])
async def list_snippets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Subquery for suggestion count
    count_sq = (
        select(AISuggestion.snippet_id, func.count(AISuggestion.id).label("cnt"))
        .group_by(AISuggestion.snippet_id)
        .subquery()
    )

    result = await db.execute(
        select(CodeSnippet)
        .where(CodeSnippet.user_id == current_user.id)
        .order_by(CodeSnippet.created_at.desc())
    )
    snippets = result.scalars().all()

    # Attach suggestion counts
    count_result = await db.execute(
        select(count_sq).where(
            count_sq.c.snippet_id.in_([s.id for s in snippets])
        )
    )
    counts = {row.snippet_id: row.cnt for row in count_result}

    responses = []
    for s in snippets:
        r = SnippetResponse.model_validate(s)
        r.suggestion_count = counts.get(s.id, 0)
        responses.append(r)
    return responses


@router.get("/{snippet_id}", response_model=SnippetResponse)
async def get_snippet(
    snippet_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    snippet = await _get_snippet_or_404(snippet_id, current_user, db)
    count_result = await db.execute(
        select(func.count(AISuggestion.id)).where(AISuggestion.snippet_id == snippet.id)
    )
    count = count_result.scalar_one()
    r = SnippetResponse.model_validate(snippet)
    r.suggestion_count = count
    return r


@router.put("/{snippet_id}", response_model=SnippetResponse)
async def update_snippet(
    snippet_id: uuid.UUID,
    payload: SnippetUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    snippet = await _get_snippet_or_404(snippet_id, current_user, db)
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(snippet, field, value)
    await db.commit()
    await db.refresh(snippet)
    return SnippetResponse.model_validate(snippet)


@router.delete("/{snippet_id}", status_code=204)
async def delete_snippet(
    snippet_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    snippet = await _get_snippet_or_404(snippet_id, current_user, db)
    await db.delete(snippet)
    await db.commit()
