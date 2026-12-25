from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_health_and_swagger_docs(client: TestClient) -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert "X-Request-ID" in health.headers
    assert health.headers["X-Content-Type-Options"] == "nosniff"

    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    for expected in (
        "/auth/register",
        "/auth/login",
        "/auth/me",
        "/trips",
        "/trips/{trip_id}",
        "/trips/{trip_id}/invite",
        "/trips/join",
        "/trips/{trip_id}/members",
        "/trips/{trip_id}/members/{user_id}",
        "/trips/{trip_id}/upload",
        "/trips/{trip_id}/photos",
        "/trips/{trip_id}/my-album",
        "/photos/{photo_id}",
        "/members/register-face",
        "/members/face-data",
    ):
        assert expected in paths, f"Missing endpoint in OpenAPI spec: {expected}"


def test_register_requires_terms(client: TestClient) -> None:
    resp = client.post(
        "/auth/register",
        json={
            "email": "noterms@example.com",
            "full_name": "No Terms",
            "password": "Password123!",
            "terms_accepted": False,
        },
    )
    assert resp.status_code == 400
    assert resp.json()["error"]["code"] == "TERMS_REQUIRED"


def test_register_login_and_me_flow(client: TestClient) -> None:
    created = register_user(client, email="aditya@example.com", full_name="Aditya Wavre")
    assert created["user"]["email"] == "aditya@example.com"
    assert "password_hash" not in created["user"]

    # Duplicate email rejected
    dup = client.post(
        "/auth/register",
        json={
            "email": "aditya@example.com",
            "full_name": "Duplicate",
            "password": "Password123!",
            "terms_accepted": True,
        },
    )
    assert dup.status_code == 409

    # Wrong password rejected
    bad_login = client.post(
        "/auth/login",
        json={"email": "aditya@example.com", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    # Valid login returns JWT
    good_login = client.post(
        "/auth/login",
        json={"email": "aditya@example.com", "password": created["password"]},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    # Unauthenticated /auth/me fails
    assert client.get("/auth/me").status_code == 401

    # Authenticated /auth/me succeeds
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    me_data = me.json()
    assert me_data["email"] == "aditya@example.com"
    assert me_data["face_enrolled"] is False
    assert me_data["biometric_consent_active"] is False
    assert any(c["consent_type"] == "terms_of_service" for c in me_data["consents"])
