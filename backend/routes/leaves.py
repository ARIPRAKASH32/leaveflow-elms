from datetime import datetime
from flask import Blueprint, request, jsonify, g
from middleware.auth_middleware import token_required
from utils.db import get_db_connection

leaves_bp = Blueprint("leaves", __name__)


@leaves_bp.route("/api/leaves", methods=["POST"])
@token_required
def apply_leave():
    user_id = g.current_user["user_id"]
    data = request.get_json(silent=True) or {}

    leave_type = data.get("leave_type")
    start_date_str = data.get("start_date")
    end_date_str = data.get("end_date")
    reason = (data.get("reason") or "").strip()

    if leave_type not in ("Casual", "Sick", "Earned"):
        return jsonify({"message": "Invalid leave type. Must be Casual, Sick, or Earned."}), 400
    if not start_date_str or not end_date_str or len(reason) < 5:
        return jsonify({"message": "Start date, end date, and reason (min 5 chars) are required."}), 400

    try:
        start_date = datetime.strptime(start_date_str, "%Y-%m-%d").date()
        end_date = datetime.strptime(end_date_str, "%Y-%m-%d").date()
    except ValueError:
        return jsonify({"message": "Dates must be in YYYY-MM-DD format."}), 400

    if end_date < start_date:
        return jsonify({"message": "End date cannot be earlier than start date."}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Prevent overlapping leave requests
        cursor.execute(
            """
            SELECT id FROM leaves
            WHERE user_id = %s
              AND status IN ('pending', 'approved')
              AND NOT (end_date < %s OR start_date > %s)
            """,
            (user_id, start_date, end_date),
        )
        if cursor.fetchone():
            return jsonify({"message": "You already have a pending or approved leave overlapping these dates."}), 409

        cursor.execute(
            """
            INSERT INTO leaves (user_id, leave_type, start_date, end_date, reason, status)
            VALUES (%s, %s, %s, %s, %s, 'pending')
            """,
            (user_id, leave_type, start_date, end_date, reason),
        )
        conn.commit()
        return jsonify({"message": "Leave request submitted successfully", "id": cursor.lastrowid}), 201
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()


@leaves_bp.route("/api/leaves", methods=["GET"])
@token_required
def get_my_leaves():
    user_id = g.current_user["user_id"]
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT id, leave_type, start_date, end_date, reason, status, admin_comment, created_at
            FROM leaves
            WHERE user_id = %s
            ORDER BY created_at DESC
            """,
            (user_id,),
        )
        leaves = cursor.fetchall()
        for l in leaves:
            l["start_date"] = str(l["start_date"])
            l["end_date"] = str(l["end_date"])
        return jsonify(leaves), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()


@leaves_bp.route("/api/leaves/<int:leave_id>/cancel", methods=["PUT"])
@token_required
def cancel_leave(leave_id):
    user_id = g.current_user["user_id"]
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, user_id, status FROM leaves WHERE id = %s", (leave_id,))
        leave = cursor.fetchone()

        if not leave:
            return jsonify({"message": "Leave request not found"}), 404
        if leave["user_id"] != user_id:
            return jsonify({"message": "You can only cancel your own leave requests"}), 403
        if leave["status"] != "pending":
            return jsonify({"message": "Only pending leave requests can be cancelled"}), 400

        cursor.execute("UPDATE leaves SET status = 'cancelled' WHERE id = %s", (leave_id,))
        conn.commit()
        return jsonify({"message": "Leave request cancelled"}), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()
