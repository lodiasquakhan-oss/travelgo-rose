import uuid
from functools import wraps
from flask import Blueprint, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash
from app.services.dynamo_service import create_user, get_user_by_email

auth_bp = Blueprint("auth", __name__)


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("user_id"):
            return jsonify({"error": "Authentication required."}), 401
        return fn(*args, **kwargs)

    return wrapper


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if len(name) < 2 or "@" not in email or len(password) < 6:
        return jsonify({"error": "Invalid registration fields."}), 400

    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    created = create_user(
        user_id=user_id,
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
    )
    if not created:
        return jsonify({"error": "Email already registered."}), 409

    session["user_id"] = user_id
    session["email"] = email
    return jsonify({"user": {"userId": user_id, "name": name, "email": email}}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    user = get_user_by_email(email)
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid email or password."}), 401

    session["user_id"] = user["user_id"]
    session["email"] = user["email"]
    return jsonify(
        {"user": {"userId": user["user_id"], "name": user["name"], "email": user["email"]}}
    )


@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})
