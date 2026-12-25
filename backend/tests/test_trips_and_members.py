from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_trip_crud_pagination_and_authorization(client: TestClient) -> None:
    owner = register_user(client, full_name="Owner User")
    stranger = register_user(client, full_name="Stranger User")

    # Create two trips
    t1 = client.post(
        "/trips",
        json={"title": "Goa Escape", "destination": "Goa, India"},
        headers=owner["headers"],
    )
    assert t1.status_code == 201
    trip_id = t1.json()["id"]
    assert t1.json()["my_role"] == "owner"

    t2 = client.post(
        "/trips",
        json={"title": "Spiti Drive", "destination": "Himachal, India"},
        headers=owner["headers"],
    )
    assert t2.status_code == 201

    # Pagination works
    page1 = client.get("/trips?page=1&page_size=1", headers=owner["headers"])
    assert page1.status_code == 200
    assert page1.json()["total"] == 2
    assert len(page1.json()["items"]) == 1
    assert page1.json()["has_next"] is True

    # Stranger sees zero trips and gets 403 accessing owner's trip
    assert client.get("/trips", headers=stranger["headers"]).json()["total"] == 0
    assert client.get(f"/trips/{trip_id}", headers=stranger["headers"]).status_code == 403
    assert client.put(f"/trips/{trip_id}", json={"title": "Hacked"}, headers=stranger["headers"]).status_code == 403
    assert client.delete(f"/trips/{trip_id}", headers=stranger["headers"]).status_code == 403

    # Owner updates trip
    updated = client.put(
        f"/trips/{trip_id}",
        json={"title": "Goa Coast Escape", "status": "archived"},
        headers=owner["headers"],
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Goa Coast Escape"
    assert updated.json()["status"] == "archived"

    # Owner deletes trip
    deleted = client.delete(f"/trips/{trip_id}", headers=owner["headers"])
    assert deleted.status_code == 200
    assert client.get(f"/trips/{trip_id}", headers=owner["headers"]).status_code == 404


def test_invite_join_members_and_rbac(client: TestClient) -> None:
    owner = register_user(client, full_name="Owner")
    member = register_user(client, full_name="Member")
    outsider = register_user(client, full_name="Outsider")

    trip_id = client.post(
        "/trips",
        json={"title": "Kyoto Autumn", "destination": "Kyoto, Japan"},
        headers=owner["headers"],
    ).json()["id"]

    # Create invitation with max_uses=1
    invite_resp = client.post(
        f"/trips/{trip_id}/invite",
        json={"default_role": "member", "max_uses": 1, "expires_in_hours": 24},
        headers=owner["headers"],
    )
    assert invite_resp.status_code == 201
    invite = invite_resp.json()

    # Non-owner cannot create invites
    assert client.post(
        f"/trips/{trip_id}/invite",
        json={"default_role": "member"},
        headers=member["headers"],
    ).status_code == 403

    # Member joins via short_code
    join_resp = client.post(
        "/trips/join",
        json={"code": invite["short_code"]},
        headers=member["headers"],
    )
    assert join_resp.status_code == 200
    assert join_resp.json()["already_member"] is False
    assert join_resp.json()["role"] == "member"

    # Re-joining same user returns already_member=True
    rejoin = client.post(
        "/trips/join",
        json={"token": invite["invite_token"]},
        headers=member["headers"],
    )
    assert rejoin.status_code == 200
    assert rejoin.json()["already_member"] is True

    # Invite is now exhausted for outsider
    exhausted = client.post(
        "/trips/join",
        json={"code": invite["short_code"]},
        headers=outsider["headers"],
    )
    assert exhausted.status_code == 409

    # Member list shows 2 active members
    members_resp = client.get(f"/trips/{trip_id}/members", headers=member["headers"])
    assert members_resp.status_code == 200
    assert members_resp.json()["total"] == 2

    # Member cannot delete trip or remove owner
    assert client.delete(f"/trips/{trip_id}", headers=member["headers"]).status_code == 403
    assert client.delete(
        f"/trips/{trip_id}/members/{owner['user']['id']}",
        headers=member["headers"],
    ).status_code == 403

    # Owner removes member -> member immediately loses access
    rm = client.delete(
        f"/trips/{trip_id}/members/{member['user']['id']}",
        headers=owner["headers"],
    )
    assert rm.status_code == 200
    assert client.get(f"/trips/{trip_id}", headers=member["headers"]).status_code == 403
