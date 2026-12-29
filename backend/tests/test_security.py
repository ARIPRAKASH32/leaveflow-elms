
import os
import sqlite3
import sys
import tempfile

import bcrypt
import pytest

# Ensure backend directory is on sys.path
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from config import Config
from utils.rate_limit import clear_rate_limits
import routes.auth as auth_routes
import routes.employee as employee_routes
import routes.leaves as leaves_routes
import routes.admin as admin_routes


class _SQLiteCursorWrapper:
    """Adapts MySQL-style %s placeholders and dictionary=True to sqlite3."""

    def __init__(self, conn, dictionary=False):
        self._conn = conn
        self._dictionary = dictionary
        self._cursor = conn.cursor()
        self.lastrowid = None
        self.rowcount = 0

    def execute(self, query, params=()):
        query = query.replace("%s", "?")
        self._cursor.execute(query, params)
        self.lastrowid = self._cursor.lastrowid
        self.rowcount = self._cursor.rowcount

    def fetchone(self):
        row = self._cursor.fetchone()
        if row is None:
            return None

        if self._dictionary:
            columns = [column[0] for column in self._cursor.description]
            return dict(zip(columns, row))

        return row

    def fetchall(self):
        rows = self._cursor.fetchall()

        if self._dictionary:
            columns = [column[0] for column in self._cursor.description]
            return [dict(zip(columns, row)) for row in rows]

        return rows


class _SQLiteConnWrapper:
    def __init__(self, db_path):
        self._conn = sqlite3.connect(db_path)

    def cursor(self, dictionary=False):
        return _SQLiteCursorWrapper(self._conn, dictionary=dictionary)

    def commit(self):
        self._conn.commit()

    def close(self):
        self._conn.close()


@pytest.fixture()
def temp_db_app(monkeypatch):
    """Create a Flask test app backed by a temporary SQLite database."""

    clear_rate_limits()

    original_cookie_secure = Config.COOKIE_SECURE
    Config.COOKIE_SECURE = True

    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)

    conn = sqlite3.connect(db_path)
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'employee',
            department TEXT NOT NULL DEFAULT 'Engineering',
            joining_date TEXT NOT NULL DEFAULT '2024-01-01',
            casual_balance INTEGER NOT NULL DEFAULT 12,
            sick_balance INTEGER NOT NULL DEFAULT 10,
            earned_balance INTEGER NOT NULL DEFAULT 15
        );

        CREATE TABLE leaves (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            leave_type TEXT NOT NULL,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            days INTEGER NOT NULL,
            reason TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            admin_comment TEXT DEFAULT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE leave_balances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL UNIQUE,
            casual_leave INTEGER NOT NULL DEFAULT 12,
            sick_leave INTEGER NOT NULL DEFAULT 10,
            earned_leave INTEGER NOT NULL DEFAULT 15
        );
        """
    )

    pw_hash = bcrypt.hashpw(
        b"SecurePass123!",
        bcrypt.gensalt()
    ).decode("utf-8")

    cur.execute(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
        ("Alice", "alice@example.com", pw_hash, "employee"),
    )

    cur.execute(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
        ("Bob", "bob@example.com", pw_hash, "employee"),
    )

    cur.execute(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
        ("Admin", "admin@example.com", pw_hash, "admin"),
    )

    cur.execute(
        """
        INSERT INTO leaves
        (user_id, leave_type, start_date, end_date, days, reason, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (2, "Casual", "2026-05-01", "2026-05-02", 2, "Personal", "pending"),
    )

    conn.commit()
    conn.close()

    def _get_temp_conn():
        return _SQLiteConnWrapper(db_path)

    for module in (
        auth_routes,
        employee_routes,
        leaves_routes,
        admin_routes,
    ):
        monkeypatch.setattr(module, "get_db_connection", _get_temp_conn)

    app = create_app()
    app.config["TESTING"] = True

    try:
        yield app.test_client()
    finally:
        Config.COOKIE_SECURE = original_cookie_secure

        if os.path.exists(db_path):
            os.remove(db_path)


