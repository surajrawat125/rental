import os
import sys
from datetime import date, timedelta
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_rentmate.db"
    upload_dir = tmp_path / "uploads"
    app = create_app(
        {
            "TESTING": True,
            "DATABASE_URL": f"sqlite:///{db_file.as_posix()}",
            "UPLOAD_FOLDER": upload_dir,
            "SEED_ON_STARTUP": True,
        }
    )
    with app.test_client() as test_client:
        yield test_client


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def login(client, identifier, password):
    res = client.post("/api/auth/login", json={"identifier": identifier, "password": password})
    assert res.status_code == 200, res.get_json()
    return res.get_json()


def test_registration_duplicate_checks_and_verification_flow(client):
    # Register a new student
    reg_payload = {
        "full_name": "Kiran Rao",
        "email": "kiran@student.local",
        "phone": "9988776655",
        "student_id_number": "STU-2026-999",
        "institution_info": "East Campus",
        "department": "Computer Science",
        "password": "Password123",
    }
    res = client.post("/api/auth/register", json=reg_payload)
    assert res.status_code == 201
    token = res.get_json()["token"]
    user_id = res.get_json()["user"]["id"]
    assert res.get_json()["user"]["account_status"] == "pending_verification"

    # Duplicate email, phone, and Student ID must be rejected
    dup_email = client.post("/api/auth/register", json={**reg_payload, "phone": "9988776600", "student_id_number": "STU-NEW-1"})
    assert dup_email.status_code == 409

    dup_phone = client.post("/api/auth/register", json={**reg_payload, "email": "other@student.local", "student_id_number": "STU-NEW-2"})
    assert dup_phone.status_code == 409

    dup_id = client.post("/api/auth/register", json={**reg_payload, "email": "other2@student.local", "phone": "9988776601"})
    assert dup_id.status_code == 409

    # Unverified student cannot create a listing
    cats = client.get("/api/categories").get_json()["categories"]
    blocked_list = client.post(
        "/api/items",
        headers=auth_headers(token),
        json={
            "name": "Test Item",
            "category_id": cats[0]["id"],
            "description": "Blocked until verified",
            "daily_price": 100,
        },
    )
    assert blocked_list.status_code == 403

    # Phone OTP verification
    otp_res = client.post("/api/verification/send-phone-otp", headers=auth_headers(token))
    assert otp_res.status_code == 200
    otp = otp_res.get_json()["demo_otp"]
    v_otp = client.post("/api/verification/verify-phone-otp", headers=auth_headers(token), json={"otp": otp})
    assert v_otp.status_code == 200
    assert v_otp.get_json()["user"]["phone_verified"] is True

    # Email verification
    em_res = client.post("/api/verification/send-email-code", headers=auth_headers(token))
    assert em_res.status_code == 200
    code = em_res.get_json()["demo_code"]
    v_em = client.post("/api/verification/verify-email-code", headers=auth_headers(token), json={"code": code})
    assert v_em.status_code == 200
    assert v_em.get_json()["user"]["email_verified"] is True

    # Aadhaar Card validation, duplicate detection, and OTP authentication
    bad_aadhaar = client.post(
        "/api/verification/send-aadhaar-otp",
        headers=auth_headers(token),
        json={"aadhaar_number": "12345"},
    )
    assert bad_aadhaar.status_code == 400

    dup_aadhaar = client.post(
        "/api/verification/send-aadhaar-otp",
        headers=auth_headers(token),
        json={"aadhaar_number": "234567894321"},  # Aarav's seeded Aadhaar
    )
    assert dup_aadhaar.status_code == 409

    a_otp_res = client.post(
        "/api/verification/send-aadhaar-otp",
        headers=auth_headers(token),
        json={"aadhaar_number": "2345 6789 0123"},
    )
    assert a_otp_res.status_code == 200
    assert a_otp_res.get_json()["aadhaar_masked"] == "XXXX-XXXX-0123"
    a_otp = a_otp_res.get_json()["demo_otp"]

    v_aadhaar = client.post(
        "/api/verification/verify-aadhaar-otp",
        headers=auth_headers(token),
        json={"otp": a_otp},
    )
    assert v_aadhaar.status_code == 200
    assert v_aadhaar.get_json()["user"]["aadhaar_verified"] is True
    assert v_aadhaar.get_json()["user"]["aadhaar_masked"] == "XXXX-XXXX-0123"

    # Submit Student ID
    id_res = client.post(
        "/api/verification/submit-student-id",
        headers=auth_headers(token),
        json={"student_id_notes": "Valid active student ID"},
    )
    assert id_res.status_code == 200
    assert id_res.get_json()["user"]["student_id_status"] == "pending"

    # Admin approves Student ID -> unlocks verified status
    admin_token = login(client, "admin@rentmate.local", "Admin@123")["token"]
    ap_res = client.patch(
        f"/api/admin/users/{user_id}",
        headers=auth_headers(admin_token),
        json={"action": "approve_id", "note": "Verified"},
    )
    assert ap_res.status_code == 200
    assert ap_res.get_json()["user"]["account_status"] == "verified"

    # Admin inspects full user details
    detail_res = client.get(f"/api/admin/users/{user_id}", headers=auth_headers(admin_token))
    assert detail_res.status_code == 200
    assert detail_res.get_json()["user"]["aadhaar_masked"] == "XXXX-XXXX-0123"
    assert "items" in detail_res.get_json()

    # Profile update + Forgot password + Reset password + Change password
    prof_res = client.put(
        "/api/auth/me",
        headers=auth_headers(token),
        json={"full_name": "Kiran Rao Updated", "department": "AI & Data"},
    )
    assert prof_res.status_code == 200
    assert prof_res.get_json()["user"]["full_name"] == "Kiran Rao Updated"

    fp_res = client.post("/api/auth/forgot-password", json={"identifier": "kiran@student.local"})
    assert fp_res.status_code == 200
    reset_code = fp_res.get_json()["demo_reset_code"]
    rp_res = client.post(
        "/api/auth/reset-password",
        json={"identifier": "kiran@student.local", "code": reset_code, "new_password": "NewPassword123"},
    )
    assert rp_res.status_code == 200
    new_login = login(client, "kiran@student.local", "NewPassword123")
    cp_res = client.post(
        "/api/auth/change-password",
        headers=auth_headers(new_login["token"]),
        json={"current_password": "NewPassword123", "new_password": "Password1234"},
    )
    assert cp_res.status_code == 200


