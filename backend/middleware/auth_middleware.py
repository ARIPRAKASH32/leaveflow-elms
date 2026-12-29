from functools import wraps
import jwt
from flask import request, jsonify, g
from config import Config


def _extract_token():
    """Extract JWT from HttpOnly cookie first, falling back to Authorization header."""
    cookie_token = request.cookies.get("elms_token")
    if cookie_token:
        return cookie_token.strip()

    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header.split(" ", 1)[1].strip()
    return None


def token_required(f):
    """Verify JWT from HttpOnly cookie or Bearer header."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = _extract_token()
        if not token:
            return jsonify({"message": "Authentication token is missing"}), 401

        try:
            payload = jwt.decode(token, Config.SECRET_KEY, algorithms=["HS256"])
            g.current_user = payload
        except jwt.ExpiredSignatureError:
            return jsonify({"message": "Token has expired"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"message": "Invalid authentication token"}), 401

        return f(*args, **kwargs)

    return decorated


def admin_required(f):
    """Ensure the authenticated user has the 'admin' role."""
    @wraps(f)
    @token_required
    def decorated(*args, **kwargs):
        if g.current_user.get("role") != "admin":
            return jsonify({"message": "Admin access required"}), 403
        return f(*args, **kwargs)

    return decorated
