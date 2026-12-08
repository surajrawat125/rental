import hashlib
import json
from datetime import date, datetime, timedelta
from pathlib import Path

from auth import hash_password
from models import (
    Category,
    Dispute,
    Item,
    Message,
    Notification,
    RentalRequest,
    Report,
    Review,
    Transaction,
    User,
)


DEMO_SVG_ASSETS = {
    "demo-laptop.svg": (
        "#1e3a8a",
        "#3b82f6",
        "MacBook / Laptop",
        "14-inch Ultrabook · 16GB RAM",
        "M2 / SSD",
    ),
    "demo-camera.svg": (
        "#0f766e",
        "#14b8a6",
        "DSLR Camera Kit",
        "24MP Sensor · 18-55mm Lens",
        "RAW + 4K",
    ),
    "demo-bicycle.svg": (
        "#9a3412",
        "#f97316",
        "Campus Hybrid Bike",
        "21-Speed · Disc Brakes",
        "Lock Included",
    ),
    "demo-phone.svg": (
        "#4c1d95",
        "#8b5cf6",
        "5G Test Smartphone",
        "128GB · OLED Display",
        "Android Dev",
    ),
    "demo-books.svg": (
        "#166534",
        "#22c55e",
        "Algorithms & OS Bundle",
        "3 Hardcover Textbooks",
        "Exam Ready",
    ),
    "demo-mic.svg": (
        "#831843",
        "#ec4899",
        "USB Condenser Mic",
        "Podcast & Presentation Kit",
        "Tripod + Pop",
    ),
    "demo-calc.svg": (
        "#334155",
        "#64748b",
        "Graphing Calculator",
        "Engineering & Stats Mode",
        "USB Cable",
    ),
    "demo-tablet.svg": (
        "#1d4ed8",
        "#06b6d4",
        "Drawing Tablet Pro",
        "Stylus · 8192 Pressure",
        "Design Lab",
    ),
}


def ensure_demo_images(upload_dir: Path):
    upload_dir.mkdir(parents=True, exist_ok=True)
    for filename, (c1, c2, title, subtitle, badge) in DEMO_SVG_ASSETS.items():
        target = upload_dir / filename
        if target.exists():
            continue
        svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{c1}"/>
      <stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
  </defs>
  <rect width="640" height="420" rx="24" fill="url(#g)"/>
  <circle cx="540" cy="80" r="110" fill="rgba(255,255,255,0.10)"/>
  <circle cx="90" cy="360" r="130" fill="rgba(255,255,255,0.08)"/>
  <rect x="44" y="42" width="142" height="34" rx="17" fill="rgba(255,255,255,0.22)"/>
  <text x="115" y="64" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700">{badge}</text>
  <text x="44" y="215" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="800">{title}</text>
  <text x="44" y="258" fill="rgba(255,255,255,0.9)" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="500">{subtitle}</text>
  <text x="44" y="372" fill="rgba(255,255,255,0.75)" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="600">RentMate Verified Student Listing</text>