def test_full_rental_lifecycle_reviews_chat_and_dispute(client):
    aarav = login(client, "aarav@student.local", "Student@123")
    priya = login(client, "priya@student.local", "Student@123")
    admin = login(client, "admin@rentmate.local", "Admin@123")

    cats = client.get("/api/categories").get_json()["categories"]
    # Aarav creates a new item
    create_item = client.post(
        "/api/items",
        headers=auth_headers(aarav["token"]),
        json={
            "name": "Wireless Mechanical Keyboard",
            "category_id": cats[0]["id"],
            "description": "Compact 75% mechanical keyboard with USB-C cable.",
            "daily_price": 75,
            "security_deposit": 400,
            "condition_status": "Like New",
            "pickup_location": "North Campus",
        },
    )
    assert create_item.status_code == 201
    assert create_item.get_json()["item"]["approval_status"] == "pending"
    item_id = create_item.get_json()["item"]["id"]

    # Pending item is NOT visible in public search and cannot be booked until Admin approves
    search_before = client.get("/api/items?q=Mechanical").get_json()["items"]
    assert not any(i["id"] == item_id for i in search_before)

    s_date = (date.today() + timedelta(days=1)).isoformat()
    e_date = (date.today() + timedelta(days=3)).isoformat()
    blocked_req = client.post(
        "/api/rentals",
        headers=auth_headers(priya["token"]),
        json={"item_id": item_id, "start_date": s_date, "end_date": e_date, "renter_agreed": True},
    )
    assert blocked_req.status_code == 400

    # Admin confirms & approves the listing
    approve_item = client.patch(
        f"/api/admin/items/{item_id}",
        headers=auth_headers(admin["token"]),
        json={"action": "approve"},
    )
    assert approve_item.status_code == 200
    assert approve_item.get_json()["item"]["approval_status"] == "approved"

    # Search now finds the approved item
    search = client.get("/api/items?q=Mechanical").get_json()["items"]
    assert any(i["id"] == item_id for i in search)

    # Admin overview includes charts
    ov_res = client.get("/api/admin/overview", headers=auth_headers(admin["token"]))
    assert ov_res.status_code == 200
    assert "verification_funnel" in ov_res.get_json()["charts"]

    # Priya sends a chat message to Aarav
    msg_res = client.post(
        "/api/messages",
        headers=auth_headers(priya["token"]),
        json={
            "receiver_id": aarav["user"]["id"],
            "item_id": item_id,
            "body": "Is the USB dongle included?",
        },
    )
    assert msg_res.status_code == 201

    # Priya requests rental for 3 days starting tomorrow
    s_date = (date.today() + timedelta(days=1)).isoformat()
    e_date = (date.today() + timedelta(days=3)).isoformat()
    req_res = client.post(
        "/api/rentals",
        headers=auth_headers(priya["token"]),
        json={
            "item_id": item_id,
            "start_date": s_date,
            "end_date": e_date,
            "renter_message": "Need for coding weekend.",
            "renter_agreed": True,
        },
    )
    assert req_res.status_code == 201
    rental_id = req_res.get_json()["rental"]["id"]
    assert req_res.get_json()["rental"]["total_rental_amount"] == 225.0

    # Aarav accepts & signs digital agreement
    dec_res = client.post(
        f"/api/rentals/{rental_id}/decision",
        headers=auth_headers(aarav["token"]),
        json={"decision": "accept", "note": "See you at North Campus."},
    )
    assert dec_res.status_code == 200
    assert dec_res.get_json()["rental"]["status"] == "accepted"
    assert dec_res.get_json()["rental"]["owner_agreed"] is True

    # Overlapping rental request must fail
    rohan = login(client, "rohan@student.local", "Student@123")
    overlap_res = client.post(
        "/api/rentals",
        headers=auth_headers(rohan["token"]),
        json={
            "item_id": item_id,
            "start_date": s_date,
            "end_date": e_date,
            "renter_agreed": True,
        },
    )
    assert overlap_res.status_code == 409

    # Handover & Return
    ho_res = client.post(
        f"/api/rentals/{rental_id}/handover",
        headers=auth_headers(aarav["token"]),
        json={"condition_notes": "All keys working, zero scratches."},
    )
    assert ho_res.status_code == 200
    assert ho_res.get_json()["rental"]["status"] == "active"

    ret_res = client.post(
        f"/api/rentals/{rental_id}/return",
        headers=auth_headers(aarav["token"]),
        json={"condition_notes": "Returned clean.", "deduction_amount": 0},
    )
    assert ret_res.status_code == 200
    assert ret_res.get_json()["rental"]["status"] == "completed"

    # Two-way reviews
    rev1 = client.post(
        "/api/reviews",
        headers=auth_headers(priya["token"]),
        json={"rental_id": rental_id, "rating": 5, "comment": "Great keyboard!"},
    )
    assert rev1.status_code == 201
    rev2 = client.post(
        "/api/reviews",
        headers=auth_headers(aarav["token"]),
        json={"rental_id": rental_id, "rating": 5, "comment": "Punctual renter."},
    )
    assert rev2.status_code == 201

    # Dispute + Admin resolution
    disp = client.post(
        "/api/disputes",
        headers=auth_headers(aarav["token"]),
        json={
            "rental_id": rental_id,
            "issue_type": "damage",
            "description": "Minor cable fray noticed later.",
            "claimed_amount": 50,
        },
    )
    assert disp.status_code == 201
    dispute_id = disp.get_json()["dispute"]["id"]

    res_disp = client.patch(
        f"/api/admin/disputes/{dispute_id}",
        headers=auth_headers(admin["token"]),
        json={"status": "resolved", "resolved_deduction": 50, "resolution_note": "Cable replacement approved"},
    )
    assert res_disp.status_code == 200
    assert res_disp.get_json()["dispute"]["status"] == "resolved"

    # Admin category create + delete
    cat_create = client.post(
        "/api/categories",
        headers=auth_headers(admin["token"]),
        json={"name": "Musical Gear", "description": "Guitars and audio", "icon": "bi-music-note"},
    )
    assert cat_create.status_code == 201
    new_cat_id = cat_create.get_json()["category"]["id"]
    cat_del = client.delete(f"/api/categories/{new_cat_id}", headers=auth_headers(admin["token"]))
    assert cat_del.status_code == 200
