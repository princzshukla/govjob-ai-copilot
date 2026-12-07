# RozgarBoard vs SarkariResult.com — Comparison & Growth Plan

_Audited 7 Dec 2026: live rozgarboard.in (85 open jobs, 106 admit cards, 359 sitemap URLs)
vs live sarkariresult.com homepage + IBPS PO detail page. Traffic figures are third-party estimates, not exact._

## 1. The honest headline

You cannot beat SarkariResult (SR) head-on for the keyword "sarkari result" in the next 12 months.
They rank #1 for it with ~80M monthly searches on that term alone (Ahrefs), Domain Rating 71,
211,041 ranking keywords, an estimated **19M search visits / 15–49M total visits per month** (Ahrefs/SimilarWeb/SEMrush estimates vary), since 2012, and a registered trademark (Word Mark 4531613, Device Mark 5569166).

**You win differently:** don't copy their link-farm. Win the searches they serve badly —
*"Am I eligible?", "Last date kal hai", "Photo size kitna hona chahiye?", "Mere liye kaunsi bharti open hai?"* —
with your eligibility engine, official-PDF provenance, and closing-soon feed. Then use that wedge to fund full coverage.

## 2. Side-by-side comparison

| Dimension | SarkariResult.com | RozgarBoard (you) | Verdict |
|---|---|---|---|
| Age / brand trust | Since 2012, "Trusted by Millions", trademark® | New domain (2026), no history signals | 🔴 Biggest gap — earned only over time |
| Catalogue | **9 sections**: Latest Job, Result, Admit Card, Answer Key, Syllabus, Admission, Certificate, UP Scholarship, Outsourcing/Offline + Important. Homepage lists 35+ links per section | **2 sections**: Jobs (85 live) + Admit Cards (106). No public Results, Answer Key, Syllabus, Admission pages | 🔴 Critical. Most search volume is "X result / X answer key", not "apply online" |
| Indexed pages | 25 sitemap files, tens of thousands of posts (10+ years of exams kept live on one updating URL per exam) | 359 URLs total (jobs + admits + 9 state/degree hubs + 1 exam page + 3 tool pages) | 🔴 ~100x gap |
| Detail page richness | Fees (Gen/OBC/EWS/SC/ST), all important dates, age + relaxation, category-wise + bank-wise vacancy tables, eligibility, how-to-fill steps, 10+ "Click Here" useful links (apply, notification, syllabus, admit, result, correction…), video, FAQ | Key-facts table, rule-by-rule eligibility, official source + verified date, generic templated FAQ. **No fees, no vacancy breakup, no selection process, no how-to-apply steps** | 🔴 Users comparing two tabs trust SR's page more |
| Lifecycle model | One URL per exam, updated for years: apply → correction → admit card → answer key → result → scorecard → certificate. Search equity compounds on that URL | Job pages effectively retire when window closes (`/closed-jobs` removed); admit cards are a separate silo, not linked to the job's lifecycle | 🔴 You throw away your most valuable SEO asset |
| Freshness | Post Date / Update timestamp on every page, updated within hours of a notice | "Verified 30 Nov–5 Dec 2026" shown — good — but pipeline benchmark: 2 PASS / 8 flagged-to-review of 10 PDFs. Review queue is the bottleneck to speed | 🟠 Your safety gate is a strength only if review SLA is fast |
| Differentiation | None personalised — same broadcast list for everyone | Eligibility engine (age/degree/domicile rule-by-rule), resume upload, AI roadmap, Telegram deadline alerts, in-browser photo resizer | 🟢 Your moat. SR cannot copy this without rebuilding |
| Tools | Tools exist but offloaded to a separate portal (sarkariresultportal.com) | Photo & Signature resizer built-in, files never leave browser, board presets | 🟢 Win tool SEO here |
| Distribution | Telegram 1.5M, **WhatsApp 6.3M**, Facebook 861K, Instagram 640K, YouTube 250K, X 15K + Android/iOS apps | 1 Telegram invite link, Facebook page (growing, playbook running), no WhatsApp channel, no app/PWA, no YouTube | 🔴 Distribution is why SR traffic is also 52% direct/returning |
| UX / design | Dense, cluttered, ad-heavy link farm — but a user who knows the pattern finds anything in 3 seconds | Clean, fast, "without the noise", closing-soon first — clearly better design | 🟢 Keep yours; borrow only their information architecture |
| Search intent fit | Matches exact query wording: "IBPS PO 16th Mains Result 2026 Download Score Card" | Titles are clean ("UPPSC Civil Judge (PCS-J) Online Form 2026") but lack result/admit/answer-key variants | 🟠 |
| Monetisation | Scale display ads + app | House placeholders, clearly labelled (per docs/AD-MODEL.md) | ⚪ Correct for your stage — don't add ads before retention |

