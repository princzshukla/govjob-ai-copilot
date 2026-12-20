"""Rate-limit key comes from the trusted peer + rightmost-untrusted XFF hop.

Edge headers (CF-Connecting-IP, X-Vercel-Forwarded-For, True-Client-IP) are
client-controllable and must never influence the key, marker or not.
"""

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


def test_edge_headers_alone_are_ignored():
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"})
    assert client_key(request) == "10.9.9.9"


def test_vercel_edge_headers_alone_are_ignored():
    request = _Request({"x-vercel-id": "abc", "x-vercel-forwarded-for": "5.6.7.8"})
    assert client_key(request) == "10.9.9.9"


def test_no_edge_marker_falls_back_to_connection():
    request = _Request({"cf-connecting-ip": "1.2.3.4"})
    assert client_key(request) == "10.9.9.9"


def test_invalid_edge_ip_is_ignored():
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "not-an-ip"})
    assert client_key(request) == "10.9.9.9"


def test_user_or_ip_key_prefers_signed_in_user():
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"}, user_id=42)
    assert user_or_ip_key(request) == "user:42"


def test_user_or_ip_key_falls_back_to_xff_client_ip_not_proxy_hop():
    # user_or_ip_key must reuse client_key (rightmost untrusted XFF hop)
    # rather than the raw connection address, which is a Render/Vercel proxy
    # hop shared/rotated per request.
    request = _Request(
        {
            "cf-ray": "abc",
            "cf-connecting-ip": "1.2.3.4",
            "x-forwarded-for": "1.2.3.4, 104.23.160.62, 10.9.9.9",
        }
    )
    assert user_or_ip_key(request) == "ip:1.2.3.4"


def test_untrusted_peer_ignores_spoofed_forwarding_headers():
    request = _Request(
        {
            "x-forwarded-for": "1.2.3.4",
            "cf-ray": "abc",
            "cf-connecting-ip": "1.2.3.4",
            "x-vercel-id": "abc",
            "x-vercel-forwarded-for": "5.6.7.8",
            "true-client-ip": "9.9.9.9",
        }
    )
    request.client.host = "203.0.113.5"
    assert client_key(request) == "203.0.113.5"


def test_trusted_peer_uses_rightmost_untrusted_xff_hop():
    request = _Request({"x-forwarded-for": "1.2.3.4, 203.0.113.9"})
    assert client_key(request) == "203.0.113.9"


def test_trusted_peer_skips_trusted_rightmost_xff_hop():
    request = _Request({"x-forwarded-for": "1.2.3.4, 10.1.2.3"})
    assert client_key(request) == "1.2.3.4"


def test_spoofed_leftmost_xff_entry_is_ignored():
    request = _Request(
        {"x-forwarded-for": "198.51.100.7, 1.2.3.4, 203.0.113.9"}
    )
    assert client_key(request) == "203.0.113.9"


def test_trusted_peer_rejects_trusted_edge_header_ip():
    request = _Request({"cf-ray": "abc", "cf-connecting-ip": "10.0.0.5"})
    assert client_key(request) == "10.9.9.9"


def _peer_request(
    xff: str | None, peer: str, headers: dict[str, str] | None = None
) -> _Request:
    merged = dict(headers or {})
    if xff is not None:
        merged["x-forwarded-for"] = xff
    request = _Request(merged)
    request.client.host = peer
    return request


def test_trusted_peer_prefers_xff_over_spoofed_edge_header():
    request = _peer_request(
        "198.51.100.7, 117.98.20.56, 104.23.160.62, 10.197.207.109",
        "10.197.207.109",
        {"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"},
    )
    assert client_key(request) == "117.98.20.56"


def test_trusted_peer_ignores_edge_headers_without_xff():
    request = _peer_request(
        None,
        "10.197.207.109",
        {"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"},
    )
    assert client_key(request) == "10.197.207.109"


def test_spoofed_edge_and_leftmost_xff_cannot_rotate_bucket():
    tail = "117.98.20.56, 104.23.160.62, 10.197.207.109"
    edge = {"cf-ray": "abc", "cf-connecting-ip": "1.2.3.4"}
    first = _peer_request(f"8.8.8.8, {tail}", "10.197.207.109", edge)
    second = _peer_request(f"198.51.100.7, {tail}", "10.197.207.109", edge)
    assert client_key(first) == "117.98.20.56"
    assert client_key(second) == "117.98.20.56"


def test_untrusted_peer_cannot_opt_in_by_echoing_its_ip_as_leftmost_xff():
    request = _peer_request(
        "203.0.113.5, 1.2.3.4",
        "203.0.113.5",
        {"cf-ray": "abc", "cf-connecting-ip": "8.8.8.8"},
    )
    assert client_key(request) == "203.0.113.5"


def test_trusted_peer_skips_cloudflare_hops_in_xff():
    request = _peer_request(
        "198.51.100.7, 15.237.111.163, 172.71.146.133, 10.195.253.14",
        "10.195.253.14",
    )
    assert client_key(request) == "15.237.111.163"


def test_all_trusted_xff_hops_fall_back_to_peer():
    request = _peer_request("10.0.0.5, 10.0.0.6", "10.9.9.9")
    assert client_key(request) == "10.9.9.9"
