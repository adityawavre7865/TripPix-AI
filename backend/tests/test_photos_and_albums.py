import hashlib
import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import PhotoFace
from tests.conftest import register_user


def _sha256(label: str) -> str:
    return hashlib.sha256(label.encode()).hexdigest()


def test_upload_dedupe_many_to_many_personal_albums_and_delete(
    client: TestClient,
    db_session: Session,
) -> None:
    owner = register_user(client, full_name="Owner")
    alice = register_user(client, full_name="Alice")
    bob = register_user(client, full_name="Bob")
    outsider = register_user(client, full_name="Outsider")

    trip_id = client.post(
        "/trips",
        json={"title": "Bali Crew", "destination": "Bali, Indonesia"},
        headers=owner["headers"],
    ).json()["id"]

    # Invite Alice and Bob
    inv = client.post(
        f"/trips/{trip_id}/invite",
        json={"default_role": "member", "max_uses": 5},
        headers=owner["headers"],
    ).json()
    assert client.post("/trips/join", json={"code": inv["short_code"]}, headers=alice["headers"]).status_code == 200
    assert client.post("/trips/join", json={"code": inv["short_code"]}, headers=bob["headers"]).status_code == 200

    # Outsider cannot upload or read photos/albums
    upload_payload = {
        "original_filename": "group_sunset.jpg",
        "storage_key": f"trips/{trip_id}/originals/group_sunset.jpg",
        "mime_type": "image/jpeg",
        "file_size_bytes": 4_200_000,
        "sha256_hash": _sha256("group-sunset"),
        "width": 4032,
        "height": 3024,
    }
    assert client.post(f"/trips/{trip_id}/upload", json=upload_payload, headers=outsider["headers"]).status_code == 403
    assert client.get(f"/trips/{trip_id}/photos", headers=outsider["headers"]).status_code == 403
    assert client.get(f"/trips/{trip_id}/my-album", headers=outsider["headers"]).status_code == 403

    # Alice uploads photo metadata
    up = client.post(f"/trips/{trip_id}/upload", json=upload_payload, headers=alice["headers"])
    assert up.status_code == 201
    photo = up.json()
    assert photo["duplicate"] is False
    assert photo["processing_job_id"] is not None

    # Duplicate hash within same trip returns duplicate=True
    dup = client.post(f"/trips/{trip_id}/upload", json=upload_payload, headers=bob["headers"])
    assert dup.status_code == 201
    assert dup.json()["duplicate"] is True
    assert dup.json()["id"] == photo["id"]

    # Many-to-many: one single photo appears in BOTH Alice's and Bob's personal albums, NOT Owner's
    photo_uuid = uuid.UUID(photo["id"])
    trip_uuid = uuid.UUID(trip_id)
    db_session.add_all(
        [
            PhotoFace(
                photo_id=photo_uuid,
                trip_id=trip_uuid,
                user_id=uuid.UUID(alice["user"]["id"]),
                match_confidence=0.94,
                match_status="auto_matched",
                source="auto_ai",
            ),
            PhotoFace(
                photo_id=photo_uuid,
                trip_id=trip_uuid,
                user_id=uuid.UUID(bob["user"]["id"]),
                match_confidence=0.91,
                match_status="auto_matched",
                source="auto_ai",
            ),
        ]
    )
    db_session.commit()

    assert client.get(f"/trips/{trip_id}/my-album", headers=alice["headers"]).json()["total"] == 1
    assert client.get(f"/trips/{trip_id}/my-album", headers=bob["headers"]).json()["total"] == 1
    assert client.get(f"/trips/{trip_id}/my-album", headers=owner["headers"]).json()["total"] == 0

    # Bob (not uploader, not admin/owner) cannot delete Alice's photo
    assert client.delete(f"/photos/{photo['id']}", headers=bob["headers"]).status_code == 403

    # Alice (uploader) deletes her photo -> disappears from gallery & albums
    assert client.delete(f"/photos/{photo['id']}", headers=alice["headers"]).status_code == 200
    assert client.get(f"/trips/{trip_id}/photos", headers=owner["headers"]).json()["total"] == 0
    assert client.get(f"/trips/{trip_id}/my-album", headers=bob["headers"]).json()["total"] == 0
