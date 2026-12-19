import os
import pytest
from fastapi.testclient import TestClient

# Ensure isolated test SQLite DB
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test_dawasetu.db"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    db_file = "test_dawasetu.db"
    if os.path.exists(db_file):
        os.remove(db_file)

    with TestClient(app) as c:
        yield c

    if os.path.exists(db_file):
        os.remove(db_file)


def test_health_and_search(client: TestClient):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    search = client.get("/api/medicines/search?q=Paracetamol")
    assert search.status_code == 200
    meds = search.json()
    assert len(meds) >= 2


def test_compound_alternatives_exact_match(client: TestClient):
    r = client.get("/api/medicines/med-saridon/alternatives")
    assert r.status_code == 200
    data = r.json()
    assert data["original_medicine"]["id"] == "med-saridon"
    assert len(data["alternatives"]) >= 1
    for alt in data["alternatives"]:
        assert alt["requires_pharmacist_verification"] is True
        assert alt["medicine"]["salt_composition"] == data["original_medicine"]["salt_composition"]
        assert alt["medicine"]["strength"] == data["original_medicine"]["strength"]
        assert alt["medicine"]["dosage_form"] == data["original_medicine"]["dosage_form"]


def test_weighted_ranking_full_coverage_above_partial(client: TestClient):
    # 2 items: Pan-D + Augmentin 625 -> Chinsurah Medical Hall & Imambara 24x7 have both (2/2)
    # Pipulpati New Life Chemist only has Pan-D (1/2)
    r = client.post(
        "/api/discover",
        json={
            "user_lat": 22.9012,
            "user_lng": 88.3915,
            "items": [
                {"medicine_id": "med-pan-d", "qty": 1},
                {"medicine_id": "med-augmentin-625", "qty": 1},
            ],
            "mode": "day",
            "fulfillment": "pickup",
            "is_urgent": False,
        },
    )
    assert r.status_code == 200
    data = r.json()
    nearby = data["all_nearby_shops"]
    assert len(nearby) >= 3
    # Top ranked shops must be full coverage (2/2) above partial (1/2)
    assert nearby[0]["coverage_count"] == 2
    partial_scores = [s["composite_score"] for s in nearby if s["coverage_count"] == 1]
    full_scores = [s["composite_score"] for s in nearby if s["coverage_count"] == 2]
    assert min(full_scores) > max(partial_scores)


def test_five_medicine_demo_cart_split_solver(client: TestClient):
    demo_items = [
        {"medicine_id": "med-pan-d", "qty": 1},
        {"medicine_id": "med-augmentin-625", "qty": 1},
        {"medicine_id": "med-azithral-500", "qty": 1},
        {"medicine_id": "med-telma-am", "qty": 1},
        {"medicine_id": "med-glycomet-sr", "qty": 1},
    ]
    r = client.post(
        "/api/discover",
        json={
            "user_lat": 22.9012,
            "user_lng": 88.3915,
            "items": demo_items,
            "mode": "day",
            "fulfillment": "delivery",
            "is_urgent": False,
        },
    )
    assert r.status_code == 200
    data = r.json()
    # In Day Mode (4 km), no single shop has all 5 -> triggers 3 + 2 split-order solver
    assert len(data["single_shop_options"]) == 0
    assert len(data["split_order_options"]) >= 1

    best_split = data["split_order_options"][0]
    counts = sorted([len(best_split["shop_a_medicine_ids"]), len(best_split["shop_b_medicine_ids"])])
    assert counts == [2, 3]

    # Returns both 1-rider and 2-rider route costs and polylines
    assert best_split["single_rider"]["recommended"] is True
    assert best_split["two_riders"]["recommended"] is False
    assert best_split["two_riders"]["pricing"]["delivery_fee"] > best_split["single_rider"]["pricing"]["delivery_fee"]
    assert len(best_split["single_rider"]["polylines"][0]) >= 2
    assert len(best_split["two_riders"]["polylines"]) == 2


def test_double_lock_last_strip_returns_409_and_scan_completes(client: TestClient):
    # ph-imambara-24x7 has exactly 1 strip of med-insulin-glargine
    payload = {
        "pharmacy_id": "ph-imambara-24x7",
        "items": [{"medicine_id": "med-insulin-glargine", "qty": 1}],
        "mode": "day",
    }
    first = client.post("/api/bookings/qr-lock", json=payload)
    assert first.status_code == 200
    booking_code = first.json()["booking_code"]
    assert first.json()["status"] == "LOCKED"

    # Second concurrent/subsequent lock on the last strip must fail with 409 Conflict
    second = client.post("/api/bookings/qr-lock", json=payload)
    assert second.status_code == 409

    # Check live booking status
    status_resp = client.get(f"/api/bookings/{booking_code}")
    assert status_resp.status_code == 200
    assert status_resp.json()["remaining_seconds"] > 0

    # Pharmacist scans QR -> COLLECTED
    scan_resp = client.post(f"/api/bookings/{booking_code}/scan")
    assert scan_resp.status_code == 200
    assert scan_resp.json()["status"] == "COLLECTED"


def test_night_mode_expands_radius_and_keeps_mrp_intact(client: TestClient):
    demo_items = [
        {"medicine_id": "med-pan-d", "qty": 1},
        {"medicine_id": "med-augmentin-625", "qty": 1},
        {"medicine_id": "med-azithral-500", "qty": 1},
        {"medicine_id": "med-telma-am", "qty": 1},
        {"medicine_id": "med-glycomet-sr", "qty": 1},
    ]
    r = client.post(
        "/api/discover",
        json={
            "user_lat": 22.9012,
            "user_lng": 88.3915,
            "items": demo_items,
            "mode": "night",
            "fulfillment": "pickup",
            "is_urgent": False,
        },
    )
    assert r.status_code == 200
    data = r.json()
    assert data["radius_km"] == 14.0
    # Strand Road 24x7 Medico (~4.6 km) is now inside 14 km and covers all 5!
    assert len(data["single_shop_options"]) >= 1
    top = data["single_shop_options"][0]
    assert top["pharmacy"]["is_overnight_partner"] is True
    # MRP total = 215 + 223 + 132 + 285 + 142 = 997.0 (never marked up)
    assert top["pricing"]["mrp_total"] == 997.0
    assert top["pricing"]["discount_amount"] == 0.0
    assert top["pricing"]["late_night_fee"] == 35.0
    assert top["pricing"]["final_payable"] == 1032.0


def test_waitlist_endpoint(client: TestClient):
    r = client.post(
        "/api/waitlist",
        json={
            "medicine_id": "med-budecort-resp",
            "patient_phone": "+919830012345",
            "notify_channel": "whatsapp",
            "is_night_request": True,
        },
    )
    assert r.status_code == 200
    assert r.json()["status"] == "QUEUED"
    assert r.json()["is_night_request"] is True