### Visible defects to fix immediately (found on live site)

1. **Broken Apply links**: some cards link to `http://localhost/cdn-cgi/l/email-protection#…` (Embassy of India, NTA Office Assistant). One broken official link destroys trust faster than anything.
2. **Closed jobs at the top of the homepage** (IOCL Apprentice, IIT Gandhinagar showed "Closed / Window closed" first). Open-by-deadline ordering must exclude closed.
3. **"Min 0%" on almost every card** — displays extraction gaps as if they were data. Hide the field when unknown.
4. **Ugly slugs** with truncated hash suffixes (`…iocl-ioclapprenticeonlineform22ae7de`). Shorten to board + exam + year.
5. **Templated FAQ** identical on every page ("When is the exam? …not stated in the notification") — thin-content signal to Google. Only render a Q when you have a real answer.

## 3. Strategy — the wedge

**Positioning (use everywhere):** "RozgarBoard — pehle check karo tum eligible ho ya nahi. Official PDF ke saath."

Three beachheads where SR is weak and you are already strong:

1. **Eligibility-first search** — "am i eligible for X", "X age limit calculator", "10th pass jobs for OBC in Bihar". SR gives a wall of text; you give a verdict.
2. **Closing-soon urgency** — dynamic "last date today / tomorrow / this week" pages + Telegram alerts. SR buries deadlines; you surface them.
3. **Free tools** — photo/signature resizer per board (SSC, IBPS, UPSC, RRB, DSSSB…), age calculator per cutoff date, PDF compress. Tool searches rank far easier than "sarkari result", and the user returns at every form fill.

Win these, convert anonymous searchers into saved profiles + Telegram subscribers, and the personalized alerts become a retention loop SR structurally cannot match (they broadcast one list to 6.3M people; you alert *only matched jobs*).

## 4. The plan

### Phase 0 — Weeks 1–2: Fix trust leaks + measurement (mostly done in days)

- [x] Fix broken `localhost/cdn-cgi` apply links (done 7 Dec 2026: the 3 scraped e-mail links nulled in `approved_job_discoveries.json`, seed loader + API serialization drop non-absolute URLs, frontend `safeUrl` rejects relative/localhost/`/cdn-cgi/` values). Still TODO: a link-liveness check for `apply_url` like you already have for admit cards.
- [x] Exclude closed/expired from homepage top slots; hide unknown fields (Min %) (done 7 Dec 2026: backend `status=open` sorted by deadline, frontend `toOpenFeedExams` filters window-closed + sorts soonest-first; `Min 0%` sentinel rendered as not-stated and chip hidden; deadline-day correctly shows "Last day", not Closed).
- [ ] Shorten job slugs; 301 old URLs.
- [ ] Add **fees, category-wise vacancies, selection stages, how-to-apply steps, syllabus link** to the extractor schema + detail template (fields are already partly extracted in `extraction_results` — this is display + gate work, not new scraping).
- [ ] Add visible "Last updated {date/time IST}" + lifecycle timeline (Applied → Admit → Answer Key → Result) on every exam page, even if later stages are "Not announced yet".
- [ ] Google Search Console + Bing Webmaster: submit sitemap, check coverage weekly. Confirm analytics events (`/analytics/events` exists) are actually firing — track: eligibility_start, eligibility_complete, telegram_click, resizer_use, apply_click. **No growth without this funnel.**
- [ ] Add editorial trust pages SR lacks: About, How we verify (your publish gate is a genuinely good story), Correction policy, Contact. Keep the "not affiliated with government" disclaimer.

### Phase 1 — Months 1–2: Lifecycle coverage (the #1 gap)

Goal: whenever India searches an exam update, you have a page that was updated in the last few hours.

