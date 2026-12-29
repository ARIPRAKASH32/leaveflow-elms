from datetime import datetime, timedelta, timezone
import secrets
import bcrypt
import jwt
from flask import Blueprint, request, jsonify, make_response, g
from config import Config
from middleware.auth_middleware import token_required
from utils.db import get_db_connection
from utils.rate_limit import rate_limit

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/api/login", methods=["POST"])
@rate_limit(max_requests=10, window_seconds=60)
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"message": "Email and password are required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, name, email, password, role, department, joining_date FROM users WHERE email = %s",
            (email,),
        )
        user = cursor.fetchone()

        if not user or not bcrypt.checkpw(password.encode("utf-8"), user["password"].encode("utf-8")):
            return jsonify({"message": "Invalid email or password"}), 401

        exp = datetime.now(timezone.utc) + timedelta(hours=Config.JWT_EXPIRATION_HOURS)
        token = jwt.encode(
            {"user_id": user["id"], "email": user["email"], "role": user["role"], "exp": exp},
            Config.SECRET_KEY,
            algorithm="HS256",
        )
        csrf_token = secrets.token_urlsafe(32)

        resp = make_response(jsonify({
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
                "department": user["department"],
                "joining_date": str(user["joining_date"]),
            },
            "csrf_token": csrf_token,
        }), 200)

        max_age = Config.JWT_EXPIRATION_HOURS * 3600
        resp.set_cookie(
            "elms_token",
            token,
            max_age=max_age,
            httponly=True,
            secure=Config.COOKIE_SECURE,
            samesite=Config.COOKIE_SAMESITE,
            path="/",
        )
        resp.set_cookie(
            "csrf_token",
            csrf_token,
            max_age=max_age,
            httponly=False,
            secure=Config.COOKIE_SECURE,
            samesite=Config.COOKIE_SAMESITE,
            path="/",
        )
        return resp
    except Exception:
        return jsonify({"message": "Internal server error"}), 500
    finally:
        if conn:
            conn.close()


@auth_bp.route("/api/logout", methods=["POST"])
def logout():
    resp = make_response(jsonify({"message": "Logged out successfully"}), 200)
    resp.delete_cookie("elms_token", path="/")
    resp.delete_cookie("csrf_token", path="/")
    return resp


@auth_bp.route("/api/change-password", methods=["POST"])
@token_required
@rate_limit(max_requests=5, window_seconds=60)
def change_password():
    data = request.get_json(silent=True) or {}
    old_password = data.get("old_password") or ""
    new_password = data.get("new_password") or ""

    if not old_password or len(new_password) < 8:
        return jsonify({"message": "Current password and a new password (min 8 chars) are required"}), 400

    user_id = g.current_user["user_id"]
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, password FROM users WHERE id = %s", (user_id,))
        user = cursor.fetchone()

        if not user or not bcrypt.checkpw(old_password.encode("utf-8"), user["password"].encode("utf-8")):
            return jsonify({"message": "Invalid current password"}), 401

        hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        cursor.execute("UPDATE users SET password = %s WHERE id = %s", (hashed, user["id"]))
        conn.commit()
        return jsonify({"message": "Password updated successfully"}), 200
    except Exception:
        return jsonify({"message": "Internal server error"}), 500
    finally:
        if conn:
            conn.close()
