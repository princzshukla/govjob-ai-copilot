"""Rate-limit key must come from the edge-set IP, not a varying proxy hop."""

from types import SimpleNamespace

from app.api.v1.deps import user_or_ip_key
from app.core.rate_limit import client_key


class _Client:
    host = "10.9.9.9"


class _Request:
    def __init__(self, headers: dict[str, str], user_id: int | None = None):
        self.headers = headers
        self.client = _Client()
        self.state = SimpleNamespace(user_id=user_id)


def test_edge_client_ip_is_used_when_marker_present():
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"})
    assert client_key(request) == "1.2.3.4"


def test_vercel_forwarded_ip_is_used_when_marker_present():
    request = _Request({"x-vercel-id": "abc", "x-vercel-forwarded-for": "5.6.7.8"})
    assert client_key(request) == "5.6.7.8"


def test_no_edge_marker_falls_back_to_connection():
    request = _Request({"cf-connecting-ip": "1.2.3.4"})
    assert client_key(request) == "10.9.9.9"


def test_invalid_edge_ip_is_ignored():
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "not-an-ip"})
    assert client_key(request) == "10.9.9.9"


def test_user_or_ip_key_prefers_signed_in_user():
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"}, user_id=42)
    assert user_or_ip_key(request) == "user:42"


def test_user_or_ip_key_falls_back_to_edge_ip_not_proxy_hop():
    # user_or_ip_key must reuse client_key (CF-Connecting-IP) rather than the
    # raw connection address, which is a Render/Vercel proxy hop.
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"})
    assert user_or_ip_key(request) == "ip:1.2.3.4"