- [x] Turn each job into an **exam hub**: one URL covering Application → Admit Card → Answer Key → Result, each stage appearing as the board announces it (this is SR's compounding-URL model, in your clean design). *(Done 7 Dec 2026: "Exam journey" timeline on job pages; lifecycle notices link back to the parent exam page.)*
- [x] Add public **Results** and **Answer Keys** listing pages (top-nav level, like SR) with detail pages + prerendered routes. *(Done 7 Dec 2026: `lifecycle_notices` table + `/api/v1/lifecycle-notices`, Results/Answer Keys tabs, detail pages, sitemap routes. Sections launch empty until rows are ingested — see next item.)*
- [ ] **Feed the sections**: extend watcher link patterns to `result|merit|scorecard|answerkey` notices from the same boards (Layer-1/Layer-2 pipeline) and/or a verified seed-research pass — a result page published within ~6h is what actually ranks. Note: `detect_notice_kind` currently classifies answer-key headlines as `job`; reclassify to `answer_key`.
- [ ] Board priority order by search volume (cover these 10 daily before expanding): UPSSSC, SSC, RRB (NTPC/Group D/ALP), IBPS, SBI, BPSC/Bihar Board, UP Police, UPPSC, DSSSB, CTET/UPTET. Your watchers already cover UPSSSC/RSSB/UPPSC/IBPS/SBI/RRB/CISF/CRPF/BSF + seed data — add BPSC, Bihar Board, DSSSB, SSC CHSL/GD result sources next.
- [ ] **Review-queue SLA: 4 working hours for Tier-1 boards.** The 2/10 auto-pass rate means a human gate is your speed limit; staff it daily or SR wins every "result out" race. Dashboard: median hours notice→published, per source. Target <6h for results/admit cards (these are link posts, low extraction risk).
- [ ] Per-exam page template checklist before publish: post name, board, advt no., fees by category, dates (all stages), age + relaxation, qualification, category-wise vacancies, selection process, syllabus/PDF, apply link, notification PDF, how-to-fill (5–7 steps), FAQ with real answers only, last-updated stamp.

### Phase 2 — Months 2–4: Programmatic SEO where you can actually rank

Don't fight for "sarkari result 2026" (100M searches, SR owns it). Rank for the long tail SR's generic pages serve poorly:

- [ ] **State × qualification matrix**: you have 9 hubs (Bihar, UP, Rajasthan, MP + 10th/12th/graduate). Expand to all major states × {10th, 12th, Graduate, ITI, Diploma} and board hubs (`/upsssc`, `/bpsc`, `/ssc-jobs`, `/railway-jobs`, `/ibps-jobs`… mirroring SR's `/sscall` pattern). Rule: a hub page only indexes if it lists ≥5 live, filtered jobs — else thin pages hurt you.
- [ ] **Urgency pages**: `/closing-today`, `/closing-this-week`, per-state variants — auto-generated from deadlines, linked from homepage. Genuinely useful, hard for SR to copy without personalisation.
- [ ] **Eligibility Q pages**: "UP Police SI eligibility 2026", "SSC CHSL age calculator" (interactive: enter DOB + category → verdict vs cutoff date). You already have the matcher — this is packaging it as SEO.
- [ ] **Tool hubs ×20**: photo resize for IBPS/SSC/UPSC/RRB/DSSSB/CTET…, signature resize, age calculator, PDF compress, image-to-PDF, photo+signature maker. Each is a near-free SEO asset and a repeat-visit driver before every form.
- [ ] Internal linking discipline: every job page links its board hub, state hub, qualification hub, and next lifecycle stage. Homepage gets SR-style sections (Result / Admit Card / Answer Key recent-15 lists) in your design — this is the single highest-ROI layout change for crawl discovery.
- [ ] IndexNow/Bing direct submission on every publish; fresh sitemap daily (already generated — verify GSC is consuming it).

### Phase 3 — Months 2–6: Distribution moat (traffic you own)

SEO gets you found; owned channels get you returning users. SR's moat is 6.3M WhatsApp + 1.5M Telegram.

- [ ] **Telegram**: you have the bot/linking/deadline-alert backend already. Make the public channel segmented (All-India, UP, Bihar, 10th-pass), post closing-soon daily, and push the invite into every eligibility result ("Your 3 matching jobs close this week — get alerted").
- [ ] **WhatsApp Channel**: start now, mirror Telegram. In India this is where forwards happen; it's free reach you don't get back from Google.
- [ ] **PWA install** (add-to-home-screen with deadline alerts) before any native app — 1 week of work, app-like retention.
- [ ] **Short-form video**: your Facebook playbook is running — extend the same Hindi templates to YouTube Shorts + Instagram Reels (30-sec screen records: "Form bharne se pehle eligibility check karo"). One video asset, three platforms.
- [ ] **The conversion funnel is the product**: search arrived → check eligibility (no signup) → save profile → matched-job alerts → photo resizer at apply time → roadmap. Every page should route into this loop. Measure step-to-step conversion weekly; fix the worst drop-off, not traffic.
- [ ] Community presence (Reddit r/UPSC, r/ssc, Telegram groups, coaching forums): answer eligibility questions with your tool. Never spam links — ban risk, per your own playbook rules.

### Phase 4 — Months 4–12: Authority (the slow compounding moat)

- [ ] Digital-PR data assets nobody else publishes cleanly: **Exam Calendar 2027**, "10th pass jobs closing this month", cutoff-trend pages per exam, salary tables. These earn the backlinks SR accumulated over 14 years.
- [ ] Earn links from coaching institutes, college notice boards, and Hindi news/job blogs — lead with data/tools, not link requests.
- [ ] Publish methodology + corrections visibly. When (not if) a competitor or board notice contradicts you, update the page and stamp it — SR does this implicitly; make it your brand.

## 5. What NOT to do

- ❌ Don't brand as "Sarkari Result" or claim to be official — it's a registered trademark and SR actively polices it. Keep descriptive use minimal and clearly non-affiliated; consider renaming the `/sarkari-result` hub if you get a notice.
- ❌ Don't copy SR's tables/text verbatim — duplicate content + copyright risk. Rewrite every page from the official PDF (you already extract from source — that's your advantage).
- ❌ Don't mass-post links in Facebook groups/Telegram beyond your playbook limits — account bans erase months of work.
- ❌ Don't add aggressive ads/popups before retention exists — that's SR's clutter problem; your cleanliness is a selling point.
- ❌ Don't chase every board. Depth (10 boards, same-day) beats breadth (100 boards, stale).

## 6. Targets (realistic, execution-dependent — not promises)

| Horizon | Indexed URLs | Coverage | Owned audience | Organic sessions/mo (est. range) |
|---|---|---|---|---|
| Today | 359 | 85 open jobs, 2 sections | Telegram invite live, FB page growing | — (baseline via GSC now) |
| 30 days | ~1,500 | Results + Answer Key sections live; broken-link fixes done | Telegram channel posting daily | Downstream of GSC baseline |
| 90 days | 5,000–10,000 | Top-10 boards same-day; hub matrix live | 5–10K Telegram+WhatsApp | 10K–50K if lifecycle pages rank |
| 12 months | 25,000+ | Full lifecycle per exam; 20+ tools | 50K+ owned | 200K–500K potential; SR head-on still out of reach, long-tail is yours |

Success metric to watch weekly (not traffic): **% of Tier-1 notices published <6h, eligibility-check completion rate, and Telegram joins per 1,000 sessions.** Those three drive everything else.

## 7. First 10 actions (next 2 weeks, in order)

1. Fix `localhost/cdn-cgi` apply links + liveness watchdog for apply URLs.
2. Homepage: remove closed jobs from top; add Result/Admit/Answer-Key recent lists section (ship Results + Answer Key pages with Phase 1, homepage slots light up automatically).
3. Hide "Min 0%" and other unknown fields everywhere.
4. GSC + Bing + analytics funnel verification (eligibility, telegram, resizer, apply clicks).
5. Add fees / vacancy-breakup / selection-process / how-to-apply to detail template + extractor gate.
6. "Last updated" stamp + lifecycle timeline on exam pages; link admit-card ↔ job both ways.
7. Review-queue daily SLA + publish-speed dashboard.
8. Clean slugs (301s from hashed versions).
9. Launch WhatsApp Channel; segment Telegram posts by state/qualification.
10. Ship 5 tool hubs (IBPS/SSC/RRB photo+signature presets beyond the current 3) — cheapest ranking wins available.
