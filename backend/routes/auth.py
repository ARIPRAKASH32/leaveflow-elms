from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from flask import Blueprint, request, jsonify
from config import Config
from utils.db import get_db_connection

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/api/login", methods=["POST"])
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

        return jsonify({
            "token": token,
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
                "department": user["department"],
                "joining_date": str(user["joining_date"]),
            },
        }), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()


@auth_bp.route("/api/change-password", methods=["POST"])
def change_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    old_password = data.get("old_password") or ""
    new_password = data.get("new_password") or ""

    if not email or not old_password or len(new_password) < 6:
        return jsonify({"message": "Valid email, old password, and new password (min 6 chars) are required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, password FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()

        if not user or not bcrypt.checkpw(old_password.encode("utf-8"), user["password"].encode("utf-8")):
            return jsonify({"message": "Invalid email or old password"}), 401

        hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        cursor.execute("UPDATE users SET password = %s WHERE id = %s", (hashed, user["id"]))
        conn.commit()
        return jsonify({"message": "Password updated successfully"}), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()