</svg>
"""
        target.write_text(svg, encoding="utf-8")


def seed_database(db, upload_dir: Path):
    ensure_demo_images(upload_dir)

    if db.query(User).count() > 0:
        return

    # 1. Users (No college/university names hardcoded — generic campus/department labels)
    admin = User(
        full_name="Platform Admin",
        email="admin@rentmate.local",
        phone="9000000001",
        student_id_number="ADMIN-001",
        institution_info="Platform Administration",
        department="Operations & Safety",
        password_hash=hash_password("Admin@123"),
        role="admin",
        account_status="verified",
        email_verified=True,
        phone_verified=True,
        aadhaar_verified=True,
        aadhaar_masked="XXXX-XXXX-0001",
        aadhaar_hash=hashlib.sha256(b"200000000001").hexdigest(),
        aadhaar_verified_at=datetime.utcnow(),
        student_id_status="approved",
        rating_avg=5.0,
        rating_count=1,
    )
    aarav = User(
        full_name="Aarav Sharma",
        email="aarav@student.local",
        phone="9876543210",
        student_id_number="STU-2026-101",
        institution_info="North Campus",
        department="Computer Applications",
        password_hash=hash_password("Student@123"),
        role="student",
        account_status="verified",
        email_verified=True,
        phone_verified=True,
        aadhaar_verified=True,
        aadhaar_masked="XXXX-XXXX-4321",
        aadhaar_hash=hashlib.sha256(b"234567894321").hexdigest(),
        aadhaar_verified_at=datetime.utcnow(),
        student_id_status="approved",
        student_id_doc="/uploads/demo-laptop.svg",
        rating_avg=4.8,
        rating_count=4,
    )
    priya = User(
        full_name="Priya Nair",
        email="priya@student.local",
        phone="9876543211",
        student_id_number="STU-2026-102",
        institution_info="Main Campus",
        department="Media & Design",
        password_hash=hash_password("Student@123"),
        role="student",
        account_status="verified",
        email_verified=True,
        phone_verified=True,
        aadhaar_verified=True,
        aadhaar_masked="XXXX-XXXX-5678",
        aadhaar_hash=hashlib.sha256(b"345678905678").hexdigest(),
        aadhaar_verified_at=datetime.utcnow(),
        student_id_status="approved",
        student_id_doc="/uploads/demo-camera.svg",
        rating_avg=4.9,
        rating_count=3,
    )
    rohan = User(
        full_name="Rohan Verma",
        email="rohan@student.local",
        phone="9876543212",
        student_id_number="STU-2026-103",
        institution_info="South Campus",
        department="Mechanical & Robotics",
        password_hash=hash_password("Student@123"),
        role="student",
        account_status="verified",
        email_verified=True,
        phone_verified=True,
        aadhaar_verified=True,
        aadhaar_masked="XXXX-XXXX-9012",
        aadhaar_hash=hashlib.sha256(b"456789019012").hexdigest(),
        aadhaar_verified_at=datetime.utcnow(),
        student_id_status="approved",
        student_id_doc="/uploads/demo-bicycle.svg",
        rating_avg=4.6,
        rating_count=2,
    )
    sneha = User(
        full_name="Sneha Kulkarni",
        email="sneha@student.local",
        phone="9876543213",
        student_id_number="STU-2026-104",
        institution_info="West Campus",
        department="Electronics",
        password_hash=hash_password("Student@123"),
        role="student",
        account_status="pending_verification",
        email_verified=True,
        phone_verified=True,
        student_id_status="pending",
        student_id_doc="/uploads/demo-phone.svg",
        student_id_notes="Uploaded front side of active student ID card.",
        rating_avg=0.0,
        rating_count=0,
    )
    db.add_all([admin, aarav, priya, rohan, sneha])
    db.flush()

    # 2. Categories
    categories_data = [
        ("Laptops", "laptops", "Ultrabooks, coding laptops, and workstations", "bi-laptop"),
        ("Mobile Phones", "mobile-phones", "Smartphones for testing, travel, or backup", "bi-phone"),
        ("Bicycles", "bicycles", "Campus commute bikes, helmets, and locks", "bi-bicycle"),
        ("Cameras", "cameras", "DSLRs, mirrorless cameras, lenses, and tripods", "bi-camera"),
        ("Books", "books", "Textbooks, exam prep guides, and reference manuals", "bi-book"),
        ("Audio & Lab Gear", "audio-lab-gear", "Microphones, calculators, tablets, and lab tools", "bi-mic"),
        ("Sports & Misc", "sports-misc", "Sports kits, backpacks, and student essentials", "bi-backpack"),
    ]
    cats = {}
    for name, slug, desc, icon in categories_data:
        cat = Category(name=name, slug=slug, description=desc, icon=icon)
        db.add(cat)
        cats[slug] = cat
    db.flush()

    # 3. Items
    items_data = [
        dict(
            owner_id=aarav.id,
            category_id=cats["laptops"].id,
            name="14-inch Coding Ultrabook (16GB RAM / 512GB SSD)",
            description="Lightweight developer laptop ideal for hackathons, project demos, and exam prep. Includes USB-C charger and protective sleeve.",
            daily_price=280.0,
            security_deposit=1500.0,
            condition_status="Like New",
            availability_status="available",
            pickup_location="North Campus Library Lobby",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-laptop.svg"]),
            rating_avg=4.9,
            rating_count=2,
        ),
        dict(
            owner_id=priya.id,
            category_id=cats["cameras"].id,
            name="24MP DSLR Camera + 18-55mm Kit Lens",
            description="Great for student club events, short films, and photography assignments. Comes with 64GB SD card, battery, and padded bag.",
            daily_price=350.0,
            security_deposit=2000.0,
            condition_status="Like New",
            availability_status="available",
            pickup_location="Main Campus Media Desk",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-camera.svg"]),
            rating_avg=5.0,
            rating_count=1,
        ),
        dict(
            owner_id=rohan.id,
            category_id=cats["bicycles"].id,
            name="21-Speed Hybrid Campus Bicycle + U-Lock",
            description="Smooth commuter cycle serviced recently. Includes sturdy U-lock, front LED light, and bell. Perfect for daily hostel-to-lab rides.",
            daily_price=90.0,
            security_deposit=600.0,
            condition_status="Good",
            availability_status="rented",
            pickup_location="South Campus Cycle Stand",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-bicycle.svg"]),
            rating_avg=4.7,
            rating_count=1,
        ),
        dict(
            owner_id=aarav.id,
            category_id=cats["mobile-phones"].id,
            name="5G Android Test Smartphone (128GB)",
            description="Clean unlocked Android phone for mobile app debugging, UI testing, or temporary backup while yours is in repair.",
            daily_price=160.0,
            security_deposit=1000.0,
            condition_status="Good",
            availability_status="available",
            pickup_location="North Campus CS Block",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-phone.svg"]),
            rating_avg=4.5,
            rating_count=1,
        ),
        dict(
            owner_id=priya.id,
            category_id=cats["books"].id,
            name="Data Structures, Algorithms & OS Textbook Bundle",
            description="Set of 3 clean reference textbooks with minimal pencil notes. Ideal for semester exams and interview preparation.",
            daily_price=45.0,
            security_deposit=250.0,
            condition_status="Good",
            availability_status="available",
            pickup_location="Main Campus Reading Hall",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-books.svg"]),
            rating_avg=4.8,
            rating_count=1,
        ),
        dict(
            owner_id=priya.id,
            category_id=cats["audio-lab-gear"].id,
            name="USB Studio Condenser Microphone + Desk Stand",
            description="Plug-and-play USB microphone with pop filter for project presentations, voiceovers, and podcasts.",
            daily_price=120.0,
            security_deposit=500.0,
            condition_status="New",
            availability_status="available",
            pickup_location="Main Campus Media Desk",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-mic.svg"]),
            rating_avg=0.0,
            rating_count=0,
        ),
        dict(
            owner_id=rohan.id,
            category_id=cats["audio-lab-gear"].id,
            name="Programmable Graphing Calculator",
            description="Approved scientific & graphing calculator with fresh batteries and protective slide cover.",
            daily_price=50.0,
            security_deposit=300.0,
            condition_status="Like New",
            availability_status="available",
            pickup_location="South Campus Workshop",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-calc.svg"]),
            rating_avg=0.0,
            rating_count=0,
        ),
        dict(
            owner_id=aarav.id,
            category_id=cats["audio-lab-gear"].id,
            name="Digital Pen Drawing Tablet + Stylus",
            description="Pressure-sensitive graphics tablet for CAD sketches, digital notes, and UI illustration.",
            daily_price=140.0,
            security_deposit=700.0,
            condition_status="Like New",
            availability_status="available",
            pickup_location="North Campus Innovation Hub",
            approval_status="approved",
            approved_at=datetime.utcnow(),
            images_json=json.dumps(["/uploads/demo-tablet.svg"]),
            rating_avg=0.0,
            rating_count=0,
        ),
        dict(
            owner_id=aarav.id,
            category_id=cats["audio-lab-gear"].id,
            name="Portable Mini Projector + HDMI Cable",
            description="Compact 1080p-supported student presentation projector awaiting admin listing approval.",
            daily_price=220.0,
            security_deposit=1200.0,
            condition_status="Like New",
            availability_status="available",
            pickup_location="North Campus Innovation Hub",
            approval_status="pending",
            images_json=json.dumps(["/uploads/demo-camera.svg"]),
            rating_avg=0.0,
            rating_count=0,
        ),
    ]
    seeded_items = [Item(**d) for d in items_data]
    db.add_all(seeded_items)
    db.flush()

    today = date.today()

    # 4. Sample Rentals (1 completed, 1 active due tomorrow for reminder, 1 pending)
    r_completed = RentalRequest(
        item_id=seeded_items[0].id,
        renter_id=priya.id,
        owner_id=aarav.id,
        start_date=today - timedelta(days=10),
        end_date=today - timedelta(days=7),
        days_count=4,
        daily_price_snapshot=280.0,
        total_rental_amount=1120.0,
        security_deposit_amount=1500.0,
        status="completed",
        renter_message="Need a spare laptop for a 4-day project sprint.",
        owner_decision_note="Approved. Pickup at library lobby.",
        agreement_code="RM-AGR-2026-0001",
        renter_agreed=True,
        owner_agreed=True,
        agreed_at=datetime.utcnow() - timedelta(days=10),
        handover_condition_notes="Screen spotless, battery 96%, charger included.",
        handover_recorded_at=datetime.utcnow() - timedelta(days=10),
        return_condition_notes="Returned in exact original condition with charger.",
        return_recorded_at=datetime.utcnow() - timedelta(days=7),
    )
    r_active = RentalRequest(
        item_id=seeded_items[2].id,
        renter_id=aarav.id,
        owner_id=rohan.id,
        start_date=today - timedelta(days=2),
        end_date=today + timedelta(days=1),
        days_count=4,
        daily_price_snapshot=90.0,
        total_rental_amount=360.0,
        security_deposit_amount=600.0,
        status="active",
        renter_message="Commuting between hostels and lab this week.",
        owner_decision_note="Approved! Lock key handed over.",
        agreement_code="RM-AGR-2026-0002",
        renter_agreed=True,
        owner_agreed=True,
        agreed_at=datetime.utcnow() - timedelta(days=2),
        handover_condition_notes="Tires inflated, brakes crisp, U-lock + 2 keys handed over.",
        handover_recorded_at=datetime.utcnow() - timedelta(days=2),
    )
    r_pending = RentalRequest(
        item_id=seeded_items[1].id,
        renter_id=rohan.id,
        owner_id=priya.id,
        start_date=today + timedelta(days=2),
        end_date=today + timedelta(days=4),
        days_count=3,
        daily_price_snapshot=350.0,
        total_rental_amount=1050.0,
        security_deposit_amount=2000.0,
        status="pending",
        renter_message="Covering robotics demo day photos and short video.",
        agreement_code="RM-AGR-2026-0003",
        renter_agreed=True,
        owner_agreed=False,
    )
    db.add_all([r_completed, r_active, r_pending])
    db.flush()

    # 5. Transactions
    db.add_all(
        [
            Transaction(
                rental_id=r_completed.id,
                payer_id=priya.id,
                payee_id=aarav.id,
                txn_type="rental_payment",
                amount=1120.0,
                status="completed",
                reference_code="RM-TXN-1001",
                notes="4-day rental payment for 14-inch Coding Ultrabook",
            ),
            Transaction(
                rental_id=r_completed.id,
                payer_id=priya.id,
                payee_id=None,
                txn_type="deposit_hold",
                amount=1500.0,
                status="refunded",
                reference_code="RM-TXN-1002",
                notes="Security deposit held during rental",
            ),
            Transaction(
                rental_id=r_completed.id,
                payer_id=aarav.id,
                payee_id=priya.id,
                txn_type="deposit_refund",
                amount=1500.0,
                status="completed",
                reference_code="RM-TXN-1003",
                notes="Full security deposit released on clean return",
            ),
            Transaction(
                rental_id=r_active.id,
                payer_id=aarav.id,
                payee_id=rohan.id,
                txn_type="rental_payment",
                amount=360.0,
                status="completed",
                reference_code="RM-TXN-1004",
                notes="4-day rental payment for 21-Speed Hybrid Campus Bicycle",
            ),
            Transaction(
                rental_id=r_active.id,
                payer_id=aarav.id,
                payee_id=None,
                txn_type="deposit_hold",
                amount=600.0,
                status="held",
                reference_code="RM-TXN-1005",
                notes="Security deposit held until return inspection",
            ),
        ]
    )

    # 6. Reviews (two-way on completed rental)
    db.add_all(
        [
            Review(
                rental_id=r_completed.id,
                item_id=seeded_items[0].id,
                reviewer_id=priya.id,
                target_user_id=aarav.id,
                review_type="renter_to_item",
                rating=5,
                comment="Super fast laptop, clean condition, and smooth pickup!",
            ),
            Review(
                rental_id=r_completed.id,
                item_id=seeded_items[0].id,
                reviewer_id=aarav.id,
                target_user_id=priya.id,
                review_type="owner_to_renter",
                rating=5,
                comment="Returned on time and well cared for. Great renter!",
            ),
        ]
    )

    # 7. Messages
    db.add_all(
        [
            Message(
                item_id=seeded_items[1].id,
                rental_id=r_pending.id,
                sender_id=rohan.id,
                receiver_id=priya.id,
                body="Hi Priya! Does the DSLR include a tripod or extra battery for the robotics showcase?",
                is_read=False,
            ),
            Message(
                item_id=seeded_items[2].id,
                rental_id=r_active.id,
                sender_id=rohan.id,
                receiver_id=aarav.id,
                body="Just a reminder: cycle stand locks close at 8 PM tomorrow for return.",
                is_read=True,
            ),
        ]
    )

    # 8. Notifications
    db.add_all(
        [
            Notification(
                user_id=aarav.id,
                kind="return_reminder",
                title="Upcoming Return Reminder",
                body="21-Speed Hybrid Campus Bicycle is due for return tomorrow.",
                link="/rentals",
            ),
            Notification(
                user_id=priya.id,
                kind="rental_update",
                title="New Rental Request Received",
                body="Rohan Verma requested to rent 24MP DSLR Camera + 18-55mm Kit Lens.",
                link="/rentals",
            ),
            Notification(
                user_id=sneha.id,
                kind="verification",
                title="Student ID Under Review",
                body="Your Student ID submission is awaiting admin verification.",
                link="/verification",
            ),
        ]
    )

    # 9. Sample Report for Admin queue
    db.add(
        Report(
            reporter_id=rohan.id,
            target_type="item",
            target_user_id=aarav.id,
            target_item_id=seeded_items[3].id,
            reason="Clarify accessory details",
            details="Listing photo looks generic; suggested owner add charger specs in description.",
            status="open",
        )
    )

    db.commit()
