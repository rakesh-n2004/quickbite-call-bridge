import secrets

from fastapi.testclient import TestClient

from app.main import app


def _rand_email(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(4)}@quickbite.in"


def _rand_phone() -> str:
    return f"+919{secrets.randbelow(900000000) + 100000000}"


def test_complete_quickbite_lifecycle():
    with TestClient(app) as client:
        # 1. Health check (PostgreSQL + Redis)
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        # 2. Register Customer & verify Redis OTP
        cust_email = _rand_email("cust")
        cust_reg = client.post(
            "/api/v1/auth/register/customer",
            json={
                "full_name": "Test Customer",
                "email": cust_email,
                "phone": _rand_phone(),
                "password": "StrongPassword123!",
                "preferred_language": "hi",
                "initial_address": {
                    "label": "Home",
                    "address_line": "12 MG Road",
                    "city": "Bengaluru",
                },
            },
        )
        assert cust_reg.status_code == 201
        cust_token = cust_reg.json()["access_token"]
        cust_otp = cust_reg.json()["dev_otp_code"]
        cust_hdr = {"Authorization": f"Bearer {cust_token}"}

        verify_resp = client.post(
            "/api/v1/auth/verify-phone",
            headers=cust_hdr,
            json={"otp_code": cust_otp},
        )
        assert verify_resp.status_code == 200
        assert verify_resp.json()["user"]["is_phone_verified"] is True

        # 3. Wrong-role login must be blocked (403)
        wrong_role = client.post(
            "/api/v1/auth/login/quickbite",
            json={
                "email": cust_email,
                "password": "StrongPassword123!",
                "expected_role": "delivery_partner",
            },
        )
        assert wrong_role.status_code == 403

        # 4. Register Delivery Partner & go online
        partner_reg = client.post(
            "/api/v1/auth/register/partner",
            json={
                "full_name": "Test Partner",
                "email": _rand_email("rider"),
                "phone": _rand_phone(),
                "password": "StrongPassword123!",
                "preferred_language": "kn",
                "vehicle_type": "Scooter / Bike",
                "vehicle_number": "KA-01-TEST-01",
            },
        )
        assert partner_reg.status_code == 201
        partner_hdr = {"Authorization": f"Bearer {partner_reg.json()['access_token']}"}

        avail = client.patch(
            "/api/v1/partner/availability",
            headers=partner_hdr,
            json={"is_online": True},
        )
        assert avail.status_code == 200
        assert avail.json()["is_online"] is True

        # 5. Browse seeded restaurants & place a real order
        rests = client.get("/api/v1/restaurants").json()["restaurants"]
        assert len(rests) > 0
        rest_id = rests[0]["id"]
        menu = client.get(f"/api/v1/restaurants/{rest_id}").json()["menu"]
        item = menu[0]

        order_resp = client.post(
            "/api/v1/orders",
            headers=cust_hdr,
            json={
                "restaurant_id": rest_id,
                "items": [{"menu_item_id": item["id"], "quantity": 2}],
                "delivery_address": "12 MG Road, Bengaluru",
                "delivery_note": "Leave at security gate",
                "payment_method": "simulated_upi",
            },
        )
        assert order_resp.status_code == 201
        order = order_resp.json()["order"]
        expected_subtotal = round(item["price_inr"] * 2, 2)
        expected_tax = round(expected_subtotal * 0.05, 2)
        expected_total = round(expected_subtotal + expected_tax + 29.0, 2)
        assert order["total_inr"] == expected_total
        assert order["comm_session"] is None

        # 6. Partner accepts order -> generates unique temp IDs
        accepted = client.post(
            f"/api/v1/partner/orders/{order['id']}/accept",
            headers=partner_hdr,
        )
        assert accepted.status_code == 200
        comm = accepted.json()["order"]["comm_session"]
        assert comm["session_code"].startswith("SES-")
        assert comm["customer_comm_id"].startswith("CUS-")
        assert comm["delivery_comm_id"].startswith("DLV-")
        assert comm["status"] == "active"

        # 7. Unrelated third user MUST be blocked from getting call token (403)
        stranger_reg = client.post(
            "/api/v1/auth/register/customer",
            json={
                "full_name": "Unrelated User",
                "email": _rand_email("stranger"),
                "phone": _rand_phone(),
                "password": "StrongPassword123!",
                "preferred_language": "en",
            },
        )
        stranger_hdr = {"Authorization": f"Bearer {stranger_reg.json()['access_token']}"}
        blocked = client.get(
            f"/api/v1/comm/sessions/{comm['session_code']}/token",
            headers=stranger_hdr,
        )
        assert blocked.status_code == 403

        # 8. Authorized partner gets valid call token
        tok_resp = client.get(
            f"/api/v1/comm/sessions/{comm['session_code']}/token",
            headers=partner_hdr,
        )
        assert tok_resp.status_code == 200
        assert tok_resp.json()["call_token"]

        # 9. AI Summary MUST be blocked without both consents (403)
        no_consent = client.post(
            "/api/v1/ai/summarize",
            headers=cust_hdr,
            json={
                "session_code": comm["session_code"],
                "transcript_lines": ["Customer: Please leave at the security gate."],
            },
        )
        assert no_consent.status_code == 403

        # Grant both consents -> AI summary succeeds (201)
        client.patch(
            f"/api/v1/comm/sessions/{comm['session_code']}/consent",
            headers=cust_hdr,
            json={"consent_granted": True, "transcription_enabled": True},
        )
        client.patch(
            f"/api/v1/comm/sessions/{comm['session_code']}/consent",
            headers=partner_hdr,
            json={"consent_granted": True, "transcription_enabled": True},
        )
        summary = client.post(
            "/api/v1/ai/summarize",
            headers=cust_hdr,
            json={
                "session_code": comm["session_code"],
                "transcript_lines": ["Customer: Please leave at the security gate."],
            },
        )
        assert summary.status_code == 201
        assert len(summary.json()["delivery_instructions"]) == 1

        # 10. Advance order to delivered -> comm session auto-expires (410)
        for next_status in (
            "reached_restaurant",
            "picked_up",
            "on_the_way",
            "reached_customer",
            "delivered",
        ):
            upd = client.patch(
                f"/api/v1/partner/orders/{order['id']}/status",
                headers=partner_hdr,
                json={"status": next_status},
            )
            assert upd.status_code == 200

        expired_token = client.get(
            f"/api/v1/comm/sessions/{comm['session_code']}/token",
            headers=partner_hdr,
        )
        assert expired_token.status_code == 410