from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.search import SearchResponse
from app.services.search import search_workspace

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResponse)
def search(
    q: str = Query(min_length=2, max_length=200),
    user: UserIdentity = Depends(get_current_user),
    session: Session = Depends(get_db),
):
    return search_workspace(session, user, q)
