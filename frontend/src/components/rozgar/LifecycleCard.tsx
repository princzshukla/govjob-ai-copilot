import { useState } from "react";
import type { FeedLifecycleNotice } from "../../lib/exams";
import { formatDateIN } from "../../lib/exams";
import { safeUrl } from "../../lib/safeUrl";
import { Link } from "react-router-dom";
import { slugFor } from "../../lib/slug";

/** Result / answer-key card — official board link only, never a mirror. */
export function LifecycleNoticeCard({ notice }: { notice: FeedLifecycleNotice }) {
  const [open, setOpen] = useState(false);
  const isResult = notice.kind === "result";
  const sectionPath = isResult ? "/results" : "/answer-keys";
  const officialHref = safeUrl(notice.officialUrl);
  const cta = isResult
    ? notice.linkKind === "candidate_portal"
      ? "Open Candidate Login"
      : "Check Official Result"
    : notice.linkKind === "candidate_portal"
      ? "Open Candidate Login"
      : "Download Answer Key";
  const daysAgo =
    notice.announcedDaysAgo === null
      ? null
      : notice.announcedDaysAgo === 0
        ? "declared today"
        : notice.announcedDaysAgo === 1
          ? "declared yesterday"
          : `declared ${notice.announcedDaysAgo} days ago`;

  return (
    <article className="rounded-lg border border-line bg-[#fbfaf7]">
      <div className="px-4 pt-3 sm:px-5 sm:pt-4">
        <div className="flex flex-wrap items-center gap-2">
          {notice.isNew && (
            <span className="rounded bg-govgreen px-1.5 py-0.5 text-[11px] font-bold text-white">NEW</span>
          )}
          <span className="text-[12.5px] text-ink/55">{notice.department}</span>
          {notice.stageLabel && (
            <span className="rounded bg-saffron/15 px-1.5 py-0.5 text-[11px] font-bold text-saffron">
              {notice.stageLabel.toUpperCase()}
            </span>
          )}
          {notice.lastChecked && (
            <span className="ml-auto text-[11.5px] text-ink/45">Last checked {formatDateIN(notice.lastChecked)}</span>
          )}
        </div>

        <h3 className="font-ui mt-1.5 text-[17px] font-bold leading-snug text-ink sm:text-[18px]">
          <Link
            to={`${sectionPath}/${slugFor(notice.title, notice.id)}`}
            className="hover:underline hover:underline-offset-2"
          >
            {notice.title}
          </Link>
        </h3>
        {notice.examName && (
          <p className="mt-1 text-[13px] text-ink/65 sm:text-[14px]">{notice.examName}</p>
        )}
      </div>

      <div className="px-4 pb-3 pt-3 sm:px-5 sm:pb-4">
        <p className="min-h-11 text-[13px] font-semibold leading-snug text-ink/70 sm:text-[14px]">
          {notice.notificationISO ? (
            <>
              {isResult ? "Declared" : "Released"}:{" "}
              <span className="tabular-nums">{formatDateIN(notice.notificationISO)}</span>
              {daysAgo && <span className="text-ink/45"> · {daysAgo}</span>}
              {notice.eventDateISO && (
                <span className="text-ink/45">
                  {" "}· {isResult ? "Check before" : "Objection last date"}: {formatDateIN(notice.eventDateISO)}
                </span>
              )}
            </>
          ) : (
            "Date: check the official notice"
          )}
        </p>
        <div className="mt-2 flex items-center gap-2 sm:mt-0">
          <button
            onClick={() => setOpen((v) => !v)}
            className="h-11 shrink-0 rounded-lg border border-line bg-paper px-4 text-[13.5px] font-semibold text-ink/75 transition-colors hover:border-line-strong hover:text-ink"
            aria-expanded={open}
          >
            {open ? "Hide" : "Details"}
          </button>
          {officialHref ? (
            <a
              href={officialHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-ink px-4 text-[13.5px] font-bold text-white transition-colors hover:bg-saffron sm:flex-none sm:ml-auto"
            >
              {cta}
              <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <span
              className="inline-flex h-11 flex-1 items-center justify-center rounded-lg border border-line text-[13px] font-semibold text-ink/45 sm:flex-none sm:ml-auto sm:px-4"
              title="Official link is not on file yet"
            >
              Link pending
            </span>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-line px-4 py-4 sm:px-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <p className="text-[10.5px] font-bold tracking-[.12em] text-ink/50 uppercase">
                {isResult ? "Declared" : "Released"}
              </p>
              <p className="mt-0.5 text-[13.5px] leading-snug text-ink">{formatDateIN(notice.notificationISO)}</p>
            </div>
            {notice.eventDateISO && (
              <div>
                <p className="text-[10.5px] font-bold tracking-[.12em] text-ink/50 uppercase">
                  {isResult ? "Check before" : "Objection last date"}
                </p>
                <p className="mt-0.5 text-[13.5px] leading-snug text-ink">{formatDateIN(notice.eventDateISO)}</p>
              </div>
            )}
            <div>
              <p className="text-[10.5px] font-bold tracking-[.12em] text-ink/50 uppercase">Last checked</p>
              <p className="mt-0.5 text-[13.5px] leading-snug text-ink">{formatDateIN(notice.lastChecked)}</p>
            </div>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-ink/55">
            {notice.linkKind === "candidate_portal"
              ? "This result/key is available on the board's official portal after candidate login — no public file link exists. Keep your registration number and date of birth ready."
              : `This link opens the board's official ${isResult ? "result" : "answer key"} page. If it does not load, the board's website is the source of truth.`}
          </p>
          {notice.sourceUrl && (
            <a
              href={safeUrl(notice.sourceUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-[13px] font-semibold text-saffron underline-offset-2 hover:underline"
            >
              Source: official notice ↗
            </a>
          )}
        </div>
      )}
    </article>
  );
}
