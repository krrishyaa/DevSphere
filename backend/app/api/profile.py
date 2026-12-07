from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity, get_current_user
from app.db.session import get_db
from app.schemas.profile import PreferenceRead, PreferenceUpdate, ProfileRead, ProfileUpdate
from app.services.profiles import (
    read_preferences as load_preferences,
)
from app.services.profiles import (
    read_profile as load_profile,
)
from app.services.profiles import (
    update_preferences as save_preferences,
)
from app.services.profiles import (
    update_profile as save_profile,
)

router = APIRouter(prefix="/me", tags=["account"])


@router.get("", response_model=ProfileRead)
def read_profile(user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return load_profile(session, user)


@router.patch("", response_model=ProfileRead)
def update_profile(payload: ProfileUpdate, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return save_profile(session, user, payload)


@router.get("/preferences", response_model=PreferenceRead)
def read_preferences(user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return load_preferences(session, user)


@router.put("/preferences", response_model=PreferenceRead)
def update_preferences(payload: PreferenceUpdate, user: UserIdentity = Depends(get_current_user), session: Session = Depends(get_db)):
    return save_preferences(session, user, payload)
