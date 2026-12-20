"""Rate-limit key resolution.

The production path is visitor -> Cloudflare -> Vercel -> Render -> uvicorn.
The Dockerfiles start uvicorn with ``--no-proxy-headers``: wildcard
``--forwarded-allow-ips=*`` would let uvicorn rewrite ``request.client`` from
the attacker-controlled leftmost ``X-Forwarded-For`` entry, which changes per
request and gives every request its own bucket.

Client identity comes from the rightmost untrusted ``X-Forwarded-For`` hop when
the direct peer (``request.client``) is inside ``settings.TRUSTED_PROXY_IPS``,
otherwise from the peer itself. Trust is gated on the peer's address alone:
headers never opt a peer into the proxy path, and edge headers such as
``CF-Connecting-IP``/``X-Vercel-Forwarded-For`` are never trusted (marker or
not), since any client can set them and requests arriving directly at Render's
proxy could rotate buckets by spoofing them.
"""

from functools import lru_cache
import ipaddress

from slowapi import Limiter

from app.core.config import settings


@lru_cache(maxsize=8)
def _parse_trusted_proxies(
    raw: str,
) -> tuple[ipaddress.IPv4Network | ipaddress.IPv6Network, ...]:
    networks: list[ipaddress.IPv4Network | ipaddress.IPv6Network] = []
    for entry in raw.split(","):
        entry = entry.strip()
        if not entry:
            continue
        try:
            networks.append(ipaddress.ip_network(entry, strict=False))
        except ValueError:
            # Tolerate malformed entries in env config instead of widening
            # trust; a bad CIDR is simply skipped.
            continue
    return tuple(networks)


def _is_trusted_proxy(ip: str) -> bool:
    try:
        address = ipaddress.ip_address(ip)
    except ValueError:
        return False
    for network in _parse_trusted_proxies(settings.TRUSTED_PROXY_IPS):
        if address.version == network.version and address in network:
            return True
    return False


def _parse_ip(value: str | None) -> str | None:
    if not value:
        return None
    candidate = value.strip()
    if not candidate:
        return None
    try:
        ipaddress.ip_address(candidate)
    except ValueError:
        return None
    return candidate


def _xff_untrusted_ip(raw: str | None) -> str | None:
    """Rightmost valid, untrusted hop in X-Forwarded-For."""
    if not raw:
        return None
    for hop in reversed(raw.split(",")):
        ip = _parse_ip(hop)
        if ip and not _is_trusted_proxy(ip):
            return ip
    return None


def client_key(request) -> str:
    """Stable client identity for rate limiting."""
    peer = None
    if request.client and request.client.host:
        peer = request.client.host

    if not peer or not _is_trusted_proxy(peer):
        return peer or "127.0.0.1"

    forwarded = _xff_untrusted_ip(request.headers.get("x-forwarded-for"))
    if forwarded:
        return forwarded
    return peer


# headers_enabled is intentionally off: slowapi requires every limited endpoint
# to declare a `Response` parameter when it is on, and most of ours do not.
# The X-Debug-IP response header in main.py provides the diagnostics instead.
limiter = Limiter(
    key_func=client_key,
    storage_uri=settings.RATE_LIMIT_STORAGE_URL,
)
