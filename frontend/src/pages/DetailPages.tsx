import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import type { AdmitCard, ExamNotification, LifecycleNotice } from "../types";
import {
  formatDateIN,
  todayIST,
  toFeedLifecycleNotice,
  type FeedLifecycleNotice,
} from "../lib/exams";
import { slugFor } from "../lib/slug";
import { getPrerenderData } from "../lib/prerender-data";
import { getAdmitCardByKey, getExamByKey, getLifecycleNoticeByKey, getLifecycleNotices } from "../lib/api";
import { safeUrl } from "../lib/safeUrl";
import { examPageForExamId } from "../seo/exam-pages";
import { jobFaqs } from "../seo/faq";

function initialTodayIST(generatedAt?: string): string {
  if (generatedAt) {
    const d = new Date(generatedAt);
    if (!Number.isNaN(d.getTime())) return todayIST(d);
  }
  return todayIST();
}

function MissingNotice() {
  return (
    <Shell>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Notification not found</h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-ink/70">
        This notification may have been removed, or the link may be out of date.
      </p>
      <Link to="/" className="mt-6 inline-block rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-bold text-white">
        See latest jobs
      </Link>
    </Shell>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <tr className="border-b border-line">
      <th scope="row" className="py-2 pr-4 text-left font-semibold text-ink/60">
        {label}
      </th>
      <td className="py-2 text-left text-ink">{value}</td>
    </tr>
  );
}

function ShareJobButton() {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    // Tag the copied link so we can attribute visits back to job-page shares.
    const url = `${window.location.origin}${window.location.pathname}?utm_source=share&utm_medium=copy_link&utm_campaign=job_detail_share`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      className="mt-4 inline-flex h-10 items-center rounded-lg border-2 border-line px-4 text-[13px] font-bold text-ink hover:border-saffron"
    >
      {copied ? "✓ Link copied" : "Share this job"}
    </button>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto max-w-[900px] px-4 py-8 sm:px-5">
      <nav className="mb-5 text-[12.5px] text-ink/55" aria-label="Breadcrumb">
        <Link to="/" className="underline underline-offset-2">Home</Link>
        <span aria-hidden="true"> / </span>
        <span>Notification</span>
      </nav>
      {children}
    </main>
  );
}

/**
 * Exam journey timeline: application → admit card → answer key → result.
 * Stages without an official notice yet say so plainly — never a guessed date.
 */
function JourneyTimeline({
  exam,
  closed,
  notices,
}: {
  exam: ExamNotification;
  closed: boolean;
  notices: FeedLifecycleNotice[];
}) {
  const answerKeys = notices.filter((n) => n.kind === "answer_key");
  const results = notices.filter((n) => n.kind === "result");
  const stageLink = (n: FeedLifecycleNotice) => (
    <li key={n.id}>
      <Link
        to={`${n.kind === "result" ? "/results" : "/answer-keys"}/${slugFor(n.title, n.id)}`}
        className="font-semibold text-ink underline underline-offset-2"
      >
        {n.title}
      </Link>
      <span className="text-ink/55"> · {formatDateIN(n.notificationISO)}</span>
    </li>
  );
  return (
    <section className="mt-8">
      <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Exam journey</h2>
      <ol className="mt-3 space-y-3">
        <li className="rounded-lg border border-line bg-[#fbfaf7] px-4 py-3">
          <p className="text-[13px] font-bold text-ink">1 · Application</p>
          <p className="mt-0.5 text-[13.5px] text-ink/70">
            {closed
              ? `Applications closed on ${formatDateIN(exam.application_deadline)}.`
              : `Open until ${formatDateIN(exam.application_deadline)}.`}
          </p>
        </li>
        <li className="rounded-lg border border-line bg-[#fbfaf7] px-4 py-3">
          <p className="text-[13px] font-bold text-ink">2 · Admit Card</p>
          <p className="mt-0.5 text-[13.5px] text-ink/70">
            Exam date: {formatDateIN(exam.exam_date)}.{" "}
            <Link to="/admit-cards" className="font-semibold text-ink underline underline-offset-2">
              Check Admit Cards →
            </Link>
          </p>
        </li>
        <li className="rounded-lg border border-line bg-[#fbfaf7] px-4 py-3">
          <p className="text-[13px] font-bold text-ink">3 · Answer Key</p>
          {answerKeys.length > 0 ? (
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[13.5px] text-ink/80">
              {answerKeys.map(stageLink)}
            </ul>
          ) : (
            <p className="mt-0.5 text-[13.5px] text-ink/55">Not published yet. It appears here when the board releases it.</p>
          )}
        </li>
        <li className="rounded-lg border border-line bg-[#fbfaf7] px-4 py-3">
          <p className="text-[13px] font-bold text-ink">4 · Result</p>
          {results.length > 0 ? (
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[13.5px] text-ink/80">
              {results.map(stageLink)}
            </ul>
          ) : (
            <p className="mt-0.5 text-[13.5px] text-ink/55">Not announced yet. Declared results for this exam will be linked here.</p>
          )}
        </li>
      </ol>
    </section>
  );
}

