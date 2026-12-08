"""Small in-memory sliding-window rate limiter (no external dependency).

Used as a FastAPI dependency on sensitive public endpoints (login, password
reset, public complaint forms, public face scan) to slow brute-force and spam.

Limits are per client IP and per bucket name. A request that FAILS (raises an
error, e.g. "no face detected" or a validation error) is refunded, so people
correcting a form are never locked out — only completed requests count.

State lives in process memory, which is fine for a single backend instance;
behind several instances use a shared store (e.g. Redis) instead.
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from typing import Callable, Iterator

from fastapi import HTTPException, Request

from app.config import settings

_lock = threading.Lock()
_hits: dict[tuple[str, str], deque] = defaultdict(deque)


def _client_ip(request: Request) -> str:
    if settings.trust_proxy_headers:
        # Vercel sets X-Forwarded-For to the real visitor IP; later proxies append theirs.
        fwd = request.headers.get("x-forwarded-for", "")
        first = fwd.split(",")[0].strip()
        if first:
            return first
    return request.client.host if request.client else "unknown"


def reset_rate_limits() -> None:
    """Clear all counters (used by tests)."""
    with _lock:
        _hits.clear()


def rate_limit(bucket: str, max_requests: int, window_seconds: int, refund_failures: bool = True) -> Callable:
    """Return a dependency allowing `max_requests` per `window_seconds` per IP.

    refund_failures=True: a request whose handler raises is not counted.
    Use refund_failures=False where failures are what we want to throttle
    (e.g. login attempts with wrong passwords).
    """

    def dependency(request: Request) -> Iterator[None]:
        if not settings.rate_limit_enabled:
            yield
            return
        key = (bucket, _client_ip(request))
        now = time.monotonic()
        with _lock:
            q = _hits[key]
            while q and now - q[0] > window_seconds:
                q.popleft()
            if len(q) >= max_requests:
                retry = int(window_seconds - (now - q[0])) + 1
                minutes = (retry + 59) // 60
                wait = f"{minutes} minute{'s' if minutes != 1 else ''}" if retry >= 60 else f"{retry} seconds"
                raise HTTPException(
                    status_code=429,
                    detail=f"Too many requests. Please wait {wait} and try again.",
                    headers={"Retry-After": str(retry)},
                )
            q.append(now)
        try:
            yield
        except Exception:
            if refund_failures:
                with _lock:
                    try:
                        _hits[key].remove(now)
                    except ValueError:
                        pass
            raise

    return dependency
