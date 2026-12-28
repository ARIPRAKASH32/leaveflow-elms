from flask import Blueprint, jsonify, g
from middleware.auth_middleware import token_required
from utils.db import get_db_connection

employee_bp = Blueprint("employee", __name__)


@employee_bp.route("/api/dashboard", methods=["GET"])
@token_required
def get_dashboard():
    user_id = g.current_user["user_id"]
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT casual_leave, sick_leave, earned_leave FROM leave_balances WHERE user_id = %s",
            (user_id,),
        )
        balance = cursor.fetchone() or {"casual_leave": 0, "sick_leave": 0, "earned_leave": 0}
        total_leaves = balance["casual_leave"] + balance["sick_leave"] + balance["earned_leave"]

        cursor.execute(
            """
            SELECT
                SUM(status = 'pending') AS pending_requests,
                SUM(status = 'approved') AS approved_leaves,
                SUM(status = 'rejected') AS rejected_leaves
            FROM leaves WHERE user_id = %s
            """,
            (user_id,),
        )
        counts = cursor.fetchone() or {}

        cursor.execute(
            """
            SELECT id, leave_type, start_date, end_date, reason, status, admin_comment, created_at
            FROM leaves WHERE user_id = %s
            ORDER BY created_at DESC LIMIT 5
            """,
            (user_id,),
        )
        recent_leaves = cursor.fetchall()
        for l in recent_leaves:
            l["start_date"] = str(l["start_date"])
            l["end_date"] = str(l["end_date"])

        return jsonify({
            "total_leaves": total_leaves,
            "pending_requests": int(counts.get("pending_requests") or 0),
            "approved_leaves": int(counts.get("approved_leaves") or 0),
            "rejected_leaves": int(counts.get("rejected_leaves") or 0),
            "balances": balance,
            "recent_leaves": recent_leaves,
        }), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()


@employee_bp.route("/api/profile", methods=["GET"])
@token_required
def get_profile():
    user_id = g.current_user["user_id"]
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, name, email, role, department, joining_date, created_at FROM users WHERE id = %s",
            (user_id,),
        )
        user = cursor.fetchone()
        if not user:
            return jsonify({"message": "User not found"}), 404

        user["employee_id"] = f"EMP-{1000 + user['id']}"
        user["joined_date"] = str(user["joining_date"])
        return jsonify(user), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()
