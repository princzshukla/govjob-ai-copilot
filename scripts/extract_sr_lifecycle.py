#!/usr/bin/env python3
"""Extract Results & Answer Keys from sarkariresult.com into our seed overlay.

Source of truth for *discovery* is SR's homepage section lists (Result /
Answer Key quick-lists). Every row's board link and dates are then verified
on the SR detail page itself: the official URL is taken from its
"Some Useful Important Links" table (never constructed), dates from its
Important Dates / Post Date lines. Aggregator/short links (tinyurl,
youtube, telegram…) are rejected — only the board's own URL is kept.

Rows are matched to known RozgarBoard exams (seed + approved discoveries)
by organisation acronym + title tokens; unmatched rows keep exam_id=None
and still appear in the section listings.

Output: backend/app/core/approved_lifecycle_notices.json (merged by
official_url, safe to re-run).

Usage:
    python scripts/extract_sr_lifecycle.py [--limit 18] [--dry-run]
"""
from __future__ import annotations

import argparse
import html as html_lib
import json
import re
import sys
import time
import urllib.request
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "backend" / "app" / "core" / "approved_lifecycle_notices.json"
HOME = "https://www.sarkariresult.com/"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) RozgarBoard-SeedResearch/1.0"}

REJECT_HOSTS = (
    "tinyurl.com", "sarkariresult.com", "sarkariresults.org.in",
    "youtube.com", "youtu.be",
    "telegram.me", "t.me", "whatsapp.com", "play.google.com",
    "apps.apple.com", "itunes.apple.com", "flaticon.com", "freejobalert.com",
    "sarkariresultportal.com", "instagram.com", "facebook.com", "x.com",
    "drive.google.com", "rojgarresult.com",
)

MONTHS = {m.lower(): i for i, m in enumerate(
    ["x", "January", "February", "March", "April", "May", "June", "July",
     "August", "September", "October", "November", "December"]) if m != "x"}


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read().decode("utf-8", "ignore")


def strip_tags(fragment: str) -> str:
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", fragment, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html_lib.unescape(text)).strip()


