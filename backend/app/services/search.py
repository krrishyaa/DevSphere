from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.repositories.search import search_user_records
from app.schemas.search import SearchGroup, SearchResponse


def search_workspace(session: Session, user: UserIdentity, query: str) -> SearchResponse:
    normalized = query.strip()
    if len(normalized) < 2:
        raise HTTPException(status_code=422, detail="Search needs at least two characters.")
    records = search_user_records(session, user.id, normalized)
    groups = [SearchGroup(category=category, items=items) for category, items in records.items() if items]
    return SearchResponse(query=normalized, total=sum(len(group.items) for group in groups), groups=groups)
