from collections.abc import Generator
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.integrations.ai import AIProvider, create_ai_provider
from app.schemas.assistant import (
    AssistantChatRequest,
    AssistantChatResponse,
    ConversationDetail,
    ConversationSummary,
    ProjectInsightRequest,
    ProjectInsightResponse,
    TaskSuggestionsRequest,
    TaskSuggestionsResponse,
)
from app.services.assistant import (
    chat,
    generate_project_insight,
    get_conversation,
    list_conversations,
    suggest_tasks,
)

router = APIRouter(prefix="/assistant", tags=["assistant"])


def get_ai_provider(settings: Settings = Depends(get_settings)) -> Generator[AIProvider, None, None]:
    provider = create_ai_provider(settings)
    try:
        yield provider
    finally:
        provider.close()


@router.get("/conversations", response_model=list[ConversationSummary])
def read_conversations(user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return list_conversations(session, user)


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def read_conversation(conversation_id: UUID, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return get_conversation(session, user, conversation_id)


@router.post("/chat", response_model=AssistantChatResponse)
def send_message(
    payload: AssistantChatRequest,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    provider: AIProvider = Depends(get_ai_provider),
):
    return chat(session, user, settings, provider, payload)


@router.post("/task-suggestions", response_model=TaskSuggestionsResponse)
def get_task_suggestions(
    payload: TaskSuggestionsRequest,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    provider: AIProvider = Depends(get_ai_provider),
):
    return suggest_tasks(session, user, settings, provider, payload)


@router.post("/project-insights", response_model=ProjectInsightResponse)
def read_project_insights(
    payload: ProjectInsightRequest,
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    provider: AIProvider = Depends(get_ai_provider),
):
    return generate_project_insight(session, user, settings, provider, payload.project_id)
