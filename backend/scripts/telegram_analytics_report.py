"""Post a weekly, aggregate acquisition report to the Telegram channel.

Reads only the public aggregate summary from the backend — no user ids, visit
ids or personal data are fetched or stored locally. Credentials come from the
environment only.
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.parse
import urllib.request

DEFAULT_API = "https://govjob-ai-copilot.onrender.com/api/v1"
_COMPETITOR = re.compile(
    r"https?://\S*sarkariresult\.com\.?\S*|\bsarkariresult\.com(?:\.cm)?\b",
    re.IGNORECASE,
)


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    days = int(os.environ.get("REPORT_DAYS", "7"))
    api = os.environ.get("API_BASE_URL", DEFAULT_API).rstrip("/")
    with urllib.request.urlopen(f"{api}/analytics/summary?days={days}", timeout=30) as resp:
        data = json.load(resp)

    campaigns = data.get("campaigns", {})
    lines = [f"📊 RozgarBoard — last {days} days", ""]
    if not campaigns:
        lines.append("No tracked visits yet.")
    else:
        for name, counts in sorted(
            campaigns.items(), key=lambda item: item[1].get("visits", 0), reverse=True
        )[:8]:
            visits = counts.get("visits", 0)
            signups = counts.get("signups", 0)
            lines.append(f"• {name}: {visits} visits · {signups} signups")
    lines += ["", "Check jobs: https://www.rozgarboard.in/"]
    text = re.sub(r"[ \t]+", " ", _COMPETITOR.sub("", "\n".join(lines))).strip()

    token = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    chat = os.environ.get("TELEGRAM_CHANNEL_ID", "") or os.environ.get(
        "TELEGRAM_ADMIN_CHAT_ID", ""
    )
    if not token or not chat:
        raise SystemExit("TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL_ID must be set")
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = urllib.parse.urlencode({"chat_id": chat, "text": text}).encode()
    with urllib.request.urlopen(url, data=payload, timeout=30) as resp:
        result = json.load(resp)
    if not result.get("ok"):
        raise SystemExit("Telegram delivery failed")
    print(text)
    print("report sent — message_id:", result.get("result", {}).get("message_id"))


if __name__ == "__main__":
    main()
