from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.repositories.profiles import ensure_profile, get_or_create_preference
from app.schemas.profile import PreferenceUpdate, ProfileUpdate
from app.services.activity import record_activity


def read_profile(session: Session, user: UserIdentity):
    profile = ensure_profile(session, user)
    session.commit()
    session.refresh(profile)
    return profile


def update_profile(session: Session, user: UserIdentity, payload: ProfileUpdate):
    profile = ensure_profile(session, user)
    profile.display_name = payload.display_name
    profile.avatar_url = str(payload.avatar_url) if payload.avatar_url else None
    record_activity(session, user_id=user.id, event_type="profile_updated", metadata={"display_name": profile.display_name})
    session.commit()
    session.refresh(profile)
    return profile


def read_preferences(session: Session, user: UserIdentity):
    ensure_profile(session, user)
    preference = get_or_create_preference(session, user.id)
    session.commit()
    session.refresh(preference)
    return preference


def update_preferences(session: Session, user: UserIdentity, payload: PreferenceUpdate):
    ensure_profile(session, user)
    preference = get_or_create_preference(session, user.id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(preference, key, value)
    session.commit()
    session.refresh(preference)
    return preference
