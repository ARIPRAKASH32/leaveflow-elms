import time
from collections import defaultdict
from functools import wraps
from flask import request, jsonify

# Simple sliding-window in-memory rate limiter keyed by (endpoint, client_ip)
_REQUEST_LOG = defaultdict(list)


def clear_rate_limits():
    """Clear stored rate-limit counters (useful for tests)."""
    _REQUEST_LOG.clear()


def rate_limit(max_requests=10, window_seconds=60):
    """Limit requests per IP within a rolling time window."""
    def decorator(f):
        @wraps(f)
        def wrapped(*args, **kwargs):
            client_ip = request.remote_addr or "unknown"
            key = f"{request.endpoint}:{client_ip}"
            now = time.time()
            cutoff = now - window_seconds

            recent = [ts for ts in _REQUEST_LOG[key] if ts > cutoff]
            if len(recent) >= max_requests:
                return jsonify({"message": "Too many requests. Please try again later."}), 429

            recent.append(now)
            _REQUEST_LOG[key] = recent
            return f(*args, **kwargs)
        return wrapped
    return decorator
