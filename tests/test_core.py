import os
import tempfile

os.environ["TRUSTPATH_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")

import pytest
from fastapi.testclient import TestClient

from app import main

client = TestClient(main.app)
GC, FC, GS, SS = 1, 2, 3, 4


@pytest.fixture(autouse=True)
def fresh():
    main.init_db()


def login(uid):
    t = client.post("/api/login", json={"user_id": uid}).json()["token"]
    return {"Authorization": "Bearer " + t}


def test_trust_scores():
    h = login(GC)
    assert client.get("/api/profile/1", headers=h).json()["trust"]["status"] == "verified"
    assert client.get("/api/profile/1", headers=login(GS)).json()["trust"]["score"] == 100
    fake = client.get("/api/profile/2", headers=login(GS)).json()["trust"]
    assert fake["status"] == "flagged" and fake["risk"] == "high"
    sus = client.get("/api/profile/4", headers=login(SS)).json()["trust"]
    assert sus["status"] == "flagged" and any("GPA" in r["text"] for r in sus["reasons"])


def test_chat_flags():
    assert {f["type"] for f in main.flag_text("Guaranteed! Pay now, hurry, send your OTP")} == {
        "guarantee", "pay_now", "urgency", "credentials"}
    assert main.flag_text("Let us review your documents next week") == []


def test_both_sides_see_flags():
    client.post("/api/messages", json={"to_id": GS, "text": "Share your password please"}, headers=login(GC))
    for uid, peer in ((GS, GC), (GC, GS)):
        msgs = client.get("/api/messages/%d" % peer, headers=login(uid)).json()
        assert msgs[-1]["flags"][0]["risk"] == "high"


def test_consent_enforced_on_server():
    p = client.get("/api/profile/3", headers=login(GC)).json()
    assert "gpa" not in p and "countries" not in p
    client.put("/api/consent", json={"share_gpa": True, "share_countries": False}, headers=login(GS))
    p = client.get("/api/profile/3", headers=login(GC)).json()
    assert p["gpa"] == 3.7 and "countries" not in p


def test_contact_locked_until_handshake():
    p = client.get("/api/profile/3", headers=login(GC)).json()
    assert p["contact"] == "locked" and "email" not in p
    assert client.post("/api/handshake", json={"peer_id": GS}, headers=login(GC)).status_code == 200
    p = client.get("/api/profile/3", headers=login(GC)).json()
    assert p["contact"] == "visible" and p["email"]


def test_handshake_success_and_verify_page():
    r = client.post("/api/handshake", json={"peer_id": GS}, headers=login(GC)).json()
    page = client.get(r["url"])
    assert page.status_code == 200 and "Genuine Consultant" in page.text
    assert client.get("/verify/nope").status_code == 404


def test_handshake_blocked_reasons():
    r = client.post("/api/handshake", json={"peer_id": SS}, headers=login(GC))
    assert r.status_code == 409 and "Suspicious Student is not verified" in r.json()["detail"]
    r = client.post("/api/handshake", json={"peer_id": FC}, headers=login(GS))
    assert "Fake Consultant is not verified" in r.json()["detail"] and "high-risk flag" in r.json()["detail"]


def test_high_risk_flag_blocks_handshake():
    client.post("/api/messages", json={"to_id": GS, "text": "Guaranteed approval"}, headers=login(GC))
    r = client.post("/api/handshake", json={"peer_id": GS}, headers=login(GC))
    assert r.status_code == 409 and "high-risk flag" in r.json()["detail"]


def test_auth_and_pages():
    assert client.get("/api/profile/1").status_code == 401
    assert "Verify before you trust. Both sides." in client.get("/").text
    assert client.get("/docs").status_code == 200
