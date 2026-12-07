from sqlalchemy.orm import Session

from app.core.auth import UserIdentity
from app.models.profile import Profile, UserPreference


def ensure_profile(session: Session, identity: UserIdentity) -> Profile:
    profile = session.get(Profile, identity.id)
    if profile is None:
        profile = Profile(
            id=identity.id,
            email=identity.email,
            display_name=identity.display_name or "Developer",
            avatar_url=identity.avatar_url,
        )
        profile.preferences = UserPreference(theme="system")
        session.add(profile)
        session.flush()
    else:
        profile.email = identity.email or profile.email
        if identity.display_name and profile.display_name == "Developer":
            profile.display_name = identity.display_name
        if identity.avatar_url and not profile.avatar_url:
            profile.avatar_url = identity.avatar_url
    return profile


def get_or_create_preference(session: Session, user_id) -> UserPreference:
    preference = session.get(UserPreference, user_id)
    if preference is None:
        preference = UserPreference(user_id=user_id, theme="system")
        session.add(preference)
        session.flush()
    return preference
