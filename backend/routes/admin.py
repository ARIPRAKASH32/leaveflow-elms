from flask import Blueprint, request, jsonify
from middleware.auth_middleware import admin_required
from utils.db import get_db_connection

admin_bp = Blueprint("admin", __name__)

BALANCE_COLUMN_MAP = {
    "Casual": "casual_leave",
    "Sick": "sick_leave",
    "Earned": "earned_leave",
}


@admin_bp.route("/api/admin/leaves", methods=["GET"])
@admin_required
def get_all_leaves():
    status = request.args.get("status")
    leave_type = request.args.get("leave_type")
    employee = request.args.get("employee")

    query = """
        SELECT l.id, l.user_id, u.name AS employee_name, u.department,
               l.leave_type, l.start_date, l.end_date, l.reason,
               l.status, l.admin_comment, l.created_at
        FROM leaves l
        JOIN users u ON l.user_id = u.id
        WHERE 1=1
    """
    params = []
    if status:
        query += " AND l.status = %s"
        params.append(status)
    if leave_type:
        query += " AND l.leave_type = %s"
        params.append(leave_type)
    if employee:
        query += " AND u.name LIKE %s"
        params.append(f"%{employee}%")

    query += " ORDER BY l.created_at DESC"

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(query, tuple(params))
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


@admin_bp.route("/api/admin/leaves/<int:leave_id>/status", methods=["PUT"])
@admin_required
def update_leave_status(leave_id):
    data = request.get_json(silent=True) or {}
    new_status = (data.get("status") or "").lower()
    admin_comment = data.get("admin_comment")

    if new_status not in ("approved", "rejected"):
        return jsonify({"message": "Status must be 'approved' or 'rejected'"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM leaves WHERE id = %s", (leave_id,))
        leave = cursor.fetchone()

        if not leave:
            return jsonify({"message": "Leave request not found"}), 404
        if leave["status"] != "pending":
            return jsonify({"message": "Leave request has already been processed"}), 400

        if new_status == "approved":
            days = (leave["end_date"] - leave["start_date"]).days + 1
            col = BALANCE_COLUMN_MAP.get(leave["leave_type"])
            cursor.execute(f"SELECT {col} AS bal FROM leave_balances WHERE user_id = %s", (leave["user_id"],))
            bal_row = cursor.fetchone()
            if not bal_row or bal_row["bal"] < days:
                return jsonify({"message": "Insufficient leave balance for approval"}), 400

            cursor.execute(
                f"UPDATE leave_balances SET {col} = {col} - %s WHERE user_id = %s",
                (days, leave["user_id"]),
            )

        cursor.execute(
            "UPDATE leaves SET status = %s, admin_comment = %s WHERE id = %s",
            (new_status, admin_comment, leave_id),
        )
        conn.commit()
        return jsonify({"message": f"Leave request {new_status}"}), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_bp.route("/api/admin/employees", methods=["GET"])
@admin_required
def get_all_employees():
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT u.id, u.name, u.email, u.role, u.department, u.joining_date,
                   (COALESCE(lb.casual_leave, 0) + COALESCE(lb.sick_leave, 0) + COALESCE(lb.earned_leave, 0)) AS leave_balance
            FROM users u
            LEFT JOIN leave_balances lb ON u.id = lb.user_id
            ORDER BY u.name ASC
            """
        )
        employees = cursor.fetchall()
        for emp in employees:
            emp["joining_date"] = str(emp["joining_date"])
        return jsonify(employees), 200
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_bp.route("/api/admin/employees", methods=["POST"])
@admin_required
def add_employee():
    import bcrypt
    from datetime import date

    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    department = (data.get("department") or "Engineering").strip()
    password = data.get("password") or "demo123"
    joining_date = data.get("joining_date") or str(date.today())

    if not name or not email:
        return jsonify({"message": "Name and email are required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        hashed = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        cursor.execute(
            "INSERT INTO users (name, email, password, role, department, joining_date) VALUES (%s, %s, %s, 'employee', %s, %s)",
            (name, email, hashed, department, joining_date),
        )
        new_id = cursor.lastrowid
        cursor.execute("INSERT INTO leave_balances (user_id, casual_leave, sick_leave, earned_leave) VALUES (%s, 12, 10, 15)", (new_id,))
        conn.commit()
        return jsonify({"message": "Employee added successfully", "id": new_id}), 201
    except Exception as e:
        return jsonify({"message": "Database error", "error": str(e)}), 500
    finally:
        if conn:
            conn.close()
