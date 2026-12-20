import pytest
from pydantic import ValidationError

from app.auth import service
from app.routes.auth import LoginRequest, RegisterRequest


@pytest.mark.parametrize(
    "user",
    [
        None,
        {
            "id": 9,
            "username": "disabled_user",
            "email": "disabled@example.test",
            "password_hash": "unused",
            "is_active": 0,
        },
    ],
)
def test_unknown_or_disabled_account_uses_dummy_verification(monkeypatch, user):
    calls = []

    monkeypatch.setattr(service, "get_user_by_login", lambda login: user)

    class FakeHasher:
        def verify(self, password_hash, password):
            calls.append((password_hash, password))
            raise service.VerifyMismatchError()

    monkeypatch.setattr(service, "_password_hasher", FakeHasher())

    assert service.authenticate_user("missing_user", "Some-Password-123!") is None
    assert calls == [
        (service._DUMMY_PASSWORD_HASH, "Some-Password-123!")
    ]


def test_login_request_rejects_oversized_fields():
    with pytest.raises(ValidationError):
        LoginRequest(login="a" * 255, password="valid-password")

    with pytest.raises(ValidationError):
        LoginRequest(login="valid_user", password="p" * 129)


def test_registration_request_rejects_oversized_fields():
    with pytest.raises(ValidationError):
        RegisterRequest(
            username="valid_user",
            email="valid@example.test",
            password="Long-Enough-Password-123!",
            invite_code="x" * 257,
        )


def test_registration_request_rejects_short_password():
    with pytest.raises(ValidationError):
        RegisterRequest(
            username="valid_user",
            email="valid@example.test",
            password="short",
            invite_code="valid-invite",
        )
