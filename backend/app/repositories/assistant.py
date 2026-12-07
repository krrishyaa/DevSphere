from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.assistant import AssistantConversation, AssistantMessage


def add_conversation(session: Session, conversation: AssistantConversation) -> None:
    session.add(conversation)
    session.flush()


def add_message(session: Session, message: AssistantMessage) -> None:
    session.add(message)
    session.flush()


def get_owned_conversation(session: Session, user_id: UUID, conversation_id: UUID) -> AssistantConversation | None:
    return session.scalar(select(AssistantConversation).where(
        AssistantConversation.id == conversation_id,
        AssistantConversation.user_id == user_id,
    ))


def list_owned_conversations(session: Session, user_id: UUID, limit: int = 50) -> list[AssistantConversation]:
    return list(session.scalars(
        select(AssistantConversation).where(AssistantConversation.user_id == user_id)
        .order_by(AssistantConversation.updated_at.desc(), AssistantConversation.id)
        .limit(limit)
    ))


def list_conversation_messages(session: Session, user_id: UUID, conversation_id: UUID, limit: int = 30) -> list[AssistantMessage]:
    rows = list(session.scalars(
        select(AssistantMessage).where(
            AssistantMessage.user_id == user_id,
            AssistantMessage.conversation_id == conversation_id,
        ).order_by(AssistantMessage.created_at.desc(), AssistantMessage.id.desc()).limit(limit)
    ))
    return list(reversed(rows))
