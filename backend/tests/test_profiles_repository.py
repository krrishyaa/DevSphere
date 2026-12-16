from contextlib import nullcontext
from unittest.mock import Mock
from uuid import uuid4

from sqlalchemy.exc import IntegrityError

from app.core.auth import UserIdentity
from app.models.profile import Profile, UserPreference
from app.repositories.profiles import ensure_profile, get_or_create_preference


def test_ensure_profile_recovers_when_another_request_creates_it_first():
    identity = UserIdentity(id=uuid4(), email="dev@example.test", display_name="Dev")
    existing = Profile(id=identity.id, email=None, display_name="Developer")
    session = Mock()
    session.get.side_effect = [None, existing]
    session.begin_nested.return_value = nullcontext()
    session.flush.side_effect = IntegrityError("insert profile", {}, RuntimeError("duplicate key"))

    profile = ensure_profile(session, identity)

    assert profile is existing
    assert profile.email == identity.email
    assert profile.display_name == identity.display_name
    assert session.get.call_count == 2


def test_get_or_create_preference_recovers_from_a_concurrent_insert():
    user_id = uuid4()
    existing = UserPreference(user_id=user_id, theme="system")
    session = Mock()
    session.get.side_effect = [None, existing]
    session.begin_nested.return_value = nullcontext()
    session.flush.side_effect = IntegrityError("insert preference", {}, RuntimeError("duplicate key"))

    preference = get_or_create_preference(session, user_id)

    assert preference is existing
    assert session.get.call_count == 2