def test_logged_out_access_denied(temp_db_app):
    protected_routes = [
        ("GET", "/api/dashboard"),
        ("GET", "/api/profile"),
        ("GET", "/api/leaves"),
        ("POST", "/api/change-password"),
        ("GET", "/api/admin/employees"),
        ("GET", "/api/admin/leaves"),
    ]

    for method, path in protected_routes:
        response = temp_db_app.open(path, method=method)
        assert response.status_code == 401


def test_employee_cannot_access_admin_routes(temp_db_app):
    login_response = temp_db_app.post(
        "/api/login",
        json={
            "email": "alice@example.com",
            "password": "SecurePass123!",
        },
    )

    assert login_response.status_code == 200

    assert temp_db_app.get("/api/admin/employees").status_code == 403
    assert temp_db_app.get("/api/admin/leaves").status_code == 403


def test_employee_cannot_cancel_another_users_leave(temp_db_app):
    login_response = temp_db_app.post(
        "/api/login",
        json={
            "email": "alice@example.com",
            "password": "SecurePass123!",
        },
    )

    assert login_response.status_code == 200

    csrf_token = login_response.get_json()["csrf_token"]

    # Leave ID 1 belongs to Bob (user_id=2).
    # Alice is user_id=1.
    response = temp_db_app.put(
        "/api/leaves/1/cancel",
        headers={"X-CSRF-Token": csrf_token},
    )

    # The route returns 403 when the leave belongs to another user.
    assert response.status_code == 403


def test_same_error_for_wrong_email_and_wrong_password(temp_db_app):
    response1 = temp_db_app.post(
        "/api/login",
        json={
            "email": "nobody@example.com",
            "password": "wrong",
        },
    )

    response2 = temp_db_app.post(
        "/api/login",
        json={
            "email": "alice@example.com",
            "password": "wrong",
        },
    )

    assert response1.status_code == 401
    assert response2.status_code == 401

    assert (
        response1.get_json()["message"]
        == response2.get_json()["message"]
        == "Invalid email or password"
    )


def test_cookie_flags_and_csrf_protection(temp_db_app):
    login_response = temp_db_app.post(
        "/api/login",
        json={
            "email": "alice@example.com",
            "password": "SecurePass123!",
        },
    )

    assert login_response.status_code == 200

    set_cookies = login_response.headers.getlist("Set-Cookie")

    elms_cookie = [
        cookie
        for cookie in set_cookies
        if cookie.startswith("elms_token=")
    ][0]

    assert "HttpOnly" in elms_cookie
    assert "Secure" in elms_cookie
    assert "SameSite=Lax" in elms_cookie

    # State-changing request without CSRF token must fail.
    response = temp_db_app.post(
        "/api/change-password",
        json={
            "old_password": "SecurePass123!",
            "new_password": "NewPassword123!",
        },
    )

    assert response.status_code == 403


def test_change_password_requires_current_password(temp_db_app):
    login_response = temp_db_app.post(
        "/api/login",
        json={
            "email": "alice@example.com",
            "password": "SecurePass123!",
        },
    )

    csrf_token = login_response.get_json()["csrf_token"]

    response = temp_db_app.post(
        "/api/change-password",
        headers={"X-CSRF-Token": csrf_token},
        json={
            "old_password": "WrongPassword!",
            "new_password": "NewPassword123!",
        },
    )

    assert response.status_code == 401


def test_login_rate_limiting(temp_db_app):
    for _ in range(10):
        temp_db_app.post(
            "/api/login",
            json={
                "email": "alice@example.com",
                "password": "wrong",
            },
        )

    blocked_response = temp_db_app.post(
        "/api/login",
        json={
            "email": "alice@example.com",
            "password": "wrong",
        },
    )

    assert blocked_response.status_code == 429


def test_security_headers_present(temp_db_app):
    response = temp_db_app.get("/api/health")

    assert response.status_code == 200
    assert "Content-Security-Policy" in response.headers
    assert response.headers.get("X-Frame-Options") == "DENY"
    assert response.headers.get("X-Content-Type-Options") == "nosniff"
