import hashlib
import json
import os
import random
import re
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path

from flask import Flask, g, jsonify, request, send_from_directory
from flask_cors import CORS
from sqlalchemy import func, or_, text
from sqlalchemy.orm import scoped_session, sessionmaker
from werkzeug.utils import secure_filename

from auth import (
    admin_required,
    create_token,
    hash_password,
    load_user_from_header,
    login_required,
    verified_required,
    verify_password,
)
from config import Config
from models import (
    Base,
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
    make_engine,
)
from seed import ensure_demo_images, seed_database

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "gif", "svg", "pdf"}


def slugify(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", text.strip().lower()).strip("-")
    return s or f"cat-{uuid.uuid4().hex[:6]}"


def parse_date(value: str):
    return datetime.strptime(value, "%Y-%m-%d").date()


def _ensure_schema_columns(engine):
    """Add newer columns safely to existing SQLite databases."""
    if not str(engine.url).startswith("sqlite"):
        return
    with engine.begin() as conn:
        user_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
        user_alters = [
            ("aadhaar_masked", "VARCHAR(20) DEFAULT ''"),
            ("aadhaar_hash", "VARCHAR(64)"),
            ("aadhaar_verified", "BOOLEAN NOT NULL DEFAULT 0"),
            ("aadhaar_doc", "TEXT DEFAULT ''"),
            ("aadhaar_otp", "VARCHAR(16) DEFAULT ''"),
            ("aadhaar_otp_expires_at", "DATETIME"),
            ("aadhaar_verified_at", "DATETIME"),
            ("reset_code", "VARCHAR(32) DEFAULT ''"),
            ("reset_code_expires_at", "DATETIME"),
        ]
        for col_name, col_def in user_alters:
            if col_name not in user_cols:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}"))
        conn.execute(
            text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_aadhaar_hash ON users (aadhaar_hash)")
        )

        item_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(items)"))}
        item_alters = [
            ("approval_status", "VARCHAR(32) NOT NULL DEFAULT 'approved'"),
            ("approval_note", "TEXT DEFAULT ''"),
            ("approved_at", "DATETIME"),
        ]
        for col_name, col_def in item_alters:
            if col_name not in item_cols:
                conn.execute(text(f"ALTER TABLE items ADD COLUMN {col_name} {col_def}"))


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    CORS(app, resources={r"/api/*": {"origins": "*"}, r"/uploads/*": {"origins": "*"}})

    upload_dir = Path(app.config["UPLOAD_FOLDER"])
    upload_dir.mkdir(parents=True, exist_ok=True)

    engine = make_engine(app.config["DATABASE_URL"])
    Base.metadata.create_all(engine)
    _ensure_schema_columns(engine)
    session_factory = scoped_session(sessionmaker(bind=engine, autoflush=False))

    # Seed initial demo data if database is empty (skip only if explicitly disabled)
    if app.config.get("SEED_ON_STARTUP", True):
        seed_session = session_factory()
        try:
            seed_database(seed_session, upload_dir)
        finally:
            seed_session.close()

    @app.before_request
    def open_db_session():
        g.db = session_factory()

    @app.teardown_request
    def close_db_session(exception=None):
        db = g.pop("db", None)
        if db is not None:
            if exception:
                db.rollback()
            db.close()
        session_factory.remove()

    def notify(user_id: int, kind: str, title: str, body: str, link: str = ""):
        g.db.add(
            Notification(
                user_id=user_id,
                kind=kind,
                title=title,
                body=body,
                link=link,
            )
        )

    def recompute_item_rating(item_id: int):
        rows = (
            g.db.query(Review.rating)
            .filter(Review.item_id == item_id, Review.review_type == "renter_to_item")
            .all()
        )
        item = g.db.get(Item, item_id)
        if item:
            item.rating_count = len(rows)
            item.rating_avg = round(sum(r[0] for r in rows) / len(rows), 2) if rows else 0.0

    def recompute_user_rating(user_id: int):
        rows = (
            g.db.query(Review.rating)
            .filter(Review.target_user_id == user_id)
            .all()
        )
        user = g.db.get(User, user_id)
        if user:
            user.rating_count = len(rows)
            user.rating_avg = round(sum(r[0] for r in rows) / len(rows), 2) if rows else 0.0

    def sync_return_reminders(user: User):
        today = date.today()
        soon = today + timedelta(days=1)
        active_rentals = (
            g.db.query(RentalRequest)
            .filter(
                RentalRequest.renter_id == user.id,
                RentalRequest.status == "active",
                RentalRequest.end_date <= soon,
            )
            .all()
        )
        for rental in active_rentals:
            if rental.end_date < today:
                title = f"Overdue Return: {rental.item.name if rental.item else 'Item'}"
                body = f"Agreement {rental.agreement_code} was due on {rental.end_date.isoformat()}. Please return immediately."
            elif rental.end_date == today:
                title = f"Return Due Today: {rental.item.name if rental.item else 'Item'}"
                body = f"Agreement {rental.agreement_code} is due back today ({rental.end_date.isoformat()})."
            else:
                title = f"Return Due Tomorrow: {rental.item.name if rental.item else 'Item'}"
                body = f"Reminder for {rental.agreement_code}: due on {rental.end_date.isoformat()}."

            exists = (
                g.db.query(Notification)
                .filter(
                    Notification.user_id == user.id,
                    Notification.kind == "return_reminder",
                    Notification.title == title,
                )
                .first()
            )
            if not exists:
                notify(user.id, "return_reminder", title, body, "/rentals")
        g.db.commit()

    # -------------------- Health & Static Uploads --------------------

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "RentMate API"})

    @app.get("/uploads/<path:filename>")
    def serve_upload(filename):
        target = upload_dir / filename
        if not target.exists() and filename.startswith("demo-"):
            ensure_demo_images(upload_dir)
        return send_from_directory(upload_dir, filename)

    @app.post("/api/uploads")
    @login_required
    def upload_file():
        if "file" not in request.files:
            return jsonify({"error": "No file provided"}), 400
        file = request.files["file"]
        if not file or not file.filename:
            return jsonify({"error": "Empty filename"}), 400
        ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
        if ext not in ALLOWED_EXTENSIONS:
            return jsonify({"error": f"Unsupported file type '.{ext}'"}), 400
        safe_name = f"{uuid.uuid4().hex[:12]}_{secure_filename(file.filename)}"
        file.save(upload_dir / safe_name)
        return jsonify({"url": f"/uploads/{safe_name}", "filename": safe_name}), 201

    # -------------------- Auth & Profile --------------------

    @app.post("/api/auth/register")
    def register():
        data = request.get_json(silent=True) or {}
        full_name = (data.get("full_name") or "").strip()
        email = (data.get("email") or "").strip().lower()
        phone = re.sub(r"\s+", "", (data.get("phone") or "").strip())
        student_id_number = (data.get("student_id_number") or "").strip().upper()
        institution_info = (data.get("institution_info") or "").strip()
        department = (data.get("department") or "").strip()
        password = data.get("password") or ""

        if not all([full_name, email, phone, student_id_number, password]):
            return jsonify(
                {"error": "Full name, email, phone, student ID number, and password are required."}
            ), 400
        if len(password) < 6:
            return jsonify({"error": "Password must be at least 6 characters."}), 400

        # Duplicate detection for email, phone, and Student ID
        if g.db.query(User).filter(func.lower(User.email) == email).first():
            return jsonify({"error": "An account with this email already exists."}), 409
        if g.db.query(User).filter(User.phone == phone).first():
            return jsonify({"error": "An account with this mobile number already exists."}), 409
        if (
            g.db.query(User)
            .filter(func.upper(User.student_id_number) == student_id_number)
            .first()
        ):
            return jsonify({"error": "This Student ID number is already registered."}), 409

        user = User(
            full_name=full_name,
            email=email,
            phone=phone,
            student_id_number=student_id_number,
            institution_info=institution_info,
            department=department,
            password_hash=hash_password(password),
            role="student",
            account_status="pending_verification",
        )
        g.db.add(user)
        g.db.flush()
        notify(
            user.id,
            "verification",
            "Complete Student Verification",
            "Verify your mobile OTP, email code, Aadhaar card OTP, and Student ID to unlock renting and listing.",
            "/verification",
        )
        g.db.commit()

        token = create_token(user.id, user.role)
        return jsonify({"token": token, "user": user.to_private_dict()}), 201

    @app.post("/api/auth/login")
    def login():
        data = request.get_json(silent=True) or {}
        identifier = (data.get("email") or data.get("identifier") or "").strip()
        password = data.get("password") or ""

        if not identifier or not password:
            return jsonify({"error": "Email/phone/ID and password are required."}), 400

        user = (
            g.db.query(User)
            .filter(
                or_(
                    func.lower(User.email) == identifier.lower(),
                    User.phone == identifier,
                    func.upper(User.student_id_number) == identifier.upper(),
                )
            )
            .first()
        )
        if not user or not verify_password(user.password_hash, password):
            return jsonify({"error": "Invalid credentials."}), 401
        if user.account_status in ("suspended", "deactivated"):
            return jsonify({"error": f"Account is {user.account_status}. Please contact admin."}), 403

        token = create_token(user.id, user.role)
        return jsonify({"token": token, "user": user.to_private_dict()})

    @app.get("/api/auth/me")
    @login_required
    def me():
        return jsonify({"user": g.current_user.to_private_dict()})

    @app.put("/api/auth/me")
    @login_required
    def update_profile():
        data = request.get_json(silent=True) or {}
        user = g.current_user
        if "full_name" in data and data["full_name"].strip():
            user.full_name = data["full_name"].strip()
        if "institution_info" in data:
            user.institution_info = (data["institution_info"] or "").strip()
        if "department" in data:
            user.department = (data["department"] or "").strip()
        g.db.commit()
        return jsonify({"user": user.to_private_dict()})

    @app.post("/api/auth/forgot-password")
    def forgot_password():
        data = request.get_json(silent=True) or {}
        identifier = (data.get("identifier") or data.get("email") or "").strip()
        if not identifier:
            return jsonify({"error": "Enter your registered email, mobile number, or Student ID."}), 400
        user = (
            g.db.query(User)
            .filter(
                or_(
                    func.lower(User.email) == identifier.lower(),
                    User.phone == identifier,
                    func.upper(User.student_id_number) == identifier.upper(),
                )
            )
            .first()
        )
        if not user:
            return jsonify({"error": "No account found matching that email, mobile, or Student ID."}), 404
        code = f"{random.randint(100000, 999999)}"
        user.reset_code = code
        user.reset_code_expires_at = datetime.utcnow() + timedelta(minutes=15)
        g.db.commit()
        return jsonify(
            {
                "message": f"Password reset OTP sent to {user.email} and {user.phone}.",
                "demo_reset_code": code,
                "email": user.email,
                "phone": user.phone,
                "expires_in_minutes": 15,
            }
        )

    @app.post("/api/auth/reset-password")
    def reset_password():
        data = request.get_json(silent=True) or {}
        identifier = (data.get("identifier") or data.get("email") or "").strip()
        code = (data.get("code") or "").strip()
        new_password = data.get("new_password") or ""
        if not identifier or not code or len(new_password) < 6:
            return jsonify({"error": "Identifier, reset code, and new password (min 6 chars) are required."}), 400
        user = (
            g.db.query(User)
            .filter(
                or_(
                    func.lower(User.email) == identifier.lower(),
                    User.phone == identifier,
                    func.upper(User.student_id_number) == identifier.upper(),
                )
            )
            .first()
        )
        if (
            not user
            or not user.reset_code
            or not user.reset_code_expires_at
            or datetime.utcnow() > user.reset_code_expires_at
            or code != user.reset_code
        ):
            return jsonify({"error": "Invalid or expired password reset OTP."}), 400
        user.password_hash = hash_password(new_password)
        user.reset_code = ""
        user.reset_code_expires_at = None
        g.db.commit()
        return jsonify({"message": "Password reset successfully. You can now sign in."})

    @app.post("/api/auth/change-password")
    @login_required
    def change_password():
        data = request.get_json(silent=True) or {}
        current_password = data.get("current_password") or ""
        new_password = data.get("new_password") or ""
        if not verify_password(g.current_user.password_hash, current_password):
            return jsonify({"error": "Current password is incorrect."}), 400
        if len(new_password) < 6:
            return jsonify({"error": "New password must be at least 6 characters."}), 400
        g.current_user.password_hash = hash_password(new_password)
        g.db.commit()
        return jsonify({"message": "Password updated successfully."})

    # -------------------- Verification (OTP, Email, Aadhaar, Student ID) --------------------

    def maybe_auto_verify_user(user: User):
        if (
            user.phone_verified
            and user.email_verified
            and user.aadhaar_verified
            and user.student_id_status == "approved"
        ):
            user.account_status = "verified"

    @app.post("/api/verification/send-phone-otp")
    @login_required
    def send_phone_otp():
        user = g.current_user
        otp = f"{random.randint(100000, 999999)}"
        user.phone_otp = otp
        user.otp_expires_at = datetime.utcnow() + timedelta(minutes=10)
        g.db.commit()
        return jsonify(
            {
                "message": f"OTP sent to {user.phone}.",
                "demo_otp": otp,
                "expires_in_minutes": 10,
            }
        )

    @app.post("/api/verification/verify-phone-otp")
    @login_required
    def verify_phone_otp():
        user = g.current_user
        data = request.get_json(silent=True) or {}
        otp = (data.get("otp") or "").strip()
        if not user.phone_otp or not user.otp_expires_at or datetime.utcnow() > user.otp_expires_at:
            return jsonify({"error": "OTP expired or not requested. Please request a new OTP."}), 400
        if otp != user.phone_otp:
            return jsonify({"error": "Invalid OTP code."}), 400
        user.phone_verified = True
        user.phone_otp = ""
        maybe_auto_verify_user(user)
        g.db.commit()
        return jsonify({"message": "Mobile number verified.", "user": user.to_private_dict()})

    @app.post("/api/verification/send-email-code")
    @login_required
    def send_email_code():
        user = g.current_user
        code = uuid.uuid4().hex[:6].upper()
        user.email_code = code
        g.db.commit()
        return jsonify(
            {
                "message": f"Verification code sent to {user.email}.",
                "demo_code": code,
            }
        )

    @app.post("/api/verification/verify-email-code")
    @login_required
    def verify_email_code():
        user = g.current_user
        data = request.get_json(silent=True) or {}
        code = (data.get("code") or "").strip().upper()
        if not user.email_code or code != user.email_code:
            return jsonify({"error": "Invalid email verification code."}), 400
        user.email_verified = True
        user.email_code = ""
        maybe_auto_verify_user(user)
        g.db.commit()
        return jsonify({"message": "Email verified.", "user": user.to_private_dict()})

    @app.post("/api/verification/send-aadhaar-otp")
    @login_required
    def send_aadhaar_otp():
        user = g.current_user
        data = request.get_json(silent=True) or {}
        raw_num = re.sub(r"[\s-]+", "", (data.get("aadhaar_number") or "").strip())
        doc_url = (data.get("aadhaar_doc") or "").strip()

        if not re.fullmatch(r"[2-9]\d{11}", raw_num) or len(set(raw_num)) == 1:
            return (
                jsonify(
                    {
                        "error": "Enter a valid 12-digit Aadhaar number (starts with 2-9, not all identical digits)."
                    }
                ),
                400,
            )

        aadhaar_hash = hashlib.sha256(raw_num.encode("utf-8")).hexdigest()
        existing = (
            g.db.query(User)
            .filter(User.aadhaar_hash == aadhaar_hash, User.id != user.id)
            .first()
        )
        if existing:
            return (
                jsonify({"error": "This Aadhaar number is already linked to another account."}),
                409,
            )

        otp = f"{random.randint(100000, 999999)}"
        user.aadhaar_masked = f"XXXX-XXXX-{raw_num[-4:]}"
        user.aadhaar_hash = aadhaar_hash
        if doc_url:
            user.aadhaar_doc = doc_url
        user.aadhaar_otp = otp
        user.aadhaar_otp_expires_at = datetime.utcnow() + timedelta(minutes=10)
        g.db.commit()
        return jsonify(
            {
                "message": f"Aadhaar OTP sent to mobile linked with {user.aadhaar_masked}.",
                "aadhaar_masked": user.aadhaar_masked,
                "demo_otp": otp,
                "expires_in_minutes": 10,
                "user": user.to_private_dict(),
            }
        )

    @app.post("/api/verification/verify-aadhaar-otp")
    @login_required
    def verify_aadhaar_otp():
        user = g.current_user
        data = request.get_json(silent=True) or {}
        otp = (data.get("otp") or "").strip()
        if (
            not user.aadhaar_otp
            or not user.aadhaar_otp_expires_at
            or datetime.utcnow() > user.aadhaar_otp_expires_at
        ):
            return (
                jsonify(
                    {"error": "Aadhaar OTP expired or not requested. Please request a new OTP."}
                ),
                400,
            )
        if otp != user.aadhaar_otp:
            return jsonify({"error": "Invalid Aadhaar OTP code."}), 400

        user.aadhaar_verified = True
        user.aadhaar_otp = ""
        user.aadhaar_verified_at = datetime.utcnow()
        maybe_auto_verify_user(user)
        notify(
            user.id,
            "verification",
            "Aadhaar Card Authenticated",
            f"Aadhaar {user.aadhaar_masked} verified successfully via OTP.",
            "/verification",
        )
        g.db.commit()
        return jsonify(
            {
                "message": "Aadhaar card authenticated successfully.",
                "user": user.to_private_dict(),
            }
        )

    @app.post("/api/verification/submit-student-id")
    @login_required
    def submit_student_id():
        user = g.current_user
        data = request.get_json(silent=True) or {}
        doc_url = (data.get("student_id_doc") or "").strip()
        notes = (data.get("student_id_notes") or "").strip()
        institution_info = (data.get("institution_info") or "").strip()
        department = (data.get("department") or "").strip()
        if not doc_url and not notes:
            return jsonify({"error": "Provide a Student ID document upload or verification note."}), 400

        if institution_info:
            user.institution_info = institution_info
        if department:
            user.department = department
        user.student_id_doc = doc_url or user.student_id_doc
        user.student_id_notes = notes
        user.student_id_status = "pending"
        g.db.commit()
        return jsonify({"message": "Student ID submitted for admin review.", "user": user.to_private_dict()})

    # -------------------- Categories --------------------

    @app.get("/api/categories")
    def list_categories():
        cats = g.db.query(Category).order_by(Category.name.asc()).all()
        counts = dict(
            g.db.query(Item.category_id, func.count(Item.id))
            .filter(Item.availability_status != "removed", Item.approval_status == "approved")
            .group_by(Item.category_id)
            .all()
        )
        result = []
        for cat in cats:
            d = cat.to_dict()
            d["item_count"] = counts.get(cat.id, 0)
            result.append(d)
        return jsonify({"categories": result})

    @app.post("/api/categories")
    @admin_required
    def create_category():
        data = request.get_json(silent=True) or {}
        name = (data.get("name") or "").strip()
        description = (data.get("description") or "").strip()
        icon = (data.get("icon") or "bi-box-seam").strip()
        if not name:
            return jsonify({"error": "Category name is required."}), 400
        slug = slugify(name)
        if g.db.query(Category).filter(or_(Category.name == name, Category.slug == slug)).first():
            return jsonify({"error": "Category already exists."}), 409
        cat = Category(name=name, slug=slug, description=description, icon=icon)
        g.db.add(cat)
        g.db.commit()
        return jsonify({"category": cat.to_dict()}), 201

    @app.put("/api/categories/<int:cat_id>")
    @admin_required
    def update_category(cat_id):
        cat = g.db.get(Category, cat_id)
        if not cat:
            return jsonify({"error": "Category not found."}), 404
        data = request.get_json(silent=True) or {}
        if data.get("name"):
            cat.name = data["name"].strip()
            cat.slug = slugify(cat.name)
        if "description" in data:
            cat.description = (data["description"] or "").strip()
        if data.get("icon"):
            cat.icon = data["icon"].strip()
        g.db.commit()
        return jsonify({"category": cat.to_dict()})

    @app.delete("/api/categories/<int:cat_id>")
    @admin_required
    def delete_category(cat_id):
        cat = g.db.get(Category, cat_id)
        if not cat:
            return jsonify({"error": "Category not found."}), 404
        if g.db.query(Item).filter(Item.category_id == cat_id, Item.availability_status != "removed").count() > 0:
            return jsonify({"error": "Cannot delete category with active listings."}), 400
        g.db.delete(cat)
        g.db.commit()
        return jsonify({"message": "Category deleted."})

    # -------------------- Items (Listings, Search, Browse) --------------------

    @app.get("/api/items")
    def list_items():
        q = (request.args.get("q") or "").strip().lower()
        category_id = request.args.get("category_id", type=int)
        availability = (request.args.get("availability") or "").strip()
        condition = (request.args.get("condition") or "").strip()
        min_price = request.args.get("min_price", type=float)
        max_price = request.args.get("max_price", type=float)
        owner_id = request.args.get("owner_id", type=int)
        sort = request.args.get("sort") or "newest"

        query = g.db.query(Item).filter(Item.availability_status != "removed")
        current = load_user_from_header()
        if owner_id:
            query = query.filter(Item.owner_id == owner_id)
            if not current or (current.id != owner_id and current.role != "admin"):
                query = query.filter(Item.approval_status == "approved")
        elif not current or current.role != "admin":
            query = query.filter(Item.approval_status == "approved")
        if q:
            like = f"%{q}%"
            query = query.filter(
                or_(func.lower(Item.name).like(like), func.lower(Item.description).like(like))
            )
        if category_id:
            query = query.filter(Item.category_id == category_id)
        if availability:
            query = query.filter(Item.availability_status == availability)
        if condition:
            query = query.filter(Item.condition_status == condition)
        if min_price is not None:
            query = query.filter(Item.daily_price >= min_price)
        if max_price is not None:
            query = query.filter(Item.daily_price <= max_price)

        if sort == "price_asc":
            query = query.order_by(Item.daily_price.asc())
        elif sort == "price_desc":
            query = query.order_by(Item.daily_price.desc())
        elif sort == "rating":
            query = query.order_by(Item.rating_avg.desc(), Item.rating_count.desc())
        else:
            query = query.order_by(Item.created_at.desc())

        items = query.all()
        return jsonify({"items": [i.to_dict() for i in items]})

    @app.get("/api/items/<int:item_id>")
    def get_item(item_id):
        item = g.db.get(Item, item_id)
        if not item or item.availability_status == "removed":
            return jsonify({"error": "Item not found."}), 404
        current = load_user_from_header()
        if item.approval_status != "approved" and (
            not current or (current.id != item.owner_id and current.role != "admin")
        ):
            return jsonify({"error": "Item is pending admin approval."}), 404
        reviews = (
            g.db.query(Review)
            .filter(Review.item_id == item_id, Review.review_type == "renter_to_item")
            .order_by(Review.created_at.desc())
            .all()
        )
        booked_ranges = (
            g.db.query(RentalRequest.start_date, RentalRequest.end_date, RentalRequest.status)
            .filter(
                RentalRequest.item_id == item_id,
                RentalRequest.status.in_(["accepted", "active"]),
            )
            .all()
        )
        return jsonify(
            {
                "item": item.to_dict(),
                "reviews": [r.to_dict() for r in reviews],
                "booked_ranges": [
                    {
                        "start_date": s.isoformat(),
                        "end_date": e.isoformat(),
                        "status": st,
                    }
                    for s, e, st in booked_ranges
                ],
            }
        )

    @app.post("/api/items")
    @verified_required
    def create_item():
        data = request.get_json(silent=True) or {}
        name = (data.get("name") or "").strip()
        description = (data.get("description") or "").strip()
        category_id = data.get("category_id")
        daily_price = data.get("daily_price")
        security_deposit = data.get("security_deposit", 0)
        condition_status = data.get("condition_status") or "Good"
        pickup_location = (data.get("pickup_location") or "").strip()
        images = data.get("images") or []

        if not name or not description or not category_id or daily_price is None:
            return jsonify({"error": "Name, description, category, and daily price are required."}), 400
        try:
            daily_price = float(daily_price)
            security_deposit = float(security_deposit or 0)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid price or deposit value."}), 400
        if daily_price <= 0 or security_deposit < 0:
            return jsonify({"error": "Daily price must be positive and deposit non-negative."}), 400
        if not g.db.get(Category, int(category_id)):
            return jsonify({"error": "Selected category does not exist."}), 404
        if isinstance(images, str):
            images = [images] if images.strip() else []
        if not images:
            images = ["/uploads/demo-laptop.svg"]

        is_admin = g.current_user.role == "admin"
        item = Item(
            owner_id=g.current_user.id,
            category_id=int(category_id),
            name=name,
            description=description,
            daily_price=daily_price,
            security_deposit=security_deposit,
            condition_status=condition_status,
            availability_status="available",
            approval_status="approved" if is_admin else "pending",
            approved_at=datetime.utcnow() if is_admin else None,
            pickup_location=pickup_location or g.current_user.institution_info or "Campus Pickup Point",
            images_json=json.dumps(images),
        )
        g.db.add(item)
        g.db.flush()
        if not is_admin:
            notify(
                g.current_user.id,
                "system",
                "Listing Submitted for Admin Approval",
                f"Your item '{item.name}' was submitted and will appear publicly once confirmed by an admin.",
                "/listings",
            )
        g.db.commit()
        return jsonify({"item": item.to_dict()}), 201

    @app.put("/api/items/<int:item_id>")
    @verified_required
    def update_item(item_id):
        item = g.db.get(Item, item_id)
        if not item or item.availability_status == "removed":
            return jsonify({"error": "Item not found."}), 404
        if item.owner_id != g.current_user.id and g.current_user.role != "admin":
            return jsonify({"error": "Only the item owner can edit this listing."}), 403

        data = request.get_json(silent=True) or {}
        for field in ("name", "description", "condition_status", "availability_status", "pickup_location"):
            if field in data and data[field] is not None:
                setattr(item, field, str(data[field]).strip())
        if "category_id" in data and data["category_id"]:
            item.category_id = int(data["category_id"])
        if "daily_price" in data and data["daily_price"] is not None:
            item.daily_price = float(data["daily_price"])
        if "security_deposit" in data and data["security_deposit"] is not None:
            item.security_deposit = float(data["security_deposit"])
        if "images" in data and isinstance(data["images"], list) and data["images"]:
            item.images_json = json.dumps(data["images"])
        g.db.commit()
        return jsonify({"item": item.to_dict()})

    @app.delete("/api/items/<int:item_id>")
    @verified_required
    def delete_item(item_id):
        item = g.db.get(Item, item_id)
        if not item or item.availability_status == "removed":
            return jsonify({"error": "Item not found."}), 404
        if item.owner_id != g.current_user.id and g.current_user.role != "admin":
            return jsonify({"error": "Only the item owner or admin can remove this listing."}), 403
        active = (
            g.db.query(RentalRequest)
            .filter(RentalRequest.item_id == item_id, RentalRequest.status.in_(["accepted", "active"]))
            .count()
        )
        if active > 0:
            return jsonify({"error": "Cannot remove listing while it has an accepted or active rental."}), 400
        item.availability_status = "removed"
        g.db.commit()
        return jsonify({"message": "Listing removed."})

    # -------------------- Rentals & Digital Agreements --------------------

    @app.get("/api/rentals")
    @login_required
    def list_my_rentals():
        role_filter = request.args.get("role")  # renter | owner | all
        uid = g.current_user.id
        query = g.db.query(RentalRequest)
        if role_filter == "renter":
            query = query.filter(RentalRequest.renter_id == uid)
        elif role_filter == "owner":
            query = query.filter(RentalRequest.owner_id == uid)
        else:
            query = query.filter(or_(RentalRequest.renter_id == uid, RentalRequest.owner_id == uid))
        rentals = query.order_by(RentalRequest.created_at.desc()).all()
        return jsonify({"rentals": [r.to_dict() for r in rentals]})

    @app.get("/api/rentals/<int:rental_id>")
    @login_required
    def get_rental_detail(rental_id):
        rental = g.db.get(RentalRequest, rental_id)
        if not rental:
            return jsonify({"error": "Rental request not found."}), 404
        uid = g.current_user.id
        if g.current_user.role != "admin" and uid not in (rental.renter_id, rental.owner_id):
            return jsonify({"error": "Access denied."}), 403
        txns = (
            g.db.query(Transaction)
            .filter(Transaction.rental_id == rental_id)
            .order_by(Transaction.created_at.asc())
            .all()
        )
        reviews = g.db.query(Review).filter(Review.rental_id == rental_id).all()
        disputes = g.db.query(Dispute).filter(Dispute.rental_id == rental_id).all()
        return jsonify(
            {
                "rental": rental.to_dict(),
                "transactions": [t.to_dict() for t in txns],
                "reviews": [rv.to_dict() for rv in reviews],
                "disputes": [d.to_dict() for d in disputes],
            }
        )

    @app.post("/api/rentals")
    @verified_required
    def create_rental_request():
        data = request.get_json(silent=True) or {}
        item_id = data.get("item_id")
        start_str = data.get("start_date")
        end_str = data.get("end_date")
        renter_message = (data.get("renter_message") or "").strip()
        renter_agreed = bool(data.get("renter_agreed"))

        if not item_id or not start_str or not end_str:
            return jsonify({"error": "Item, start date, and end date are required."}), 400
        if not renter_agreed:
            return jsonify({"error": "You must accept the Digital Rental Agreement terms."}), 400

        item = g.db.get(Item, int(item_id))
        if not item or item.availability_status == "removed":
            return jsonify({"error": "Item not found."}), 404
        if item.approval_status != "approved":
            return jsonify({"error": "This item is awaiting admin approval and cannot be booked yet."}), 400
        if item.owner_id == g.current_user.id:
            return jsonify({"error": "You cannot rent your own listed item."}), 400
        if item.availability_status == "unavailable":
            return jsonify({"error": "This item is currently unavailable."}), 400

        try:
            start_d = parse_date(start_str)
            end_d = parse_date(end_str)
        except ValueError:
            return jsonify({"error": "Invalid date format. Use YYYY-MM-DD."}), 400

        if start_d < date.today():
            return jsonify({"error": "Start date cannot be in the past."}), 400
        if end_d < start_d:
            return jsonify({"error": "End date must be on or after start date."}), 400

        overlap = (
            g.db.query(RentalRequest)
            .filter(
                RentalRequest.item_id == item.id,
                RentalRequest.status.in_(["accepted", "active"]),
                RentalRequest.start_date <= end_d,
                RentalRequest.end_date >= start_d,
            )
            .first()
        )
        if overlap:
            return jsonify(
                {
                    "error": f"Item is already booked from {overlap.start_date.isoformat()} to {overlap.end_date.isoformat()}."
                }
            ), 409

        days_count = (end_d - start_d).days + 1
        total_rental_amount = round(days_count * float(item.daily_price), 2)
        agreement_code = f"RM-AGR-{datetime.utcnow().strftime('%Y')}-{uuid.uuid4().hex[:6].upper()}"

        rental = RentalRequest(
            item_id=item.id,
            renter_id=g.current_user.id,
            owner_id=item.owner_id,
            start_date=start_d,
            end_date=end_d,
            days_count=days_count,
            daily_price_snapshot=item.daily_price,
            total_rental_amount=total_rental_amount,
            security_deposit_amount=item.security_deposit,
            status="pending",
            renter_message=renter_message,
            agreement_code=agreement_code,
            renter_agreed=True,
            owner_agreed=False,
        )
        g.db.add(rental)
        g.db.flush()

        notify(
            item.owner_id,
            "rental_update",
            "New Rental Request",
            f"{g.current_user.full_name} requested '{item.name}' ({start_d} to {end_d}).",
            "/rentals",
        )
        g.db.commit()
        return jsonify({"rental": rental.to_dict()}), 201

    @app.post("/api/rentals/<int:rental_id>/decision")
    @verified_required
    def decide_rental(rental_id):
        rental = g.db.get(RentalRequest, rental_id)
        if not rental:
            return jsonify({"error": "Rental request not found."}), 404
        if rental.owner_id != g.current_user.id:
            return jsonify({"error": "Only the item owner can accept or reject this request."}), 403
        if rental.status != "pending":
            return jsonify({"error": f"Cannot decide on a rental with status '{rental.status}'."}), 400

        data = request.get_json(silent=True) or {}
        decision = (data.get("decision") or "").lower()
        note = (data.get("note") or "").strip()

        if decision not in ("accept", "reject"):
            return jsonify({"error": "Decision must be 'accept' or 'reject'."}), 400

        rental.owner_decision_note = note
        if decision == "reject":
            rental.status = "rejected"
            notify(
                rental.renter_id,
                "rental_update",
                "Rental Request Declined",
                f"Your request for '{rental.item.name}' was declined.",
                "/rentals",
            )
            g.db.commit()
            return jsonify({"rental": rental.to_dict()})

        # Verify no overlapping accepted/active rental appeared in the meantime
        overlap = (
            g.db.query(RentalRequest)
            .filter(
                RentalRequest.item_id == rental.item_id,
                RentalRequest.id != rental.id,
                RentalRequest.status.in_(["accepted", "active"]),
                RentalRequest.start_date <= rental.end_date,
                RentalRequest.end_date >= rental.start_date,
            )
            .first()
        )
        if overlap:
            return jsonify({"error": "Dates conflict with another accepted rental."}), 409

        rental.status = "accepted"
        rental.owner_agreed = True
        rental.agreed_at = datetime.utcnow()

        # Record payment and deposit hold transactions
        g.db.add(
            Transaction(
                rental_id=rental.id,
                payer_id=rental.renter_id,
                payee_id=rental.owner_id,
                txn_type="rental_payment",
                amount=rental.total_rental_amount,
                status="completed",
                reference_code=f"RM-TXN-{uuid.uuid4().hex[:8].upper()}",
                notes=f"Rental payment for {rental.agreement_code}",
            )
        )
        if rental.security_deposit_amount > 0:
            g.db.add(
                Transaction(
                    rental_id=rental.id,
                    payer_id=rental.renter_id,
                    payee_id=None,
                    txn_type="deposit_hold",
                    amount=rental.security_deposit_amount,
                    status="held",
                    reference_code=f"RM-TXN-{uuid.uuid4().hex[:8].upper()}",
                    notes=f"Security deposit held for {rental.agreement_code}",
                )
            )

        notify(
            rental.renter_id,
            "rental_update",
            "Rental Request Accepted",
            f"Agreement {rental.agreement_code} is confirmed for '{rental.item.name}'.",
            "/rentals",
        )
        g.db.commit()
        return jsonify({"rental": rental.to_dict()})

    @app.post("/api/rentals/<int:rental_id>/cancel")
    @login_required
    def cancel_rental(rental_id):
        rental = g.db.get(RentalRequest, rental_id)
        if not rental:
            return jsonify({"error": "Rental not found."}), 404
        if rental.renter_id != g.current_user.id:
            return jsonify({"error": "Only the renter can cancel this request."}), 403
        if rental.status not in ("pending", "accepted"):
            return jsonify({"error": "Only pending or accepted requests can be cancelled."}), 400

        was_accepted = rental.status == "accepted"
        rental.status = "cancelled"
        if was_accepted:
            held_txns = (
                g.db.query(Transaction)
                .filter(Transaction.rental_id == rental.id, Transaction.status == "held")
                .all()
            )
            for t in held_txns:
                t.status = "refunded"
            if rental.security_deposit_amount > 0:
                g.db.add(
                    Transaction(
                        rental_id=rental.id,
                        payer_id=rental.owner_id,
                        payee_id=rental.renter_id,
                        txn_type="deposit_refund",
                        amount=rental.security_deposit_amount,
                        status="completed",
                        reference_code=f"RM-TXN-{uuid.uuid4().hex[:8].upper()}",
                        notes=f"Deposit refunded after cancellation ({rental.agreement_code})",
                    )
                )
        notify(
            rental.owner_id,
            "rental_update",
            "Rental Request Cancelled",
            f"{g.current_user.full_name} cancelled request {rental.agreement_code}.",
            "/rentals",
        )
        g.db.commit()
        return jsonify({"rental": rental.to_dict()})

    @app.post("/api/rentals/<int:rental_id>/handover")
    @verified_required
    def record_handover(rental_id):
        rental = g.db.get(RentalRequest, rental_id)
        if not rental:
            return jsonify({"error": "Rental not found."}), 404
        if rental.owner_id != g.current_user.id:
            return jsonify({"error": "Only the owner can record item handover."}), 403
        if rental.status != "accepted":
            return jsonify({"error": "Handover is only valid for accepted rentals."}), 400

        data = request.get_json(silent=True) or {}
        notes = (data.get("condition_notes") or "").strip()
        if not notes:
            return jsonify({"error": "Please record pre-rental item condition notes."}), 400

        rental.handover_condition_notes = notes
        rental.handover_recorded_at = datetime.utcnow()
        rental.status = "active"
        if rental.item:
            rental.item.availability_status = "rented"

        notify(
            rental.renter_id,
            "rental_update",
            "Item Handed Over",
            f"'{rental.item.name}' handover recorded. Return due by {rental.end_date.isoformat()}.",
            "/rentals",
        )
        g.db.commit()
        return jsonify({"rental": rental.to_dict()})

    @app.post("/api/rentals/<int:rental_id>/return")
    @verified_required
    def record_return(rental_id):
        rental = g.db.get(RentalRequest, rental_id)
        if not rental:
            return jsonify({"error": "Rental not found."}), 404
        if rental.owner_id != g.current_user.id:
            return jsonify({"error": "Only the owner can record item return."}), 403
        if rental.status != "active":
            return jsonify({"error": "Return can only be recorded for active rentals."}), 400

        data = request.get_json(silent=True) or {}
        notes = (data.get("condition_notes") or "").strip()
        deduction = float(data.get("deduction_amount") or 0.0)
        if not notes:
            return jsonify({"error": "Please record post-rental condition notes."}), 400
        if deduction < 0 or deduction > rental.security_deposit_amount:
            return jsonify(
                {"error": "Deduction must be between 0 and the held security deposit amount."}
            ), 400

        rental.return_condition_notes = notes
        rental.return_recorded_at = datetime.utcnow()
        rental.status = "completed"
        if rental.item:
            rental.item.availability_status = "available"

        held_deposit = (
            g.db.query(Transaction)
            .filter(
                Transaction.rental_id == rental.id,
                Transaction.txn_type == "deposit_hold",
                Transaction.status == "held",
            )
            .first()
        )
        if held_deposit:
            held_deposit.status = "deducted" if deduction > 0 else "refunded"

        if deduction > 0:
            g.db.add(
                Transaction(
                    rental_id=rental.id,
                    payer_id=rental.renter_id,
                    payee_id=rental.owner_id,
                    txn_type="damage_deduction",
                    amount=deduction,
                    status="completed",
                    reference_code=f"RM-TXN-{uuid.uuid4().hex[:8].upper()}",
                    notes=f"Return condition deduction ({rental.agreement_code}): {notes[:120]}",
                )
            )
        refund_amt = round(float(rental.security_deposit_amount) - deduction, 2)
        if refund_amt > 0:
            g.db.add(
                Transaction(
                    rental_id=rental.id,
                    payer_id=rental.owner_id,
                    payee_id=rental.renter_id,
                    txn_type="deposit_refund",
                    amount=refund_amt,
                    status="completed",
                    reference_code=f"RM-TXN-{uuid.uuid4().hex[:8].upper()}",
                    notes=f"Security deposit released ({rental.agreement_code})",
                )
            )

        notify(
            rental.renter_id,
            "rental_update",
            "Rental Completed",
            f"Return recorded for '{rental.item.name}'. Deposit refunded: {refund_amt:.2f}.",
            "/rentals",
        )
        g.db.commit()
        return jsonify({"rental": rental.to_dict()})

    # -------------------- Messaging --------------------

    @app.get("/api/messages")
    @login_required
    def list_messages():
        uid = g.current_user.id
        peer_id = request.args.get("peer_id", type=int)
        msgs = (
            g.db.query(Message)
            .filter(or_(Message.sender_id == uid, Message.receiver_id == uid))
            .order_by(Message.created_at.asc())
            .all()
        )

        # Build conversation summary per peer
        threads = {}
        for m in msgs:
            other_id = m.receiver_id if m.sender_id == uid else m.sender_id
            other_user = m.receiver if m.sender_id == uid else m.sender
            if other_id not in threads:
                threads[other_id] = {
                    "peer": other_user.to_public_dict() if other_user else {"id": other_id, "full_name": "Student"},
                    "last_message": m.body,
                    "last_at": m.created_at.isoformat() if m.created_at else None,
                    "unread_count": 0,
                }
            threads[other_id]["last_message"] = m.body
            threads[other_id]["last_at"] = m.created_at.isoformat() if m.created_at else None
            if m.receiver_id == uid and not m.is_read:
                threads[other_id]["unread_count"] += 1

        active_messages = []
        if peer_id:
            for m in msgs:
                if {m.sender_id, m.receiver_id} == {uid, peer_id}:
                    if m.receiver_id == uid and not m.is_read:
                        m.is_read = True
                    active_messages.append(m.to_dict())
            g.db.commit()

        return jsonify(
            {
                "threads": sorted(threads.values(), key=lambda t: t["last_at"] or "", reverse=True),
                "messages": active_messages,
            }
        )

    @app.post("/api/messages")
    @login_required
    def send_message():
        data = request.get_json(silent=True) or {}
        receiver_id = data.get("receiver_id")
        body = (data.get("body") or "").strip()
        item_id = data.get("item_id")
        rental_id = data.get("rental_id")

        if not receiver_id or not body:
            return jsonify({"error": "Recipient and message body are required."}), 400
        if int(receiver_id) == g.current_user.id:
            return jsonify({"error": "Cannot send messages to yourself."}), 400
        if not g.db.get(User, int(receiver_id)):
            return jsonify({"error": "Recipient user not found."}), 404

        msg = Message(
            sender_id=g.current_user.id,
            receiver_id=int(receiver_id),
            item_id=int(item_id) if item_id else None,
            rental_id=int(rental_id) if rental_id else None,
            body=body,
        )
        g.db.add(msg)
        notify(
            int(receiver_id),
            "message",
            f"New Message from {g.current_user.full_name}",
            body[:120],
            "/messages",
        )
        g.db.commit()
        return jsonify({"message": msg.to_dict()}), 201

    # -------------------- Two-Way Reviews --------------------

    @app.post("/api/reviews")
    @login_required
    def create_review():
        data = request.get_json(silent=True) or {}
        rental_id = data.get("rental_id")
        rating = data.get("rating")
        comment = (data.get("comment") or "").strip()

        if not rental_id or rating is None:
            return jsonify({"error": "Rental ID and rating (1-5) are required."}), 400
        rating = int(rating)
        if rating < 1 or rating > 5:
            return jsonify({"error": "Rating must be between 1 and 5."}), 400

        rental = g.db.get(RentalRequest, int(rental_id))
        if not rental:
            return jsonify({"error": "Rental not found."}), 404
        if rental.status not in ("returned", "completed", "disputed"):
            return jsonify({"error": "Reviews can only be submitted after rental completion."}), 400

        uid = g.current_user.id
        if uid == rental.renter_id:
            review_type = "renter_to_item"
            target_user_id = rental.owner_id
        elif uid == rental.owner_id:
            review_type = "owner_to_renter"
            target_user_id = rental.renter_id
        else:
            return jsonify({"error": "Only the renter or owner can review this rental."}), 403

        existing = (
            g.db.query(Review)
            .filter(Review.rental_id == rental.id, Review.reviewer_id == uid)
            .first()
        )
        if existing:
            return jsonify({"error": "You have already reviewed this rental."}), 409

        rev = Review(
            rental_id=rental.id,
            item_id=rental.item_id,
            reviewer_id=uid,
            target_user_id=target_user_id,
            review_type=review_type,
            rating=rating,
            comment=comment,
        )
        g.db.add(rev)
        g.db.flush()

        if review_type == "renter_to_item":
            recompute_item_rating(rental.item_id)
        recompute_user_rating(target_user_id)
        g.db.commit()
        return jsonify({"review": rev.to_dict()}), 201

    # -------------------- Disputes & Reports --------------------

    @app.get("/api/disputes")
    @login_required
    def list_my_disputes():
        uid = g.current_user.id
        disputes = (
            g.db.query(Dispute)
            .filter(or_(Dispute.reporter_id == uid, Dispute.against_user_id == uid))
            .order_by(Dispute.created_at.desc())
            .all()
        )
        return jsonify({"disputes": [d.to_dict() for d in disputes]})

    @app.post("/api/disputes")
    @login_required
    def create_dispute():
        data = request.get_json(silent=True) or {}
        rental_id = data.get("rental_id")
        issue_type = (data.get("issue_type") or "damage").strip()
        description = (data.get("description") or "").strip()
        claimed_amount = float(data.get("claimed_amount") or 0.0)

        if not rental_id or not description:
            return jsonify({"error": "Rental ID and issue description are required."}), 400

        rental = g.db.get(RentalRequest, int(rental_id))
        if not rental:
            return jsonify({"error": "Rental not found."}), 404
        uid = g.current_user.id
        if uid not in (rental.renter_id, rental.owner_id):
            return jsonify({"error": "Only rental participants can raise a dispute."}), 403

        against_user_id = rental.owner_id if uid == rental.renter_id else rental.renter_id
        dispute = Dispute(
            rental_id=rental.id,
            reporter_id=uid,
            against_user_id=against_user_id,
            issue_type=issue_type,
            description=description,
            claimed_amount=max(0.0, claimed_amount),
            status="open",
        )
        rental.status = "disputed"
        g.db.add(dispute)
        notify(
            against_user_id,
            "dispute",
            "Dispute Raised on Rental",
            f"A {issue_type.replace('_', ' ')} dispute was opened for {rental.agreement_code}.",
            "/rentals",
        )
        g.db.commit()
        return jsonify({"dispute": dispute.to_dict()}), 201

    @app.post("/api/reports")
    @login_required
    def create_report():
        data = request.get_json(silent=True) or {}
        target_type = (data.get("target_type") or "").strip()
        target_user_id = data.get("target_user_id")
        target_item_id = data.get("target_item_id")
        reason = (data.get("reason") or "").strip()
        details = (data.get("details") or "").strip()

        if target_type not in ("user", "item") or not reason or not details:
            return jsonify({"error": "Target type, reason, and details are required."}), 400

        if target_type == "item" and target_item_id:
            item = g.db.get(Item, int(target_item_id))
            if item and not target_user_id:
                target_user_id = item.owner_id

        report = Report(
            reporter_id=g.current_user.id,
            target_type=target_type,
            target_user_id=int(target_user_id) if target_user_id else None,
            target_item_id=int(target_item_id) if target_item_id else None,
            reason=reason,
            details=details,
            status="open",
        )
        g.db.add(report)
        g.db.commit()
        return jsonify({"report": report.to_dict()}), 201

    # -------------------- Notifications & Transactions --------------------

    @app.get("/api/notifications")
    @login_required
    def list_notifications():
        sync_return_reminders(g.current_user)
        notifs = (
            g.db.query(Notification)
            .filter(Notification.user_id == g.current_user.id)
            .order_by(Notification.created_at.desc())
            .limit(40)
            .all()
        )
        unread = sum(1 for n in notifs if not n.is_read)
        return jsonify({"notifications": [n.to_dict() for n in notifs], "unread_count": unread})

    @app.post("/api/notifications/read-all")
    @login_required
    def mark_notifications_read():
        g.db.query(Notification).filter(
            Notification.user_id == g.current_user.id, Notification.is_read == False
        ).update({"is_read": True})
        g.db.commit()
        return jsonify({"message": "Notifications marked as read."})

    @app.get("/api/transactions")
    @login_required
    def list_my_transactions():
        uid = g.current_user.id
        txns = (
            g.db.query(Transaction)
            .filter(or_(Transaction.payer_id == uid, Transaction.payee_id == uid))
            .order_by(Transaction.created_at.desc())
            .all()
        )
        return jsonify({"transactions": [t.to_dict() for t in txns]})

    # -------------------- Admin Management --------------------

    @app.get("/api/admin/overview")
    @admin_required
    def admin_overview():
        users_total = g.db.query(User).filter(User.role == "student").count()
        users_verified = (
            g.db.query(User)
            .filter(User.role == "student", User.account_status == "verified")
            .count()
        )
        aadhaar_verified_users = (
            g.db.query(User)
            .filter(User.role == "student", User.aadhaar_verified == True)
            .count()
        )
        pending_verifications = (
            g.db.query(User).filter(User.student_id_status == "pending").count()
        )
        items_active = (
            g.db.query(Item)
            .filter(Item.availability_status != "removed", Item.approval_status == "approved")
            .count()
        )
        pending_item_approvals = (
            g.db.query(Item)
            .filter(Item.availability_status != "removed", Item.approval_status == "pending")
            .count()
        )
        rentals_total = g.db.query(RentalRequest).count()
        rentals_active = (
            g.db.query(RentalRequest).filter(RentalRequest.status == "active").count()
        )
        open_disputes = (
            g.db.query(Dispute).filter(Dispute.status.in_(["open", "under_review"])).count()
        )
        open_reports = (
            g.db.query(Report).filter(Report.status.in_(["open", "reviewing"])).count()
        )
        total_volume = (
            g.db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
            .filter(Transaction.txn_type == "rental_payment")
            .scalar()
        )
        held_deposits = (
            g.db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
            .filter(Transaction.txn_type == "deposit_hold", Transaction.status == "held")
            .scalar()
        )

        # Visualization breakdowns
        rental_rows = (
            g.db.query(RentalRequest.status, func.count(RentalRequest.id))
            .group_by(RentalRequest.status)
            .all()
        )
        rental_breakdown = {st: cnt for st, cnt in rental_rows}

        cat_rows = (
            g.db.query(Category.name, func.count(Item.id))
            .outerjoin(
                Item,
                (Item.category_id == Category.id) & (Item.availability_status != "removed"),
            )
            .group_by(Category.id, Category.name)
            .order_by(Category.name.asc())
            .all()
        )
        category_breakdown = [{"name": name, "count": cnt} for name, cnt in cat_rows]

        return jsonify(
            {
                "metrics": {
                    "users_total": users_total,
                    "users_verified": users_verified,
                    "aadhaar_verified_users": aadhaar_verified_users,
                    "pending_verifications": pending_verifications,
                    "items_active": items_active,
                    "pending_item_approvals": pending_item_approvals,
                    "rentals_total": rentals_total,
                    "rentals_active": rentals_active,
                    "open_disputes": open_disputes,
                    "open_reports": open_reports,
                    "total_rental_volume": round(float(total_volume or 0), 2),
                    "held_deposits": round(float(held_deposits or 0), 2),
                },
                "charts": {
                    "rental_breakdown": rental_breakdown,
                    "category_breakdown": category_breakdown,
                    "verification_funnel": {
                        "total_students": users_total,
                        "email_verified": g.db.query(User)
                        .filter(User.role == "student", User.email_verified == True)
                        .count(),
                        "phone_verified": g.db.query(User)
                        .filter(User.role == "student", User.phone_verified == True)
                        .count(),
                        "aadhaar_verified": aadhaar_verified_users,
                        "fully_verified": users_verified,
                    },
                },
            }
        )

    @app.get("/api/admin/users")
    @admin_required
    def admin_list_users():
        users = g.db.query(User).order_by(User.created_at.desc()).all()
        return jsonify({"users": [u.to_private_dict() for u in users]})

    @app.get("/api/admin/users/<int:user_id>")
    @admin_required
    def admin_get_user_detail(user_id):
        user = g.db.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found."}), 404
        user_items = (
            g.db.query(Item)
            .filter(Item.owner_id == user_id, Item.availability_status != "removed")
            .order_by(Item.created_at.desc())
            .all()
        )
        user_rentals = (
            g.db.query(RentalRequest)
            .filter(or_(RentalRequest.renter_id == user_id, RentalRequest.owner_id == user_id))
            .order_by(RentalRequest.created_at.desc())
            .all()
        )
        user_txns = (
            g.db.query(Transaction)
            .filter(or_(Transaction.payer_id == user_id, Transaction.payee_id == user_id))
            .order_by(Transaction.created_at.desc())
            .limit(25)
            .all()
        )
        user_disputes = (
            g.db.query(Dispute)
            .filter(or_(Dispute.reporter_id == user_id, Dispute.against_user_id == user_id))
            .order_by(Dispute.created_at.desc())
            .all()
        )
        return jsonify(
            {
                "user": user.to_private_dict(),
                "items": [i.to_dict() for i in user_items],
                "rentals": [r.to_dict() for r in user_rentals],
                "transactions": [t.to_dict() for t in user_txns],
                "disputes": [d.to_dict() for d in user_disputes],
            }
        )

    @app.patch("/api/admin/users/<int:user_id>")
    @admin_required
    def admin_update_user(user_id):
        user = g.db.get(User, user_id)
        if not user:
            return jsonify({"error": "User not found."}), 404
        data = request.get_json(silent=True) or {}
        action = data.get("action")
        note = (data.get("note") or "").strip()

        if action == "approve_id":
            user.student_id_status = "approved"
            user.email_verified = True
            user.phone_verified = True
            if user.aadhaar_verified:
                user.account_status = "verified"
            if note:
                user.student_id_notes = note
            notify(
                user.id,
                "verification",
                "Student ID Approved",
                (
                    "Your student account is now verified. You can list and rent items!"
                    if user.account_status == "verified"
                    else "Student ID approved! Complete Aadhaar Card OTP verification to unlock renting and listing."
                ),
                "/browse" if user.account_status == "verified" else "/verification",
            )
        elif action == "reject_id":
            user.student_id_status = "rejected"
            user.account_status = "pending_verification"
            user.student_id_notes = note or "Student ID submission rejected. Please re-upload a clear ID."
            notify(
                user.id,
                "verification",
                "Student ID Verification Rejected",
                user.student_id_notes,
                "/verification",
            )
        elif action == "suspend":
            if user.role == "admin":
                return jsonify({"error": "Cannot suspend an admin account."}), 400
            user.account_status = "suspended"
            user.violation_count += 1
        elif action == "deactivate":
            if user.role == "admin":
                return jsonify({"error": "Cannot deactivate an admin account."}), 400
            user.account_status = "deactivated"
        elif action == "activate":
            user.account_status = (
                "verified"
                if (
                    user.phone_verified
                    and user.email_verified
                    and user.aadhaar_verified
                    and user.student_id_status == "approved"
                )
                else "pending_verification"
            )
        else:
            return jsonify({"error": "Invalid user action."}), 400

        g.db.commit()
        return jsonify({"user": user.to_private_dict()})

    @app.get("/api/admin/items")
    @admin_required
    def admin_list_items():
        items = g.db.query(Item).order_by(Item.created_at.desc()).all()
        return jsonify({"items": [i.to_dict() for i in items]})

    @app.patch("/api/admin/items/<int:item_id>")
    @admin_required
    def admin_update_item(item_id):
        item = g.db.get(Item, item_id)
        if not item:
            return jsonify({"error": "Item not found."}), 404
        data = request.get_json(silent=True) or {}
        action = data.get("action")
        note = (data.get("note") or "").strip()
        if action == "approve":
            item.approval_status = "approved"
            item.approval_note = note or "Approved for student marketplace"
            item.approved_at = datetime.utcnow()
            if item.availability_status == "removed":
                item.availability_status = "available"
            notify(
                item.owner_id,
                "system",
                "Rental Listing Approved",
                f"Your rental listing '{item.name}' has been confirmed and approved by Admin! Students can now rent it.",
                "/listings",
            )
        elif action == "reject":
            item.approval_status = "rejected"
            item.approval_note = note or "Listing did not meet platform guidelines."
            notify(
                item.owner_id,
                "system",
                "Rental Listing Rejected",
                f"Your listing '{item.name}' was rejected by Admin: {item.approval_note}",
                "/listings",
            )
        elif action == "remove":
            item.availability_status = "removed"
            notify(
                item.owner_id,
                "system",
                "Listing Removed by Admin",
                f"Your listing '{item.name}' was removed by platform moderation.",
                "/listings",
            )
        elif action == "restore":
            item.availability_status = "available"
        else:
            return jsonify({"error": "Invalid item action."}), 400
        g.db.commit()
        return jsonify({"item": item.to_dict()})

    @app.get("/api/admin/rentals")
    @admin_required
    def admin_list_rentals():
        rentals = g.db.query(RentalRequest).order_by(RentalRequest.created_at.desc()).all()
        txns = g.db.query(Transaction).order_by(Transaction.created_at.desc()).limit(100).all()
        return jsonify(
            {
                "rentals": [r.to_dict() for r in rentals],
                "transactions": [t.to_dict() for t in txns],
            }
        )

    @app.get("/api/admin/disputes")
    @admin_required
    def admin_list_disputes():
        disputes = g.db.query(Dispute).order_by(Dispute.created_at.desc()).all()
        return jsonify({"disputes": [d.to_dict() for d in disputes]})

    @app.patch("/api/admin/disputes/<int:dispute_id>")
    @admin_required
    def admin_resolve_dispute(dispute_id):
        dispute = g.db.get(Dispute, dispute_id)
        if not dispute:
            return jsonify({"error": "Dispute not found."}), 404
        data = request.get_json(silent=True) or {}
        status = data.get("status") or "resolved"
        resolution_note = (data.get("resolution_note") or "").strip()
        deduction = float(data.get("resolved_deduction") or 0.0)
        penalize_user = bool(data.get("penalize_user"))

        dispute.status = status
        dispute.resolution_note = resolution_note
        dispute.resolved_deduction = max(0.0, deduction)
        dispute.resolved_by = g.current_user.id
        dispute.resolved_at = datetime.utcnow()

        rental = dispute.rental
        if rental:
            rental.status = "completed"
            if rental.item and rental.item.availability_status == "rented":
                rental.item.availability_status = "available"
            if deduction > 0:
                g.db.add(
                    Transaction(
                        rental_id=rental.id,
                        payer_id=rental.renter_id,
                        payee_id=rental.owner_id,
                        txn_type="damage_deduction",
                        amount=deduction,
                        status="completed",
                        reference_code=f"RM-TXN-{uuid.uuid4().hex[:8].upper()}",
                        notes=f"Admin dispute resolution deduction ({rental.agreement_code})",
                    )
                )

        if penalize_user and dispute.against_user:
            dispute.against_user.violation_count += 1
            if dispute.against_user.violation_count >= 3:
                dispute.against_user.account_status = "suspended"

        notify(
            dispute.reporter_id,
            "dispute",
            "Dispute Updated",
            f"Dispute #{dispute.id} marked '{status}'. {resolution_note}",
            "/rentals",
        )
        g.db.commit()
        return jsonify({"dispute": dispute.to_dict()})

    @app.get("/api/admin/reports")
    @admin_required
    def admin_list_reports():
        reports = g.db.query(Report).order_by(Report.created_at.desc()).all()
        return jsonify({"reports": [r.to_dict() for r in reports]})

    @app.patch("/api/admin/reports/<int:report_id>")
    @admin_required
    def admin_review_report(report_id):
        report = g.db.get(Report, report_id)
        if not report:
            return jsonify({"error": "Report not found."}), 404
        data = request.get_json(silent=True) or {}
        status = data.get("status") or "action_taken"
        note = (data.get("admin_action_note") or "").strip()
        remove_item = bool(data.get("remove_item"))
        suspend_user = bool(data.get("suspend_user"))

        report.status = status
        report.admin_action_note = note
        report.reviewed_by = g.current_user.id
        report.reviewed_at = datetime.utcnow()

        if remove_item and report.target_item:
            report.target_item.availability_status = "removed"
        if suspend_user and report.target_user and report.target_user.role != "admin":
            report.target_user.violation_count += 1
            report.target_user.account_status = "suspended"

        g.db.commit()
        return jsonify({"report": report.to_dict()})

    # Optional production static serving when running locally without a separate frontend server
    dist_dir = Path(__file__).resolve().parent.parent / "frontend" / "dist"
    if dist_dir.exists() and not os.environ.get("VERCEL"):

        @app.get("/")
        def serve_index():
            return send_from_directory(dist_dir, "index.html")

        @app.get("/<path:path>")
        def serve_spa(path):
            candidate = dist_dir / path
            if candidate.is_file():
                return send_from_directory(dist_dir, path)
            return send_from_directory(dist_dir, "index.html")

    return app


if __name__ == "__main__":
    app = create_app()
    port = int(os.environ.get("PORT", 5000))
    app.run(host="127.0.0.1", port=port, debug=True)
