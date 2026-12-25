import hashlib
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import FaceEmbedding, PhotoFace
from tests.conftest import register_user


def test_face_enrollment_consent_and_hard_deletion(
    client: TestClient,
    db_session: Session,
) -> None:
    user = register_user(client, full_name="Meera Joshi")

    # Cannot enroll without explicit consent
    denied = client.post(
        "/members/register-face",
        json={"consent_granted": False, "sample_count": 3},
        headers=user["headers"],
    )
    assert denied.status_code == 400
    assert denied.json()["error"]["code"] == "CONSENT_REQUIRED"

    # Reject invalid vector length
    bad_dim = client.post(
        "/members/register-face",
        json={"consent_granted": True, "embedding": [0.1, 0.2, 0.3]},
        headers=user["headers"],
    )
    assert bad_dim.status_code == 400
    assert bad_dim.json()["error"]["code"] == "INVALID_EMBEDDING_DIMENSION"

    # Enroll with valid consent & 512-D embedding (never echoed back in response!)
    vec = [1.0] + [0.0] * 511
    enrolled = client.post(
        "/members/register-face",
        json={
            "consent_granted": True,
            "sample_count": 3,
            "quality_score": 0.93,
            "embedding": vec,
        },
        headers=user["headers"],
    )
    assert enrolled.status_code == 201
    data = enrolled.json()
    assert "embedding" not in data
    assert data["is_active"] is True
    assert data["raw_selfies_deleted"] is True

    # /auth/me reflects active enrollment and consent
    me = client.get("/auth/me", headers=user["headers"]).json()
    assert me["face_enrolled"] is True
    assert me["biometric_consent_active"] is True

    # Create trip + photo + auto-AI PhotoFace match for Meera
    trip_id = client.post(
        "/trips",
        json={"title": "Ladakh Pass", "destination": "Leh, India"},
        headers=user["headers"],
    ).json()["id"]
    photo = client.post(
        f"/trips/{trip_id}/upload",
        json={
            "original_filename": "pangong.jpg",
            "storage_key": f"trips/{trip_id}/originals/pangong.jpg",
            "mime_type": "image/jpeg",
            "file_size_bytes": 3_100_000,
            "sha256_hash": hashlib.sha256(b"pangong").hexdigest(),
        },
        headers=user["headers"],
    ).json()

    db_session.add(
        PhotoFace(
            photo_id=uuid.UUID(photo["id"]),
            trip_id=uuid.UUID(trip_id),
            user_id=uuid.UUID(user["user"]["id"]),
            match_confidence=0.95,
            match_status="auto_matched",
            source="auto_ai",
        )
    )
    db_session.commit()
    assert client.get(f"/trips/{trip_id}/my-album", headers=user["headers"]).json()["total"] == 1

    # Hard delete biometric data
    purged = client.delete("/members/face-data", headers=user["headers"])
    assert purged.status_code == 200
    purge_data = purged.json()
    assert purge_data["embeddings_deleted"] == 1
    assert purge_data["photo_links_unlinked"] == 1
    assert purge_data["consents_revoked"] == 1

    # Verify ZERO embeddings remain in database
    remaining = db_session.scalars(
        select(FaceEmbedding).where(FaceEmbedding.user_id == uuid.UUID(user["user"]["id"]))
    ).all()
    assert len(remaining) == 0

    # Personal album no longer contains auto-AI match & /auth/me updated
    assert client.get(f"/trips/{trip_id}/my-album", headers=user["headers"]).json()["total"] == 0
    me_after = client.get("/auth/me", headers=user["headers"]).json()
    assert me_after["face_enrolled"] is False
    assert me_after["biometric_consent_active"] is False
