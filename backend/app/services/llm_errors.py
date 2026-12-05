"""Shared signalling for provider (Groq) rate limits.

Groq answers HTTP 429 when the organisation's token/request budget is
exhausted. User-facing services convert that SDK error into
:class:`LLMRateLimited` at the call boundary so endpoints can return a clean
``429`` with a ``Retry-After`` header instead of leaking a 500 (or a generic
502). The notification-extraction worker already handles 429s itself with key
rotation and retry, so it deliberately does not use this module.

``RATE_LIMITED_DETAIL`` is user-facing copy: never append upstream error text.
"""

from groq import APIStatusError, RateLimitError

RATE_LIMITED_DETAIL = "The AI service is busy right now. Please try again in 30 seconds."
RETRY_AFTER_SECONDS = 30


class LLMRateLimited(Exception):
    """The LLM provider rate-limited the call. Safe to surface as HTTP 429."""


def is_rate_limit_error(exc: BaseException) -> bool:
    """True when an SDK/provider exception represents a 429 response."""
    if isinstance(exc, RateLimitError):
        return True
    return isinstance(exc, APIStatusError) and exc.status_code == 429
