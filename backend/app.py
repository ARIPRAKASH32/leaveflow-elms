import hmac
from flask import Flask, jsonify, request
from flask_cors import CORS
from config import Config
from routes.auth import auth_bp
from routes.employee import employee_bp
from routes.leaves import leaves_bp
from routes.admin import admin_bp

CSRF_EXEMPT_PATHS = {"/api/login", "/api/logout"}
STATE_CHANGING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    CORS(app, origins=Config.CORS_ORIGINS, supports_credentials=True)

    app.register_blueprint(auth_bp)
    app.register_blueprint(employee_bp)
    app.register_blueprint(leaves_bp)
    app.register_blueprint(admin_bp)

    @app.before_request
    def csrf_protect():
        if request.method in STATE_CHANGING_METHODS and request.path not in CSRF_EXEMPT_PATHS:
            # Enforce double-submit CSRF token when cookie-based auth is used
            if "elms_token" in request.cookies:
                cookie_csrf = request.cookies.get("csrf_token", "")
                header_csrf = request.headers.get("X-CSRF-Token", "")
                if not cookie_csrf or not header_csrf or not hmac.compare_digest(cookie_csrf, header_csrf):
                    return jsonify({"message": "CSRF token missing or invalid"}), 403

    @app.after_request
    def add_security_headers(response):
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; font-src 'self'; frame-ancestors 'none';"
        )
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if Config.COOKIE_SECURE:
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"message": "Resource not found"}), 404

    @app.errorhandler(500)
    def internal_error(_err):
        return jsonify({"message": "Internal server error"}), 500

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok"}), 200

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=5001, debug=Config.DEBUG)
