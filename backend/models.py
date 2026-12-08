import json
from datetime import datetime, date
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import declarative_base, relationship, scoped_session, sessionmaker

Base = declarative_base()


def make_engine(database_url: str):
    connect_args = {}
    if database_url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}
    return create_engine(database_url, connect_args=connect_args, future=True)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(160), nullable=False, unique=True, index=True)
    phone = Column(String(24), nullable=False, unique=True, index=True)
    student_id_number = Column(String(64), nullable=False, unique=True, index=True)
    institution_info = Column(String(160), default="")
    department = Column(String(120), default="")
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="student")  # student | admin
    account_status = Column(
        String(32), nullable=False, default="pending_verification"
    )  # pending_verification | verified | suspended | deactivated
    email_verified = Column(Boolean, nullable=False, default=False)
    phone_verified = Column(Boolean, nullable=False, default=False)
    aadhaar_masked = Column(String(20), default="")
    aadhaar_hash = Column(String(64), nullable=True, unique=True, index=True)
    aadhaar_verified = Column(Boolean, nullable=False, default=False)
    aadhaar_doc = Column(Text, default="")
    aadhaar_otp = Column(String(16), default="")
    aadhaar_otp_expires_at = Column(DateTime, nullable=True)
    aadhaar_verified_at = Column(DateTime, nullable=True)
    reset_code = Column(String(32), default="")
    reset_code_expires_at = Column(DateTime, nullable=True)
    student_id_status = Column(
        String(32), nullable=False, default="not_submitted"
    )  # not_submitted | pending | approved | rejected
    student_id_doc = Column(Text, default="")
    student_id_notes = Column(String(255), default="")
    email_code = Column(String(32), default="")
    phone_otp = Column(String(16), default="")
    otp_expires_at = Column(DateTime, nullable=True)
    violation_count = Column(Integer, nullable=False, default=0)
    rating_avg = Column(Float, nullable=False, default=0.0)
    rating_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    items = relationship("Item", back_populates="owner", cascade="all, delete-orphan")

    def to_public_dict(self):
        return {
            "id": self.id,
            "full_name": self.full_name,
            "institution_info": self.institution_info,
            "department": self.department,
            "role": self.role,
            "account_status": self.account_status,
            "email_verified": self.email_verified,
            "phone_verified": self.phone_verified,
            "aadhaar_verified": self.aadhaar_verified,
            "student_id_status": self.student_id_status,
            "rating_avg": round(self.rating_avg or 0.0, 2),
            "rating_count": self.rating_count or 0,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def to_private_dict(self):
        data = self.to_public_dict()
        data.update(
            {
                "email": self.email,
                "phone": self.phone,
                "student_id_number": self.student_id_number,
                "student_id_doc": self.student_id_doc,
                "student_id_notes": self.student_id_notes,
                "aadhaar_masked": self.aadhaar_masked,
                "aadhaar_doc": self.aadhaar_doc,
                "aadhaar_verified_at": (
                    self.aadhaar_verified_at.isoformat() if self.aadhaar_verified_at else None
                ),
                "violation_count": self.violation_count,
            }
        )
        return data


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(80), nullable=False, unique=True)
    slug = Column(String(80), nullable=False, unique=True)
    description = Column(String(255), default="")
    icon = Column(String(64), default="bi-box-seam")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    items = relationship("Item", back_populates="category")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "icon": self.icon,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False)
    name = Column(String(140), nullable=False)
    description = Column(Text, nullable=False)
    daily_price = Column(Float, nullable=False)
    security_deposit = Column(Float, nullable=False, default=0.0)
    condition_status = Column(String(32), nullable=False, default="Good")
    availability_status = Column(String(32), nullable=False, default="available")
    approval_status = Column(String(32), nullable=False, default="pending")  # pending | approved | rejected
    approval_note = Column(Text, default="")
    approved_at = Column(DateTime, nullable=True)
    pickup_location = Column(String(160), default="")
    images_json = Column(Text, nullable=False, default="[]")
    rating_avg = Column(Float, nullable=False, default=0.0)
    rating_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    owner = relationship("User", back_populates="items")
    category = relationship("Category", back_populates="items")

    def get_images(self):
        try:
            imgs = json.loads(self.images_json or "[]")
            return imgs if isinstance(imgs, list) else []
        except Exception:
            return []

    def to_dict(self):
        return {
            "id": self.id,
            "owner_id": self.owner_id,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else None,
            "category_icon": self.category.icon if self.category else "bi-box-seam",
            "name": self.name,
            "description": self.description,
            "daily_price": round(float(self.daily_price), 2),
            "security_deposit": round(float(self.security_deposit or 0), 2),
            "condition_status": self.condition_status,
            "availability_status": self.availability_status,
            "approval_status": self.approval_status,
            "approval_note": self.approval_note,
            "approved_at": self.approved_at.isoformat() if self.approved_at else None,
            "pickup_location": self.pickup_location,
            "images": self.get_images(),
            "rating_avg": round(self.rating_avg or 0.0, 2),
            "rating_count": self.rating_count or 0,
            "owner": self.owner.to_public_dict() if self.owner else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class RentalRequest(Base):
    __tablename__ = "rental_requests"

    id = Column(Integer, primary_key=True, autoincrement=True)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    renter_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    days_count = Column(Integer, nullable=False)
    daily_price_snapshot = Column(Float, nullable=False)
    total_rental_amount = Column(Float, nullable=False)
    security_deposit_amount = Column(Float, nullable=False)
    status = Column(String(32), nullable=False, default="pending")
    renter_message = Column(Text, default="")
    owner_decision_note = Column(Text, default="")
    agreement_code = Column(String(40), nullable=False, unique=True)
    renter_agreed = Column(Boolean, nullable=False, default=False)
    owner_agreed = Column(Boolean, nullable=False, default=False)
    agreed_at = Column(DateTime, nullable=True)
    handover_condition_notes = Column(Text, default="")
    handover_recorded_at = Column(DateTime, nullable=True)
    return_condition_notes = Column(Text, default="")
    return_recorded_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    item = relationship("Item")
    renter = relationship("User", foreign_keys=[renter_id])
    owner = relationship("User", foreign_keys=[owner_id])

    def to_dict(self):
        today = date.today()
        days_remaining = (self.end_date - today).days if self.end_date else 0
        return {
            "id": self.id,
            "item_id": self.item_id,
            "item": self.item.to_dict() if self.item else None,
            "renter_id": self.renter_id,
            "renter": self.renter.to_public_dict() if self.renter else None,
            "owner_id": self.owner_id,
            "owner": self.owner.to_public_dict() if self.owner else None,
            "start_date": self.start_date.isoformat() if self.start_date else None,
            "end_date": self.end_date.isoformat() if self.end_date else None,
            "days_count": self.days_count,
            "days_remaining": days_remaining,
            "is_overdue": self.status == "active" and self.end_date < today,
            "daily_price_snapshot": round(float(self.daily_price_snapshot), 2),
            "total_rental_amount": round(float(self.total_rental_amount), 2),
            "security_deposit_amount": round(float(self.security_deposit_amount), 2),
            "status": self.status,
            "renter_message": self.renter_message,
            "owner_decision_note": self.owner_decision_note,
            "agreement_code": self.agreement_code,
            "renter_agreed": self.renter_agreed,
            "owner_agreed": self.owner_agreed,
            "agreed_at": self.agreed_at.isoformat() if self.agreed_at else None,
            "handover_condition_notes": self.handover_condition_notes,
            "handover_recorded_at": (
                self.handover_recorded_at.isoformat() if self.handover_recorded_at else None
            ),
            "return_condition_notes": self.return_condition_notes,
            "return_recorded_at": (
                self.return_recorded_at.isoformat() if self.return_recorded_at else None
            ),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    rental_id = Column(Integer, ForeignKey("rental_requests.id", ondelete="CASCADE"), nullable=False)
    payer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    payee_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    txn_type = Column(String(32), nullable=False)
    amount = Column(Float, nullable=False)
    status = Column(String(32), nullable=False, default="completed")
    reference_code = Column(String(48), nullable=False, unique=True)
    notes = Column(String(255), default="")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    payer = relationship("User", foreign_keys=[payer_id])
    payee = relationship("User", foreign_keys=[payee_id])
    rental = relationship("RentalRequest")

    def to_dict(self):
        return {
            "id": self.id,
            "rental_id": self.rental_id,
            "agreement_code": self.rental.agreement_code if self.rental else None,
            "item_name": self.rental.item.name if self.rental and self.rental.item else None,
            "payer_id": self.payer_id,
            "payer_name": self.payer.full_name if self.payer else None,
            "payee_id": self.payee_id,
            "payee_name": self.payee.full_name if self.payee else "Platform Escrow",
            "txn_type": self.txn_type,
            "amount": round(float(self.amount), 2),
            "status": self.status,
            "reference_code": self.reference_code,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="SET NULL"), nullable=True)
    rental_id = Column(Integer, ForeignKey("rental_requests.id", ondelete="SET NULL"), nullable=True)
    sender_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    receiver_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    body = Column(Text, nullable=False)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    sender = relationship("User", foreign_keys=[sender_id])
    receiver = relationship("User", foreign_keys=[receiver_id])
    item = relationship("Item")

    def to_dict(self):
        return {
            "id": self.id,
            "item_id": self.item_id,
            "item_name": self.item.name if self.item else None,
            "rental_id": self.rental_id,
            "sender_id": self.sender_id,
            "sender_name": self.sender.full_name if self.sender else None,
            "receiver_id": self.receiver_id,
            "receiver_name": self.receiver.full_name if self.receiver else None,
            "body": self.body,
            "is_read": self.is_read,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, autoincrement=True)
    rental_id = Column(Integer, ForeignKey("rental_requests.id", ondelete="CASCADE"), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    reviewer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    target_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    review_type = Column(String(32), nullable=False)  # renter_to_item | owner_to_renter
    rating = Column(Integer, nullable=False)
    comment = Column(Text, default="")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    reviewer = relationship("User", foreign_keys=[reviewer_id])
    target_user = relationship("User", foreign_keys=[target_user_id])

    def to_dict(self):
        return {
            "id": self.id,
            "rental_id": self.rental_id,
            "item_id": self.item_id,
            "reviewer_id": self.reviewer_id,
            "reviewer_name": self.reviewer.full_name if self.reviewer else None,
            "target_user_id": self.target_user_id,
            "target_user_name": self.target_user.full_name if self.target_user else None,
            "review_type": self.review_type,
            "rating": self.rating,
            "comment": self.comment,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Dispute(Base):
    __tablename__ = "disputes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    rental_id = Column(Integer, ForeignKey("rental_requests.id", ondelete="CASCADE"), nullable=False)
    reporter_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    against_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    issue_type = Column(String(32), nullable=False)
    description = Column(Text, nullable=False)
    claimed_amount = Column(Float, nullable=False, default=0.0)
    status = Column(String(32), nullable=False, default="open")
    resolution_note = Column(Text, default="")
    resolved_deduction = Column(Float, nullable=False, default=0.0)
    resolved_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)

    rental = relationship("RentalRequest")
    reporter = relationship("User", foreign_keys=[reporter_id])
    against_user = relationship("User", foreign_keys=[against_user_id])

    def to_dict(self):
        return {
            "id": self.id,
            "rental_id": self.rental_id,
            "agreement_code": self.rental.agreement_code if self.rental else None,
            "item_name": self.rental.item.name if self.rental and self.rental.item else None,
            "reporter_id": self.reporter_id,
            "reporter_name": self.reporter.full_name if self.reporter else None,
            "against_user_id": self.against_user_id,
            "against_user_name": self.against_user.full_name if self.against_user else None,
            "issue_type": self.issue_type,
            "description": self.description,
            "claimed_amount": round(float(self.claimed_amount or 0), 2),
            "status": self.status,
            "resolution_note": self.resolution_note,
            "resolved_deduction": round(float(self.resolved_deduction or 0), 2),
            "resolved_by": self.resolved_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "resolved_at": self.resolved_at.isoformat() if self.resolved_at else None,
        }


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    reporter_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    target_type = Column(String(20), nullable=False)  # user | item
    target_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    target_item_id = Column(Integer, ForeignKey("items.id", ondelete="SET NULL"), nullable=True)
    reason = Column(String(120), nullable=False)
    details = Column(Text, nullable=False)
    status = Column(String(32), nullable=False, default="open")
    admin_action_note = Column(Text, default="")
    reviewed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    reviewed_at = Column(DateTime, nullable=True)

    reporter = relationship("User", foreign_keys=[reporter_id])
    target_user = relationship("User", foreign_keys=[target_user_id])
    target_item = relationship("Item", foreign_keys=[target_item_id])

    def to_dict(self):
        return {
            "id": self.id,
            "reporter_id": self.reporter_id,
            "reporter_name": self.reporter.full_name if self.reporter else None,
            "target_type": self.target_type,
            "target_user_id": self.target_user_id,
            "target_user_name": self.target_user.full_name if self.target_user else None,
            "target_item_id": self.target_item_id,
            "target_item_name": self.target_item.name if self.target_item else None,
            "reason": self.reason,
            "details": self.details,
            "status": self.status,
            "admin_action_note": self.admin_action_note,
            "reviewed_by": self.reviewed_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
        }


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind = Column(String(32), nullable=False, default="system")
    title = Column(String(160), nullable=False)
    body = Column(Text, nullable=False)
    link = Column(String(160), default="")
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "kind": self.kind,
            "title": self.title,
            "body": self.body,
            "link": self.link,
            "is_read": self.is_read,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