def parse_date(value: str) -> date | None:
    value = value.strip().strip(".")
    for fmt in ("%d/%m/%Y", "%d %B %Y", "%d %b %Y", "%B %d, %Y", "%b %d, %Y"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return None


DATE_RE = r"(\d{1,2}/\d{1,2}/\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4}|[A-Za-z]+\s+\d{1,2},\s*\d{4})"


def section_links(home_html: str, section_href: str) -> list[tuple[str, str]]:
    """(title, url) pairs from one homepage quick-list section."""
    marker = home_html.find(f'href="{section_href}"')
    if marker < 0:
        return []
    ul_start = home_html.find('<ul class="sarkari-quick-list">', marker)
    ul_end = home_html.find("</ul>", ul_start)
    if ul_start < 0 or ul_end < 0:
        return []
    segment = home_html[ul_start:ul_end]
    pairs = re.findall(r'href="([^"]+)"[^>]*>(.*?)</a>', segment, flags=re.S)
    out: list[tuple[str, str]] = []
    seen: set[str] = set()
    for url, raw_title in pairs:
        url = html_lib.unescape(url).strip()
        title = strip_tags(raw_title)
        if not title or url in seen:
            continue
        if "tinyurl.com" in url:  # short-link entries: skip (unverifiable source page)
            continue
        if "sarkariresult.com" not in url:
            continue
        seen.add(url)
        out.append((title, url))
    return out


def cm_listing_links(listing_html: str) -> list[tuple[str, str]]:
    """(title, url) post links from a sarkariresult.com.cm listing page."""
    pairs = re.findall(
        r'href="(https://sarkariresult\.com\.cm/[^"]+/)"[^>]*>(.*?)</a>',
        listing_html, flags=re.S,
    )
    out: list[tuple[str, str]] = []
    seen: set[str] = set()
    for url, raw_title in pairs:
        url = html_lib.unescape(url).strip()
        title = strip_tags(raw_title).replace(chr(0xFFFD), "")
        title = re.sub(r"\s*[^\x00-\x7F]\s*(Out|Updated|New)\s*$", "", title).strip()
        if url in seen or len(title) < 15:
            continue
        if url.rstrip("/").endswith(("/result", "/answer-key", "/admit-card", "/latest-jobs")):
            continue
        seen.add(url)
        out.append((title, url))
    return out


def classify_title(title: str) -> str | None:
    low = title.lower()
    if "answer key" in low or "answerkey" in low:
        return "answer_key"
    if any(w in low for w in ("result", "score card", "merit", "cutoff", "cut off", "marks", "allotment", "waiting list")):
        return "result"
    return None


def core_title_tokens(title: str) -> set[str]:
    """Dedupe identity tokens: years KEPT (cycles differ), plurals folded."""
    drop = {"result", "results", "answer", "key", "out", "updated", "new", "download"}
    out: set[str] = set()
    for tok in re.findall(r"[a-z0-9]+", title.lower()):
        if tok in drop or len(tok) <= 1:
            continue
        if tok == "ubi":
            out |= {"union", "bank", "india"}
            continue
        if len(tok) > 3 and tok.endswith("s") and not tok.endswith("ss"):
            tok = tok[:-1]
        out.add(tok)
    return out


STAGE_TOKENS = {"pre", "mains", "main", "final", "paper", "i", "ii", "iii", "cbt", "written", "prelims"}


def is_duplicate(title: str, kind: str, existing_rows: list[dict]) -> bool:
    """Same exam+kind+stage already extracted (e.g. from the .com homepage)?"""
    core = core_title_tokens(title)
    if not core:
        return False
    stage = core & STAGE_TOKENS
    for row in existing_rows:
        if row.get("kind") != kind:
            continue
        other = core_title_tokens(row.get("title", ""))
        if not other:
            continue
        if (other & STAGE_TOKENS) != stage:
            continue  # different stage (Paper-II vs Paper-I, CBT vs Written) — keep both
        jaccard = len(core & other) / max(1, len(core | other))
        if jaccard >= 0.75:
            return True
        smaller, bigger = (core, other) if len(core) <= len(other) else (other, core)
        if len(smaller) >= 3 and smaller <= bigger and jaccard >= 0.5:
            return True
    return False


def useful_link_rows(detail_html: str) -> list[tuple[str, str]]:
    """(row label, href) pairs from every table row on the detail page."""
    rows: list[tuple[str, str]] = []
    for row_html in re.findall(r"<tr[^>]*>(.*?)</tr>", detail_html, flags=re.S | re.I):
        hrefs = re.findall(r'href="([^"]+)"', row_html)
        if not hrefs:
            continue
        label = strip_tags(row_html)
        for href in hrefs:
            rows.append((label, html_lib.unescape(href).strip()))
    return rows


def pick_official(rows: list[tuple[str, str]], kind: str) -> tuple[str, str] | None:
    """Choose the board's own result/answer-key link from the useful-links rows."""
    if kind == "result":
        wanted = ["result", "score card", "scorecard", "merit list", "marks", "cutoff", "cut off"]
        banned = ["admit card", "syllabus", "apply online", "notification", "correction",
                  "sarkari result app", "android app", "ios app", "windows app",
                  "activate soon", "link activate"]
    else:
        wanted = ["answer key", "answerkey"]
        banned = ["admit card", "syllabus", "apply online", "notification",
                  "sarkari result app", "android app", "ios app", "windows app",
                  "activate soon", "link activate"]
    best: tuple[int, str, str] | None = None
    for label, href in rows:
        low_label = label.lower()
        low_href = href.lower()
        if any(b in low_label for b in banned):
            continue
        host = re.sub(r"^https?://([^/]+)/.*$", r"\1", low_href)
        if "sarkariresult" in host:
            continue
        if any(host == bad or host.endswith("." + bad) for bad in REJECT_HOSTS):
            continue
        if not low_href.startswith(("http://", "https://")):
            continue
        score = next((i for i, w in enumerate(wanted) if w in low_label), None)
        if score is None:
            continue
        if best is None or score < best[0]:
            best = (score, label, href)
    if best is None:
        return None
    return best[1], best[2]


def extract_dates(text: str, kind: str, updated: date | None) -> tuple[date | None, date | None]:
    """(announcement date, event/objection date) from detail-page text.

    SR recycles one URL per exam across cycles, so the page text contains
    several cycles' dates. Take every candidate and keep the latest one not
    after the page's last update — that is the current cycle's date.
    """
    on = r"\s*:?\s*(?:on\s*)?"
    patterns = (
        [rf"Result Available{on}{DATE_RE}",
         rf"Result Declared{on}{DATE_RE}",
         rf"Score Card Available{on}{DATE_RE}",
         rf"Merit List Available{on}{DATE_RE}"]
        if kind == "result" else
        [rf"Answer Key Available{on}{DATE_RE}",
         rf"Provisional Answer Key{on}{DATE_RE}",
         rf"Answer Key Released{on}{DATE_RE}"]
    )
    candidates = [
        d for pat in patterns for m in re.finditer(pat, text, flags=re.I)
        if (d := parse_date(m[1]))
    ]
    announced = None
    if candidates:
        eligible = [d for d in candidates if updated is None or d <= updated]
        announced = max(eligible or candidates)
    # A claimed announcement >180 days before the page's last update belongs
    # to a previous cycle sharing this URL — the resurfacing update is the
    # meaningful date for the current listing window.
    if announced and updated and (updated - announced).days > 180:
        announced = updated
    event = None
    if kind == "answer_key":
        m = re.search(r"(?:Objection|Challenge)[^0-9]{0,60}?(\d{1,2}/\d{1,2}/\d{4})", text, flags=re.I)
        if m:
            event = parse_date(m[1])
    return announced, event


def post_update_date(text: str) -> date | None:
    m = re.search(
        r"Post Date(?:\s*/\s*Update)?\s*:?\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4}|[A-Za-z]+\s+\d{1,2},\s*\d{4})",
        text, flags=re.I,
    )
    return parse_date(m[1]) if m else None


ACRONYM_ORGS = {
    "ibps": "Institute of Banking Personnel Selection (IBPS)",
    "ssc": "Staff Selection Commission (SSC)",
    "upsc": "Union Public Service Commission (UPSC)",
    "sbi": "State Bank of India (SBI)",
    "rrb": "Railway Recruitment Board (RRB)",
    "bpsc": "Bihar Public Service Commission (BPSC)",
    "upsssc": "Uttar Pradesh Subordinate Services Selection Commission (UPSSSC)",
    "uppsc": "Uttar Pradesh Public Service Commission (UPPSC)",
    "dsssb": "Delhi Subordinate Services Selection Board (DSSSB)",
    "uksssc": "Uttarakhand Subordinate Service Selection Commission (UKSSSC)",
    "ukpsc": "Uttarakhand Public Service Commission (UKPSC)",
    "rpsc": "Rajasthan Public Service Commission (RPSC)",
    "rssb": "Rajasthan Staff Selection Board (RSSB)",
    "bsf": "Border Security Force (BSF)",
    "cisf": "Central Industrial Security Force (CISF)",
    "ssb": "Sashastra Seema Bal (SSB)",
    "crpf": "Central Reserve Police Force (CRPF)",
    "bseb": "Bihar School Examination Board (BSEB)",
    "mpesb": "MP Employees Selection Board (MPESB)",
    "upessc": "UP Education Service Selection Commission (UPESSC)",
    "nta": "National Testing Agency (NTA)",
    "cci": "Cotton Corporation of India (CCI)",
    "nicl": "National Insurance Company Limited (NICL)",
}


def organizing_body(detail_html: str, text: str, title: str = "") -> str:
    title_norm = re.sub(r"[^a-z0-9 ]+", " ", (title or "").lower())
    title_norm = " ".join(title_norm.split())
    for heading in re.findall(r"<h2[^>]*>(.*?)</h2>", detail_html, flags=re.S | re.I):
        clean = strip_tags(heading).strip(" #*")
        clean_norm = re.sub(r"[^a-z0-9 ]+", " ", clean.lower())
        clean_norm = " ".join(clean_norm.split())
        if not clean or len(clean) > 100:
            continue
        # On sarkariresult.com.cm the first headings repeat the post title
        # ("IBPS RRB 15th … Result 2026"), not the institute. Never store
        # that as the organizing body.
        if clean_norm and (
            clean_norm == title_norm
            or clean_norm in title_norm
            or title_norm in clean_norm
        ):
            continue
        if re.search(r"\b(result|answer\s*key|merit|score\s*card|recruitment|short details)\b",
                     clean, re.I):
            continue
        return clean
    known = [
        (r"Institute Of Banking Personal Selection \(IBPS\)", "Institute of Banking Personnel Selection (IBPS)"),
        (r"Institute of Banking Personnel Selection", "Institute of Banking Personnel Selection (IBPS)"),
        (r"Staff Selection Commission", "Staff Selection Commission (SSC)"),
        (r"Union Public Service Commission", "Union Public Service Commission (UPSC)"),
        (r"State Bank of India", "State Bank of India (SBI)"),
        (r"Railway Recruitment Board", "Railway Recruitment Board (RRB)"),
        (r"Border Security Force", "Border Security Force (BSF)"),
        (r"Central Industrial Security Force", "Central Industrial Security Force (CISF)"),
    ]
    for pat, name in known:
        if re.search(pat, text, flags=re.I):
            return name
    for acro in acronyms(title):
        if acro in ACRONYM_ORGS:
            return ACRONYM_ORGS[acro]
    return "Unknown Board"


def stage_label_from(title: str, label: str, kind: str) -> str | None:
    text = f"{label} {title}".lower()
    for stage in ("Final Result", "Mains Result", "Pre Result", "Tier-I Result",
                  "Tier-II Result", "Score Card", "Merit List", "Revised Answer Key"):
        if stage.lower() in text:
            return stage
    m = re.search(r"download\s+(.+?)\s*(?:\||click here|$)", label, flags=re.I)
    if m and 3 <= len(m[1].strip()) <= 40:
        return m[1].strip().title()
    return "Result" if kind == "result" else "Answer Key"


def make_id(kind: str, source_url: str) -> str:
    slug = source_url.rstrip("/").rsplit("/", 1)[-1]
    slug = re.sub(r"[^a-z0-9]+", "-", slug.lower()).strip("-")
    prefix = "res" if kind == "result" else "akey"
    candidate = f"{prefix}-{slug}"[:36].rstrip("-")
    return candidate


STOPWORDS = {
    "2026", "2025", "2024", "result", "results", "answer", "key", "online",
    "form", "sarkari", "the", "of", "and", "post", "posts", "various",
    "recruitment", "exam", "examination", "download", "score", "card",
}


def tokens(text: str) -> set[str]:
    return {
        t for t in re.findall(r"[a-z0-9]+", text.lower())
        if t not in STOPWORDS and len(t) > 1 and not (len(t) == 4 and t.isdigit())
    }


def acronyms(text: str) -> set[str]:
    found = {m.lower() for m in re.findall(r"\(([A-Za-z]{2,10})\)", text)}
    found |= {w.lower() for w in re.findall(r"\b(IBPS|SSC|UPSC|SBI|RRB|BPSC|UPSSSC|DSSSB|UKSSSC|RPSC|RSSB|BSEB|CTET)\b", text)}
    return found


POST_TYPE_TOKENS = {
    "technical", "gd", "clerk", "tradesman", "constable", "po", "mt",
    "tgt", "pgt", "primary", "junior", "senior", "stenographer",
}


# Hand-verified title-substring -> exam_id overrides for short SR titles
# whose token overlap is legitimately thin ("IBPS PO 16th Mains Score Card"
# vs the seed's generic IBPS PO exam). Only same board + same post + same
# recurring cycle qualify — verified against SEED_EXAMS titles.
MATCH_OVERRIDES: dict[str, str] = {
    "ibps clerk 16th": "ibps-clerk-general",
    "ibps po 16th": "ibps-po-general",
    "ssc 10+2 chsl": "ssc-chsl-12th",
    "rrb alp cen": "rrb-alp-10th",
}

# (title substring, exam-id fragment) pairs verified to be DIFFERENT exams
# despite token overlap — never match these.
MATCH_REJECTS: list[tuple[str, str]] = [
    ("district sports officer", "aedo"),
    ("dso result", "aedo"),
]


def match_exam(title: str, org: str, exams: list[dict]) -> tuple[str | None, float, str | None]:
    title_tokens = tokens(title)
    title_acro = acronyms(title)
    title_types = title_tokens & POST_TYPE_TOKENS
    for needle, exam_id in MATCH_OVERRIDES.items():
        if needle in title.lower():
            return exam_id, 1.0, exam_id
    scored: list[tuple[float, float, int, bool, str | None]] = []
    for exam in exams:
        exam_tokens = tokens(f"{exam.get('title', '')} {exam.get('exam_name', '') or ''}")
        if not exam_tokens:
            continue
        # Conflicting post types (Agniveer Technical vs Agniveer GD,
        # Primary Teacher vs TGT) are different exams sharing a board.
        # A generic title must not bind to a type-specific exam either.
        exam_types = exam_tokens & POST_TYPE_TOKENS
        if title_types and exam_types and not (title_types & exam_types):
            continue
        if exam_types and not title_types:
            continue
        # Curated wrong-pair rejects (verified: BPSC District Sports Officer
        # is not the BPSC AEDO exam, despite shared board/district/officer).
        if any(needle in title.lower() and bad in (exam.get("id") or "")
               for needle, bad in MATCH_REJECTS):
            continue
        overlap = len(title_tokens & exam_tokens)
        jaccard = overlap / max(1, len(title_tokens | exam_tokens))
        org_acro = acronyms(f"{exam.get('organizing_body', '')} {exam.get('title', '')}")
        shared_acro = bool((title_acro | acronyms(org)) & org_acro)
        score = jaccard + (0.35 if shared_acro else 0.0)
        scored.append((score, jaccard, overlap, shared_acro, exam.get("id")))
    if not scored:
        return None, 0.0, None
    scored.sort(reverse=True)
    best_score, best_jaccard, best_overlap, best_acro, best_id = scored[0]
    second = scored[1][0] if len(scored) > 1 else 0.0
    # Acronym alone never matches (UPSSSC attaches to dozens of distinct
    # exams): strong title overlap always wins; short titles (IBPS PO,
    # 3-4 tokens) may match on acronym + ≥2 shared tokens + clear margin.
    if best_jaccard >= 0.40 and (best_acro or best_jaccard >= 0.55):
        return best_id, best_score, best_id
    if best_acro and best_overlap >= 2 and best_jaccard >= 0.20 and best_score - second >= 0.12:
        return best_id, best_score, best_id
    return None, best_score, best_id


def load_known_exams() -> list[dict]:
    sys.path.insert(0, str(ROOT / "backend"))
    try:
        from app.core.seed import SEED_EXAMS  # noqa: PLC0415
        exams = [dict(e) for e in SEED_EXAMS]
    except Exception as exc:  # pragma: no cover
        print(f"WARN could not load SEED_EXAMS ({exc}); matching disabled", file=sys.stderr)
        exams = []
    return exams


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=18, help="entries per kind (.com) / new rows per kind (.cm)")
    parser.add_argument("--out", type=str, default=str(OUT))
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--cm", action="store_true",
                        help="extract from sarkariresult.com.cm listings instead of the .com homepage")
    parser.add_argument("--kind", choices=("result", "answer_key"),
                        help="only extract one kind (default: both)")
    parser.add_argument("--since", type=str, default=None,
                        help="skip rows whose announcement/update date is before YYYY-MM-DD "
                             "(use for current-cycle-only syncs)")
    args = parser.parse_args()
    since = date.fromisoformat(args.since) if args.since else None

    exams = load_known_exams()
    # Existing overlay rows (for .cm dedupe + final merge).
    out_path = Path(args.out)
    existing_rows: list[dict] = []
    if out_path.exists():
        try:
            existing_rows = json.loads(out_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            existing_rows = []

    entries_by_kind: dict[str, list[tuple[str, str]]] = {"result": [], "answer_key": []}
    if args.cm:
        seen_urls: set[str] = set()
        for list_url in ("https://sarkariresult.com.cm/result/",
                         "https://sarkariresult.com.cm/answer-key/"):
            for title, url in cm_listing_links(fetch(list_url)):
                if url in seen_urls:
                    continue
                kind = classify_title(title)
                if kind:
                    seen_urls.add(url)
                    entries_by_kind[kind].append((title, url))
    else:
        home = fetch(HOME)
        for kind, section_url in {
            "result": "https://www.sarkariresult.com/result/",
            "answer_key": "https://www.sarkariresult.com/answerkey/",
        }.items():
            entries_by_kind[kind] = section_links(home, section_url)[: args.limit]

    if args.kind:
        entries_by_kind = {args.kind: entries_by_kind[args.kind]}

    rows: list[dict] = []
    for kind, entries in entries_by_kind.items():
        print(f"\n== {kind}: {len(entries)} entries ==")
        accepted = 0
        for title, source_url in entries:
            if args.cm and accepted >= args.limit:
                break
            if args.cm and is_duplicate(title, kind, existing_rows + rows):
                print(f"  DUPE already on file: {title[:70]}")
                continue
            low_title = title.lower()
            if kind == "result":
                if "certificate download" in low_title:
                    print(f"  SKIP certificate (not a result): {title[:70]}")
                    continue
                if "time table" in low_title and "result" not in low_title:
                    print(f"  SKIP time table (not a result): {title[:70]}")
                    continue
                if not any(w in low_title for w in ("result", "score card", "merit", "cutoff", "cut off", "marks", "allotment")):
                    print(f"  SKIP title has no result signal: {title[:70]}")
                    continue
            elif "answer key" not in low_title:
                print(f"  SKIP title has no answer-key signal: {title[:70]}")
                continue
            try:
                detail = fetch(source_url)
            except Exception as exc:
                print(f"  SKIP fetch failed {source_url}: {exc}")
                continue
            text = strip_tags(detail)
            picked = pick_official(useful_link_rows(detail), kind)
            if not picked:
                print(f"  SKIP no official {kind} link: {title[:70]}")
                continue
            link_label, official_url = picked
            updated = post_update_date(text)
            announced, event = extract_dates(text, kind, updated)
            if announced and (date.today() - announced).days > 180:
                print(f"  SKIP stale announcement {announced}: {title[:70]}")
                continue
            cycle_date = announced or updated
            if since and (cycle_date is None or cycle_date < since):
                print(f"  SKIP no current-cycle date ({cycle_date}): {title[:70]}")
                continue
            org = organizing_body(detail, text, title)
            exam_title = re.sub(
                r"\s*(result|answer key|score card)s?\s*(202\d)?\s*$", "", title, flags=re.I
            ).strip()
            exam_id, score, raw_best = match_exam(title, org, exams)
            title = re.sub(r"\s+", " ", title.replace(chr(0xFFFD), "")).strip()
            row = {
                "id": make_id(kind, source_url),
                "kind": kind,
                "exam_id": exam_id,
                "title": title,
                "organizing_body": org[:100],
                "exam_name": exam_title[:255],
                "stage_label": stage_label_from(title, link_label, kind),
                "link_kind": (
                    "candidate_portal" if "login" in official_url.lower()
                    else "notice_pdf" if official_url.lower().split("?")[0].endswith(".pdf")
                    else "notice_page"
                ),
                "notification_date": (announced or updated or date.today()).isoformat(),
                "event_date": event.isoformat() if event else None,
                "official_url": official_url,
                "source_url": source_url,
                "last_checked_at": (updated or date.today()).isoformat(),
                "is_active": True,
            }
            rows.append(row)
            accepted += 1
            host = re.sub(r"^https?://([^/]+)/.*$", r"\1", official_url)
            print(f"  OK  {row['notification_date']}  {title[:58]:<58} @{host[:28]:<28} match={exam_id or '-'} ({score:.2f})" + (f" [rawbest={raw_best}]" if not exam_id and raw_best else ""))
            time.sleep(0.4)

    # Merge with existing overlay by (kind, source_url): the SR page is the
    # row's identity, and one exam page legitimately carries both a result
    # and an answer key — those are two rows, not one.
    out_path = Path(args.out)
    existing: list[dict] = []
    if out_path.exists():
        try:
            existing = json.loads(out_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            existing = []
    by_key = {(r.get("kind"), r.get("source_url")): r for r in existing if r.get("source_url")}
    for row in rows:
        by_key[(row["kind"], row["source_url"])] = row
    merged = sorted(
        by_key.values(),
        key=lambda r: (r["kind"], r.get("notification_date") or ""),
        reverse=True,
    )
    # Stable unique ids.
    seen_ids: set[str] = set()
    for row in merged:
        base = row["id"]
        n = 2
        while row["id"] in seen_ids:
            row["id"] = f"{base[:33]}-{n}"[:36]
            n += 1
        seen_ids.add(row["id"])

    print(f"\nTotal rows: {len(merged)} "
          f"(results={sum(1 for r in merged if r['kind'] == 'result')}, "
          f"answer_keys={sum(1 for r in merged if r['kind'] == 'answer_key')}, "
          f"exam-matched={sum(1 for r in merged if r.get('exam_id'))})")
    if args.dry_run:
        print("Dry run — not writing.")
        return 0
    out_path.write_text(json.dumps(merged, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