export function JobPage() {
  const { key = "" } = useParams();
  const data = getPrerenderData();
  const [exam, setExam] = useState<ExamNotification | null>(
    () => data?.exam ?? data?.exams?.find((e) => slugFor(e.title, e.id) === key) ?? null,
  );
  const [today, setToday] = useState<string>(() => initialTodayIST(data?.generatedAt));
  useEffect(() => {
    const refresh = () => setToday(todayIST());
    refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const [missing, setMissing] = useState(false);
  const [lifecycleNotices, setLifecycleNotices] = useState<FeedLifecycleNotice[]>(
    () =>
      (data?.lifecycleNotices ?? [])
        .filter((n) => n.exam_id === (data?.exam?.id ?? ""))
        .map(toFeedLifecycleNotice),
  );

  useEffect(() => {
    setMissing(false);
    const initial = data?.exam ?? data?.exams?.find((e) => slugFor(e.title, e.id) === key);
    if (initial || !key) {
      setExam(initial ?? null);
      return;
    }
    let cancelled = false;
    getExamByKey(key)
      .then((row) => {
        if (!cancelled) setExam(row);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Refresh the journey stages from the live API (answer key / result may
  // have been published after this page was prerendered).
  useEffect(() => {
    if (!exam?.id) return;
    let cancelled = false;
    getLifecycleNotices(undefined, exam.id)
      .then((res) => {
        if (!cancelled) setLifecycleNotices(res.notices.map(toFeedLifecycleNotice));
      })
      .catch(() => {
        // Prerendered stages (if any) stay as-is.
      });
    return () => {
      cancelled = true;
    };
  }, [exam?.id]);

  if (missing) return <MissingNotice />;
  if (!exam) {
    return (
      <Shell>
        <p className="text-ink/60">Loading notification…</p>
      </Shell>
    );
  }

  const faqs = jobFaqs(exam);
  const examGuide = examPageForExamId(exam.id);
  const closed = exam.application_deadline < today;
  const related = (data?.exams ?? [])
    .filter((e) => e.id !== exam.id && e.organizing_body === exam.organizing_body)
    .slice(0, 4);

  return (
    <Shell>
      {closed && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line-strong bg-white px-4 py-3 text-[13.5px] font-semibold text-ink/70">
          <span>Closed cycle — kept for reference. Check the official board site for the next notification.</span>
          <Link to="/" className="font-bold text-ink underline underline-offset-2">
            See open jobs →
          </Link>
        </div>
      )}

      <p className="font-mono text-[11px] font-bold uppercase tracking-[.18em] text-saffron">
        {exam.organizing_body}
      </p>
      <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-tight text-ink sm:text-[36px]">
        {exam.title}
      </h1>

      <p className="mt-4 max-w-3xl text-[15.5px] leading-relaxed text-ink/80">
        The application window on file {closed ? "closed" : "closes"} on {formatDateIN(exam.application_deadline)}.
        Candidates need {exam.allowed_degrees?.join(", ") || "the required qualification"} and must be
        between {exam.min_age} and {exam.max_age_general} years old as of {formatDateIN(exam.age_cutoff_date)}.
      </p>
      <ShareJobButton />

      {examGuide && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-saffron/60 bg-saffron/5 px-4 py-3">
          <p className="min-w-0 flex-1 text-[13.5px] text-ink/75">
            📋 <span className="font-semibold text-ink">Complete guide:</span> vacancy breakup,
            fee, exam pattern, PST/PET standards and step-by-step applying.
          </p>
          <Link
            to={examGuide.path}
            className="inline-flex h-9 items-center rounded-lg bg-saffron px-3.5 text-[13px] font-bold text-white"
          >
            UP Police SI 2026-27 guide →
          </Link>
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Key facts</h2>
        <table className="mt-3 w-full text-[14px]">
          <tbody>
            <Fact label="Notification date" value={formatDateIN(exam.notification_date)} />
            <Fact label="Applications open" value={formatDateIN(exam.application_start_date ?? null)} />
            <Fact label="Application deadline" value={formatDateIN(exam.application_deadline)} />
            <Fact label="Exam date" value={formatDateIN(exam.exam_date)} />
            <Fact label="Age band" value={`${exam.min_age}–${exam.max_age_general} years`} />
            <Fact label="Age cutoff date" value={formatDateIN(exam.age_cutoff_date)} />
            <Fact label="Qualification" value={exam.allowed_degrees?.join(", ") || "Not stated"} />
            <Fact
              label="Minimum percentage"
              value={exam.min_percentage ? `${Number(exam.min_percentage)}%` : "Not stated"}
            />
            <Fact label="Domicile" value={exam.state_restriction || "Pan-India"} />
            <Fact
              label="Final-year students"
              value={exam.allows_final_year === null ? "Not stated" : exam.allows_final_year ? "Allowed" : "Not allowed"}
            />
            <Fact
              label="Attempt limit"
              value={exam.max_attempts ? String(exam.max_attempts) : "Not stated"}
            />
            <Fact
              label="Last verified"
              value={formatDateIN(exam.verified_on || exam.last_checked_at)}
            />
          </tbody>
        </table>
      </section>

      <JourneyTimeline exam={exam} closed={closed} notices={lifecycleNotices} />

      <section className="mt-8">
        <h2 className="text-[21px] font-extrabold tracking-tight text-ink">
          Eligibility, rule by rule
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[14.5px] leading-relaxed text-ink/80">
          <li>Age must be between {exam.min_age} and {exam.max_age_general} years on {formatDateIN(exam.age_cutoff_date)}.</li>
          <li>
            Qualification: {exam.allowed_degrees?.join(", ") || "see the official notification"}
            {exam.allowed_streams?.length ? ` in ${exam.allowed_streams.join(", ")}` : ""}.
          </li>
          {exam.min_percentage ? <li>Minimum {Number(exam.min_percentage)}% in the qualifying examination.</li> : null}
          <li>{exam.state_restriction ? `This vacancy is restricted to ${exam.state_restriction}.` : "This is a Pan-India vacancy."}</li>
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-[21px] font-extrabold tracking-tight text-ink">How to apply</h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-ink/80">
          {closed
            ? "Applications for this cycle have closed. The official portal is linked for reference — check it for the next notification."
            : exam.apply_url
              ? "The official application portal is linked below. Apply only through that link."
              : "No application portal is on file. Use the official notification PDF for application instructions."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {safeUrl(exam.apply_url) && (
            <a
              href={safeUrl(exam.apply_url)!}
              target="_blank"
              rel="noopener noreferrer"
              className={
                closed
                  ? "rounded-full border-2 border-ink px-5 py-2.5 text-[13.5px] font-bold text-ink"
                  : "rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-bold text-white"
              }
            >
              {closed ? "Official portal (closed)" : "Apply on official portal"}
            </a>
          )}
          {safeUrl(exam.official_pdf_url) && (
            <a href={safeUrl(exam.official_pdf_url)!} target="_blank" rel="noopener noreferrer" className="rounded-full border-2 border-ink px-5 py-2.5 text-[13.5px] font-bold text-ink">
              Official notification PDF
            </a>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-saffron/60 bg-saffron/5 px-4 py-3">
          <p className="min-w-0 flex-1 text-[13.5px] text-ink/75">
            📷 Form ke liye photo / signature sahi size me chahiye?
            <span className="font-semibold text-ink"> Free resizer</span> — SSC, IBPS, UPSC presets, in-browser, nothing uploaded.
          </p>
          <a
            href="/tools/photo-signature-resizer"
            className="inline-flex h-9 items-center rounded-lg bg-saffron px-3.5 text-[13px] font-bold text-white"
          >
            Resize photo/signature →
          </a>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Sources and verification</h2>
        <ul className="mt-3 space-y-2 text-[14.5px] text-ink/80">
          {safeUrl(exam.source_url) && (
            <li>
              Official source:{" "}
              <a href={safeUrl(exam.source_url)!} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {safeUrl(exam.source_url)}
              </a>
            </li>
          )}
          <li>Last checked: {formatDateIN(exam.last_checked_at)}</li>
          <li>Verification status: {exam.verification_status || "check required"}</li>
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Questions candidates ask</h2>
        <dl className="mt-4 space-y-5">
          {faqs.map(({ question, answer }) => (
            <div key={question}>
              <dt className="text-[14.5px] font-bold text-ink">{question}</dt>
              <dd className="mt-1 text-[14px] leading-relaxed text-ink/70">{answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      {related.length > 0 && (
        <section className="mt-10 border-t border-line pt-6">
          <h2 className="text-[21px] font-extrabold tracking-tight text-ink">More from {exam.organizing_body}</h2>
          <ul className="mt-3 space-y-2">
            {related.map((row) => (
              <li key={row.id}>
                <Link to={`/jobs/${slugFor(row.title, row.id)}`} className="text-[14.5px] underline underline-offset-2">
                  {row.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

export function AdmitCardPage() {
  const { key = "" } = useParams();
  const data = getPrerenderData();
  const [card, setCard] = useState<AdmitCard | null>(
    () => data?.admitCard ?? data?.admitCards?.find((c) => slugFor(c.title, c.id) === key) ?? null,
  );
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setMissing(false);
    const initial = data?.admitCard ?? data?.admitCards?.find((c) => slugFor(c.title, c.id) === key);
    if (initial || !key) {
      setCard(initial ?? null);
      return;
    }
    let cancelled = false;
    getAdmitCardByKey(key)
      .then((row) => {
        if (!cancelled) setCard(row);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (missing) return <MissingNotice />;
  if (!card) {
    return (
      <Shell>
        <p className="text-ink/60">Loading admit card…</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[.18em] text-saffron">
        {card.organizing_body}
      </p>
      <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-tight text-ink sm:text-[36px]">
        {card.title}
      </h1>
      <p className="mt-4 max-w-3xl text-[15.5px] leading-relaxed text-ink/80">
        The exam date on file is {formatDateIN(card.exam_date)}. The link below is the official
        download or candidate portal published by the board — we never substitute a third-party copy.
      </p>
      <section className="mt-8">
        <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Key facts</h2>
        <table className="mt-3 w-full text-[14px]">
          <tbody>
            <Fact label="Organising body" value={card.organizing_body} />
            <Fact label="Exam" value={card.exam_name || "Not stated"} />
            <Fact label="Notice type" value={card.notice_subtype === "exam_city" ? "Exam-city intimation" : "Admit card"} />
            <Fact label="Notification date" value={formatDateIN(card.notification_date)} />
            <Fact label="Exam date" value={formatDateIN(card.exam_date)} />
            <Fact label="Link type" value={card.link_kind || "Notice PDF"} />
            <Fact label="Last checked" value={formatDateIN(card.last_checked_at)} />
          </tbody>
        </table>
      </section>
      {safeUrl(card.admit_url) && (
        <section className="mt-8">
          <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Official download</h2>
          <a href={safeUrl(card.admit_url)!} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-bold text-white">
            Open official link
          </a>
          <p className="mt-3 text-[13.5px] text-ink/60">
            Carry a valid photo ID to the centre. Check your admit card for the reporting time.
          </p>
        </section>
      )}
      {safeUrl(card.source_url) && (
        <section className="mt-8">
          <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Source</h2>
          <a href={safeUrl(card.source_url)!} target="_blank" rel="noopener noreferrer" className="text-[14.5px] underline underline-offset-2">
            {safeUrl(card.source_url)}
          </a>
        </section>
      )}
    </Shell>
  );
}

/** Result / answer-key detail page — mirrors AdmitCardPage. */
export function LifecycleDetailPage() {
  const { key = "" } = useParams();
  const data = getPrerenderData();
  const [notice, setNotice] = useState<LifecycleNotice | null>(
    () =>
      data?.lifecycleNotice ??
      data?.lifecycleNotices?.find((n) => slugFor(n.title, n.id) === key) ??
      null,
  );
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setMissing(false);
    const initial =
      data?.lifecycleNotice ??
      data?.lifecycleNotices?.find((n) => slugFor(n.title, n.id) === key);
    if (initial || !key) {
      setNotice(initial ?? null);
      return;
    }
    let cancelled = false;
    getLifecycleNoticeByKey(key)
      .then((row) => {
        if (!cancelled) setNotice(row);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (missing) return <MissingNotice />;
  if (!notice) {
    return (
      <Shell>
        <p className="text-ink/60">Loading notice…</p>
      </Shell>
    );
  }

  const isResult = notice.kind === "result";
  const sectionPath = isResult ? "/results" : "/answer-keys";
  const sectionLabel = isResult ? "Results" : "Answer Keys";
  const parentExam = data?.exam && data.exam.id === notice.exam_id ? data.exam : null;
  const officialHref = safeUrl(notice.official_url);

  return (
    <Shell>
      <nav className="mb-5 text-[12.5px] text-ink/55" aria-label="Breadcrumb">
        <Link to="/" className="underline underline-offset-2">Home</Link>
        <span aria-hidden="true"> / </span>
        <Link to={sectionPath} className="underline underline-offset-2">{sectionLabel}</Link>
        <span aria-hidden="true"> / </span>
        <span>Notice</span>
      </nav>

      <p className="font-mono text-[11px] font-bold uppercase tracking-[.18em] text-saffron">
        {notice.organizing_body}
      </p>
      <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-tight text-ink sm:text-[36px]">
        {notice.title}
      </h1>
      <p className="mt-4 max-w-3xl text-[15.5px] leading-relaxed text-ink/80">
        {isResult ? "Declared" : "Released"} on {formatDateIN(notice.notification_date)} by{" "}
        {notice.organizing_body}. The link below is the board's own{" "}
        {isResult ? "result" : "answer key"} page — we never substitute a third-party copy.
      </p>

      {parentExam && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-saffron/60 bg-saffron/5 px-4 py-3">
          <p className="min-w-0 flex-1 text-[13.5px] text-ink/75">
            📋 <span className="font-semibold text-ink">Full exam journey:</span> application
            dates, eligibility and every stage of this exam on one page.
          </p>
          <Link
            to={`/jobs/${slugFor(parentExam.title, parentExam.id)}`}
            className="inline-flex h-9 items-center rounded-lg bg-saffron px-3.5 text-[13px] font-bold text-white"
          >
            View exam page →
          </Link>
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Key facts</h2>
        <table className="mt-3 w-full text-[14px]">
          <tbody>
            <Fact label="Organising body" value={notice.organizing_body} />
            <Fact label="Exam" value={notice.exam_name || "Not stated"} />
            <Fact label="Stage" value={notice.stage_label || (isResult ? "Result" : "Answer Key")} />
            <Fact label={isResult ? "Declared date" : "Released date"} value={formatDateIN(notice.notification_date)} />
            {notice.event_date && (
              <Fact
                label={isResult ? "Check before" : "Objection last date"}
                value={formatDateIN(notice.event_date)}
              />
            )}
            <Fact label="Last checked" value={formatDateIN(notice.last_checked_at)} />
          </tbody>
        </table>
      </section>

      {officialHref && (
        <section className="mt-8">
          <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Official link</h2>
          <a href={officialHref} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-bold text-white">
            {isResult ? "Check official result ↗" : "Download answer key ↗"}
          </a>
          <p className="mt-3 text-[13.5px] text-ink/60">
            {notice.link_kind === "candidate_portal"
              ? "Keep your registration number and date of birth ready — the board shows the result/key only after candidate login."
              : "If the link does not load, the board's website is the source of truth — availability can change without notice."}
          </p>
        </section>
      )}

      {safeUrl(notice.source_url) && (
        <section className="mt-8">
          <h2 className="text-[21px] font-extrabold tracking-tight text-ink">Source</h2>
          <a href={safeUrl(notice.source_url)!} target="_blank" rel="noopener noreferrer" className="text-[14.5px] underline underline-offset-2">
            {safeUrl(notice.source_url)}
          </a>
        </section>
      )}

      <p className="mt-10">
        <Link to={sectionPath} className="text-[14px] font-semibold text-saffron underline-offset-2 hover:underline">
          ← All {sectionLabel.toLowerCase()}
        </Link>
      </p>
    </Shell>
  );
}
