/**
 * Dedicated SEO landing page for a single popular exam (/up-police-si-2026).
 *
 * Static notification content (from seo/exam-pages.ts, read off the official
 * PDF) + the live job record for the countdown / apply / detail links. The
 * record comes from the prerender payload and is refreshed client-side from
 * the live API, exactly like SeoHubPage — a failed refresh never blanks it.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getExams } from "../../lib/api";
import { daysUntil, formatDateIN } from "../../lib/exams";
import { getPrerenderData } from "../../lib/prerender-data";
import { safeUrl } from "../../lib/safeUrl";
import { slugFor } from "../../lib/slug";
import { examPageForPath } from "../../seo/exam-pages";
import type { ExamNotification } from "../../types";

const TELEGRAM_URL = "https://t.me/+7BlJ9BrUVYo2ZTQ1";

function SectionHeading({ children }: { children: string }) {
  return (
    <h2 className="text-[20px] font-extrabold tracking-tight text-ink">{children}</h2>
  );
}

export function ExamSeoPage({ path }: { path: string }) {
  const page = examPageForPath(path);
  const initial = page
    ? (getPrerenderData()?.exams?.find((e) => e.id === page.examId) ?? null)
    : null;
  const [exam, setExam] = useState<ExamNotification | null>(initial);

  useEffect(() => {
    if (!page) return;
    let cancelled = false;
    getExams()
      .then((res) => {
        if (cancelled) return;
        const row = res.exams.find((e) => e.id === page.examId);
        if (row) setExam(row);
      })
      .catch(() => {
        // Prerendered record (or static links) stay; never blank the page.
      });
    return () => {
      cancelled = true;
    };
  }, [page?.path]);

  if (!page) return null;

  const applyUrl = safeUrl(exam?.apply_url) ?? page.applyUrl;
  const pdfUrl = safeUrl(exam?.official_pdf_url) ?? page.officialPdfUrl;
  const detailPath = exam
    ? `/jobs/${slugFor(exam.title, exam.id)}`
    : page.detailFallbackPath;
  const daysLeft = exam ? daysUntil(exam.application_deadline) : null;
  const closed = daysLeft !== null && daysLeft < 0;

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
          {page.kicker}
        </p>
        <h1 className="mt-2 text-[26px] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-[38px]">
          {page.h1}
        </h1>

        <div className="mt-5 space-y-3">
          {page.intro.map((para, i) => (
            <p key={i} className="text-[15px] leading-relaxed text-ink/80">
              {para}
            </p>
          ))}
        </div>

        {/* apply CTA */}
        <div className="mt-6 border-2 border-dashed border-saffron/50 bg-saffron/5 px-4 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[15.5px] font-bold text-ink">
                {closed
                  ? "Applications for this cycle have closed — the official notification is linked for reference."
                  : "Apply online on the official UPPRPB portal before the last date."}
              </p>
              <p className="mt-0.5 text-[13px] text-ink/65">
                {exam
                  ? `Last date ${formatDateIN(exam.application_deadline)}${daysLeft !== null && daysLeft >= 0 ? ` · ${daysLeft === 0 ? "last day today" : `${daysLeft} days left`}` : ""} · Age ${exam.min_age}–${exam.max_age_general} · ${exam.allowed_degrees?.join(", ") || "Graduation"}`
                  : "OTR (One Time Registration) is mandatory before applying. Check the full eligibility on the detail page."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center rounded-lg bg-saffron px-5 text-[14px] font-bold text-white shadow-[0_2px_0_rgba(0,0,0,.12)]"
              >
                {closed ? "Official portal (closed)" : "Apply online ↗"}
              </a>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center rounded-lg border-2 border-ink bg-white px-4 text-[13.5px] font-bold text-ink"
              >
                Official notification PDF
              </a>
              <Link
                to={detailPath}
                className="inline-flex h-11 items-center rounded-lg border-2 border-line-strong bg-white px-4 text-[13.5px] font-bold text-ink hover:bg-paper"
              >
                Full eligibility detail →
              </Link>
            </div>
          </div>
        </div>

        {/* quick facts */}
        <section className="mt-8">
          <SectionHeading>Important dates & key facts</SectionHeading>
          <div className="mt-3 overflow-hidden rounded-lg border border-line">
            <table className="w-full border-collapse text-left text-[14px]">
              <tbody>
                {page.highlights.map(([label, value]) => (
                  <tr key={label} className="border-t border-line bg-[#fbfaf7] first:border-t-0">
                    <th scope="row" className="w-[38%] px-4 py-2.5 font-semibold text-ink/60">
                      {label}
                    </th>
                    <td className="px-4 py-2.5 text-ink">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* notification tables */}
        {page.tables.map((table) => (
          <section key={table.heading} className="mt-8">
            <SectionHeading>{table.heading}</SectionHeading>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[560px] border-collapse text-left text-[14px]">
                <thead>
                  <tr className="bg-cream text-[11px] font-bold uppercase tracking-[.12em] text-ink/60">
                    {table.head.map((h) => (
                      <th key={h} className="px-4 py-2.5">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, i) => (
                    <tr key={i} className="border-t border-line bg-[#fbfaf7]">
                      {row.map((cell, j) => (
                        <td
                          key={j}
                          className={`px-4 py-2.5 tabular-nums ${j === 0 ? "font-semibold text-ink" : "text-ink/75"}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {table.note && (
                <p className="border-t border-line bg-cream/50 px-4 py-2 text-[12px] leading-relaxed text-ink/55">
                  {table.note}
                </p>
              )}
            </div>
          </section>
        ))}

        {/* bullet sections */}
        {page.sections.map((section) => (
          <section key={section.heading} className="mt-8">
            <SectionHeading>{section.heading}</SectionHeading>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[14.5px] leading-relaxed text-ink/80">
              {section.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        {/* eligibility CTA (same differentiator as the hub pages) */}
        <div className="mt-8 flex flex-wrap items-center gap-3 border-2 border-dashed border-saffron/50 bg-saffron/5 px-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[15.5px] font-bold text-ink">
              📄 Resume upload karo — RozgarBoard batayega aap iske liye eligible ho ya nahi
            </p>
            <p className="mt-0.5 text-[13px] text-ink/65">
              Age, degree aur domicile rules har khuli bharti se check hote hain — free, no signup.
            </p>
          </div>
          <Link
            to="/eligibility"
            className="inline-flex h-11 items-center rounded-lg bg-saffron px-5 text-[14px] font-bold text-white shadow-[0_2px_0_rgba(0,0,0,.12)]"
          >
            Check my eligibility →
          </Link>
        </div>

        {/* photo/signature CTA (same as job detail pages) */}
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-saffron/60 bg-saffron/5 px-4 py-3">
          <p className="min-w-0 flex-1 text-[13.5px] text-ink/75">
            📷 Form ke liye photo / signature sahi size me chahiye?
            <span className="font-semibold text-ink"> Free resizer</span> — exam-form presets,
            in-browser, nothing uploaded.
          </p>
          <a
            href="/tools/photo-signature-resizer"
            className="inline-flex h-9 items-center rounded-lg bg-saffron px-3.5 text-[13px] font-bold text-white"
          >
            Resize photo/signature →
          </a>
        </div>

        {/* FAQ (visible text matches FAQPage schema) */}
        <section className="mt-10 border-t border-line pt-6">
          <SectionHeading>Frequently asked questions</SectionHeading>
          <div className="mt-4 space-y-2">
            {page.faqs.map(([q, a]) => (
              <details key={q} className="rounded-lg border border-line bg-white px-4 py-3">
                <summary className="cursor-pointer text-[14.5px] font-bold text-ink">{q}</summary>
                <p className="mt-2 text-[14px] leading-relaxed text-ink/75">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* sources + related */}
        <section className="mt-10 border-t border-line pt-6">
          <SectionHeading>Sources & related pages</SectionHeading>
          <ul className="mt-3 space-y-2 text-[14.5px] text-ink/80">
            <li>
              Official notification (UPPRPB, Advt. 25/2026):{" "}
              <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {pdfUrl}
              </a>
            </li>
            <li>
              Official application portal:{" "}
              <a href={applyUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {applyUrl}
              </a>
            </li>
            <li>
              <Link to={detailPath} className="underline underline-offset-2">
                RozgarBoard job detail — eligibility rule by rule
              </Link>
            </li>
            <li>
              <Link to="/uttar-pradesh-govt-jobs" className="underline underline-offset-2">
                UP Govt Jobs 2026 — UPPSC, UPSSSC, UP Police ki saari bhartiyan
              </Link>
            </li>
            {exam?.last_checked_at && <li>Last verified: {formatDateIN(exam.last_checked_at)}</li>}
          </ul>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink/55">
            RozgarBoard is an independent tracker and is not associated with UPPRPB. Always
            confirm dates, eligibility and standards in the official notification PDF before
            applying.
          </p>
        </section>

        {/* Telegram CTA */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-govgreen bg-govgreen/5 px-5 py-4">
          <div>
            <p className="text-[15.5px] font-bold text-ink">
              🔔 RozgarBoard Telegram — free job alerts
            </p>
            <p className="mt-0.5 text-[13px] text-ink/65">
              UP Police SI ki exam date / admit card aate hi alert milega — koi update miss nahi hoga.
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
