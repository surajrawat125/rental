from functools import wraps
from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from models import User


def hash_password(password: str) -> str:
    return generate_password_hash(password, method="pbkdf2:sha256")


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def create_token(user_id: int, role: str) -> str:
    serializer = URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="rentmate-auth")
    return serializer.dumps({"uid": user_id, "role": role})


def decode_token(token: str):
    serializer = URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="rentmate-auth")
    try:
        return serializer.loads(token, max_age=current_app.config["TOKEN_EXPIRY_SECONDS"])
    except (BadSignature, SignatureExpired):
        return None


def load_user_from_header():
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    if not token:
        return None
    payload = decode_token(token)
    if not payload:
        return None
    db = g.db
    return db.get(User, payload.get("uid"))


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = load_user_from_header()
        if not user:
            return jsonify({"error": "Authentication required"}), 401
        if user.account_status in ("suspended", "deactivated"):
            return jsonify({"error": f"Account is {user.account_status}. Contact support."}), 403
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def verified_required(fn):
    @wraps(fn)
    @login_required
    def wrapper(*args, **kwargs):
        user = g.current_user
        if user.role != "admin" and user.account_status != "verified":
            return (
                jsonify(
                    {
                        "error": "Student verification required before listing or renting items.",
                        "code": "VERIFICATION_REQUIRED",
                        "account_status": user.account_status,
                    }
                ),
                403,
            )
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn):
    @wraps(fn)
    @login_required
    def wrapper(*args, **kwargs):
        if g.current_user.role != "admin":
            return jsonify({"error": "Administrator access required"}), 403
        return fn(*args, **kwargs)

    return wrapper
