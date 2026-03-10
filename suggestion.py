import uuid
from datetime import datetime
from sqlalchemy import String, Text, DateTime, ForeignKey, func, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.database.db import Base


class AISuggestion(Base):
    __tablename__ = "ai_suggestions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    snippet_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("code_snippets.id", ondelete="CASCADE"),
        nullable=False, index=True
    )
    suggestion_type: Mapped[str] = mapped_column(
        String(50), nullable=False  # refactor, bugfix, optimize, docstring, explain
    )
    suggestion_content: Mapped[str] = mapped_column(Text, nullable=False)
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    ai_model: Mapped[str] = mapped_column(String(100), nullable=False)
    ai_provider: Mapped[str] = mapped_column(String(50), nullable=False)  # anthropic, openai
    accepted: Mapped[bool | None] = mapped_column(Boolean, nullable=True)  # None=pending
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # Relationships
    snippet: Mapped["CodeSnippet"] = relationship("CodeSnippet", back_populates="suggestions")  # noqa: F821

    def __repr__(self):
        return f"<AISuggestion {self.suggestion_type} for snippet {self.snippet_id}>"
