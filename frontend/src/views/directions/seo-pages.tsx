/**
 * SEO hub landing pages (/bihar-govt-jobs, /10th-pass-govt-jobs, /sarkari-result …).
 *
 * Static keyword content + a live job list. The list is server-rendered from
 * the prerender payload (so Google sees real job links) and refreshed
 * client-side from the live API on mount.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getExams } from "../../lib/api";
import { daysUntil, formatDateIN, toFeedExam, toOpenFeedExams, type FeedExam } from "../../lib/exams";
import { getPrerenderData } from "../../lib/prerender-data";
import { slugFor } from "../../lib/slug";
import { safeUrl } from "../../lib/safeUrl";
import { hubForPath, type HubDefinition } from "../../seo/hubs";

const TELEGRAM_URL = "https://t.me/+7BlJ9BrUVYo2ZTQ1";

const SCHOOL_DEGREES = new Set([
  "10th",
  "10th pass",
  "matriculation",
  "12th",
  "12th pass",
  "intermediate",
  "iti",
  "diploma",
]);

function matchesFilter(feed: FeedExam, hub: HubDefinition): boolean {
  const f = hub.filter;
  if (f.kind === "state") {
    if (f.state === "All India") return true;
    return feed.state.toLowerCase() === f.state.toLowerCase();
  }
  const degrees = feed.degrees.map((d) => d.toLowerCase());
  if (f.degree === "10th") {
    return degrees.some((d) => ["10th", "10th pass", "matriculation"].includes(d));
  }
  if (f.degree === "12th") {
    return degrees.some((d) => ["12th", "12th pass", "intermediate"].includes(d));
  }
  // graduate: any degree beyond school/ITI/diploma level
  return degrees.some((d) => !SCHOOL_DEGREES.has(d));
}

function selectJobs(hub: HubDefinition, exams: ReturnType<typeof toFeedExam>[]): FeedExam[] {
  return exams
    .filter((e) => matchesFilter(e, hub) && daysUntil(e.lastDateISO) >= 0)
    .sort((a, b) => (a.deadlineDays === b.deadlineDays ? 0 : a.deadlineDays - b.deadlineDays))
    .slice(0, 15);
}

export function SeoHubPage({ path }: { path: string }) {
  const hub = hubForPath(path);
  const [jobs, setJobs] = useState<FeedExam[]>(() => {
    const prerender = getPrerenderData();
    if (!hub || !prerender?.exams?.length) return [];
    return selectJobs(hub, toOpenFeedExams(prerender.exams));
  });

  useEffect(() => {
    let cancelled = false;
    getExams()
      .then((res) => {
        if (cancelled || !hub) return;
        const open = toOpenFeedExams(res.exams);
        setJobs(selectJobs(hub, open));
      })
      .catch(() => {
        // Prerendered list stays; a failed refresh must not blank the page.
      });
    return () => {
      cancelled = true;
    };
  }, [hub?.path]);

  if (!hub) return null;

  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b-2 border-ink bg-cream">
        <div className="mx-auto flex max-w-[980px] items-center justify-between px-4 py-4 sm:px-5">
          <p className="text-[20px] font-extrabold tracking-tight text-ink">
            Rozgar<span className="text-saffron">Board</span>
          </p>
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg border-2 border-line-strong bg-white px-4 text-[13.5px] font-bold text-ink hover:bg-paper"
          >
            ← Back to RozgarBoard
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-[980px] px-4 py-8 sm:px-5">
        <p className="font-mono text-[11px] font-bold tracking-[.18em] text-saffron uppercase">
          {hub.kicker}
        </p>
        <h1 className="mt-2 text-[26px] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-[38px]">
          {hub.h1}
        </h1>

        <div className="mt-5 space-y-3">
          {hub.intro.map((para, i) => (
            <p key={i} className="text-[15px] leading-relaxed text-ink/80">
              {para}
            </p>
          ))}
        </div>

        {/* differentiator CTA */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-2 border-dashed border-saffron/50 bg-saffron/5 px-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[15.5px] font-bold text-ink">
              📄 Resume upload karo — RozgarBoard batayega aap kinke liye eligible ho
            </p>
            <p className="mt-0.5 text-[13px] text-ink/65">
              Age, degree aur domicile ke rules har khuli bharti se check hote hain — free, no signup.
            </p>
          </div>
          <Link
            to="/eligibility"
            className="inline-flex h-11 items-center rounded-lg bg-saffron px-5 text-[14px] font-bold text-white shadow-[0_2px_0_rgba(0,0,0,.12)]"
          >
            Check my eligibility →
          </Link>
        </div>

        {/* boards */}
        <div className="mt-7">
          <p className="text-[11px] font-bold tracking-[.16em] text-ink/55 uppercase">
            Boards & exams covered
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {hub.boards.map((b) => (
              <span
                key={b}
                className="rounded border border-line bg-white px-2.5 py-1 text-[12.5px] font-semibold text-ink/75"
              >
                {b}
              </span>
            ))}
          </div>
        </div>

        {/* live jobs */}
        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[20px] font-extrabold tracking-tight text-ink">
              Latest open notifications
            </h2>
            <p className="text-[12px] font-semibold tracking-wide text-ink/55 uppercase">
              Official sources only
            </p>
          </div>
          {jobs.length === 0 ? (
            <p className="mt-3 text-[14px] text-ink/60">
              No open notifications right now — check the full{" "}
              <Link to="/" className="font-semibold text-saffron hover:underline">
                Latest Jobs
              </Link>{" "}
              feed or join Telegram for instant alerts.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {jobs.map((j) => (
                <article
                  key={j.id}
                  className="rounded-lg border border-line bg-[#fbfaf7] px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[12px] text-ink/55">
                      {j.state} · {j.department}
                    </span>
                    <span
                      className={`ml-auto whitespace-nowrap text-[12.5px] font-bold tabular-nums ${
                        j.deadlineDays <= 3 ? "text-alert" : "text-ink/70"
                      }`}
                    >
                      {j.deadlineDays === 0 ? "Last day" : `${j.deadlineDays}d left`}
                    </span>
                  </div>
                  <h3 className="mt-1 text-[15.5px] font-bold leading-snug text-ink">
                    <Link
                      to={`/jobs/${slugFor(j.title, j.id)}`}
                      className="hover:underline hover:underline-offset-2"
                    >
                      {j.title}
                    </Link>
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-cream px-1.5 py-0.5 text-[12px] font-medium text-ink">
                      Age {j.ageMin}–{j.ageMax}
                    </span>
                    <span className="rounded bg-cream px-1.5 py-0.5 text-[12px] font-medium text-ink">
                      Last date {formatDateIN(j.lastDateISO)}
                    </span>
                    {safeUrl(j.applyUrl) && (
                      <a
                        href={safeUrl(j.applyUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto inline-flex h-8 items-center rounded-md bg-saffron px-3 text-[12.5px] font-bold text-white"
                      >
                        Apply ↗
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* FAQ (visible text matches FAQPage schema) */}
        {hub.faqs.length > 0 && (
          <section className="mt-10 border-t border-line pt-6">
            <h2 className="text-[20px] font-extrabold tracking-tight text-ink">
              Frequently asked questions
            </h2>
            <div className="mt-4 space-y-2">
              {hub.faqs.map(([q, a]) => (
                <details key={q} className="rounded-lg border border-line bg-white px-4 py-3">
                  <summary className="cursor-pointer text-[14.5px] font-bold text-ink">
                    {q}
                  </summary>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink/75">{a}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {/* Telegram CTA */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-govgreen bg-govgreen/5 px-5 py-4">
          <div>
            <p className="text-[15.5px] font-bold text-ink">
              🔔 RozgarBoard Telegram — free job alerts
            </p>
            <p className="mt-0.5 text-[13px] text-ink/65">
              Deadline ke paas aate hi alert — koi bharti miss nahi hogi.
            </p>
          </div>
          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center rounded-lg bg-govgreen px-5 text-[14px] font-bold text-white"
          >
            Join job alerts →
          </a>
        </div>
      </div>
    </main>
  );
}
