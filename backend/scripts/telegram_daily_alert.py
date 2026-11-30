"""Send a daily "closing soon" job alert to the configured Telegram chat.

Credentials come only from the environment (TELEGRAM_BOT_TOKEN,
TELEGRAM_CHANNEL_ID or TELEGRAM_ADMIN_CHAT_ID) — never from the repo. The message is stripped of any
aggregator URL/name before delivery, the same rule as user-facing digests in
``app.services.alerts``.

Usage:
    python -m app.scripts.telegram_daily_alert          # send
    python -m app.scripts.telegram_daily_alert --dry-run  # print only
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import date, datetime

DEFAULT_API = "https://govjob-ai-copilot.onrender.com/api/v1"
SITE = "https://www.rozgarboard.in"

# Aggregator domains are monitoring inputs, never something we promote.
_COMPETITOR = re.compile(
    r"https?://\S*sarkariresult\.com\.?\S*|\bsarkariresult\.com(?:\.cm)?\b",
    re.IGNORECASE,
)


def sanitize(text: str) -> str:
    return re.sub(r"[ \t]+", " ", _COMPETITOR.sub("", text)).strip()


def build_message(days: int, limit: int) -> str | None:
    api = os.environ.get("API_BASE_URL", DEFAULT_API).rstrip("/")
    with urllib.request.urlopen(f"{api}/eligibility/exams?status=open", timeout=30) as resp:
        exams = json.load(resp)["exams"]

    today = date.today()
    soon: list[tuple[int, dict]] = []
    for exam in exams:
        deadline = exam.get("application_deadline")
        if not deadline:
            continue
        try:
            last = datetime.strptime(str(deadline)[:10], "%Y-%m-%d").date()
        except ValueError:
            continue
        left = (last - today).days
        if 0 <= left <= days:
            soon.append((left, exam))
    if not soon:
        return None
    soon.sort(key=lambda item: item[0])

    campaign = f"telegram_alert_{today:%Y%m%d}"
    link = f"{SITE}/?utm_source=telegram&utm_medium=alert&utm_campaign={campaign}"
    lines = [f"⏰ RozgarBoard — jobs closing in the next {days} days", ""]
    for left, exam in soon[:limit]:
        lines.append(f"• {exam['title'][:95]} — {left}d left")
    lines += ["", "Check eligibility free — official PDF on every job:", link]
    return sanitize("\n".join(lines))


def main() -> None:
    # Windows consoles default to cp1252; the alert contains emoji.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="print the message without sending")
    parser.add_argument("--days", type=int, default=int(os.environ.get("ALERT_DAYS", "3")))
    parser.add_argument("--limit", type=int, default=int(os.environ.get("ALERT_LIMIT", "7")))
    args = parser.parse_args()

    message = build_message(args.days, args.limit)
    if not message:
        print(f"nothing closing within {args.days} days — no alert sent")
        return
    print(message)
    print("sarkariresult present:", "sarkariresult" in message.lower())
    if args.dry_run:
        return

    token = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    # A public channel takes priority; fall back to the admin chat if unset.
    chat = os.environ.get("TELEGRAM_CHANNEL_ID", "") or os.environ.get(
        "TELEGRAM_ADMIN_CHAT_ID", ""
    )
    if not token or not chat:
        raise SystemExit(
            "TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL_ID (or TELEGRAM_ADMIN_CHAT_ID) must be set"
        )
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    data = urllib.parse.urlencode({"chat_id": chat, "text": message}).encode()
    with urllib.request.urlopen(url, data=data, timeout=30) as resp:
        result = json.load(resp)
    if not result.get("ok"):
        raise SystemExit("Telegram delivery failed")
    print("alert sent — message_id:", result.get("result", {}).get("message_id"))


if __name__ == "__main__":
    main()
