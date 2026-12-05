"""Cache policy for public, user-independent GET responses.

Only endpoints whose payload is identical for every caller may use these
headers. Per-user data (profiles, sessions, analytics) must keep the global
``no-store`` default set by the security-headers middleware.

The browser may reuse the response for 60 s; shared caches (Vercel's edge and
Cloudflare) may hold it for 5 minutes and serve stale for another 10 while
revalidating. Keep all public listing/detail routes on this one constant so a
future tweak cannot drift between endpoints.
"""

PUBLIC_CACHE_CONTROL = "public, max-age=60, s-maxage=300, stale-while-revalidate=600"


def set_public_cache(response) -> None:
    """Mark a response as publicly cacheable for anonymous, identical data."""
    response.headers["Cache-Control"] = PUBLIC_CACHE_CONTROL
