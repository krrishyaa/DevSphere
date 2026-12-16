from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.models.profile import Profile, UserPreference


def ensure_profile(session: Session, identity: UserIdentity) -> Profile:
    profile = session.get(Profile, identity.id)
    if profile is None:
        candidate = Profile(
            id=identity.id,
            email=identity.email,
            display_name=identity.display_name or "Developer",
            avatar_url=identity.avatar_url,
        )
        candidate.preferences = UserPreference(theme="system")
        try:
            # Several first-load API requests can create a new user's profile
            # at once. Keep the insert inside a savepoint so a unique-key race
            # does not poison the request's outer transaction.
            with session.begin_nested():
                session.add(candidate)
                session.flush()
            profile = candidate
        except IntegrityError:
            profile = session.get(Profile, identity.id)
            if profile is None:
                raise

    profile.email = identity.email or profile.email
    if identity.display_name and profile.display_name == "Developer":
        profile.display_name = identity.display_name
    if identity.avatar_url and not profile.avatar_url:
        profile.avatar_url = identity.avatar_url
    return profile


def get_or_create_preference(session: Session, user_id) -> UserPreference:
    preference = session.get(UserPreference, user_id)
    if preference is None:
        candidate = UserPreference(user_id=user_id, theme="system")
        try:
            with session.begin_nested():
                session.add(candidate)
                session.flush()
            preference = candidate
        except IntegrityError:
            preference = session.get(UserPreference, user_id)
            if preference is None:
                raise
    return preference
