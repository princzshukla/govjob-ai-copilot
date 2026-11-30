import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { ChevronDown, RefreshCw, Search } from "lucide-react";
import { formatDateIN } from "../../lib/exams";
import type { ExamNotification } from "../../types";

/** Everything the roadmap picker needs from a notification, minus the heavy fields. */
export type RoadmapJob = {
  id: string;
  title: string;
  department: string;
  postType: string;
  /** Computed by the list endpoint: "open" | "closed" | "unknown". */
  windowState: "open" | "closed" | "unknown";
  deadline: string | null;
};

export function toRoadmapJob(e: ExamNotification): RoadmapJob {
  return {
    id: e.id,
    title: e.title,
    department: e.organizing_body ?? "",
    postType: e.post_type ?? "",
    windowState: e.window_state ?? "unknown",
    deadline: e.application_deadline ?? null,
  };
}

function statusText(job: RoadmapJob): string {
  if (job.windowState === "unknown") return "Deadline not announced";
  return `${job.windowState === "open" ? "Closes" : "Closed"} ${formatDateIN(job.deadline)}`;
}

function statusChipClass(state: RoadmapJob["windowState"]): string {
  if (state === "open") return "bg-govgreen/15 text-govgreen";
  if (state === "closed") return "bg-cream text-ink/50";
  return "bg-saffron/20 text-saffron";
}

/**
 * Searchable dropdown of every active job (open windows first, closed cycles
 * after). Data comes from `/eligibility/exams?status=all`, already ordered by
 * the backend, so selecting any job is a single click with no extra request.
 */
export function JobPicker({
  jobs,
  value,
  onChange,
  onRefresh,
  refreshing = false,
}: {
  jobs: RoadmapJob[] | null;
  value: string;
  onChange: (id: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const selected = useMemo(
    () => jobs?.find((j) => j.id === value) ?? null,
    [jobs, value],
  );

  const filtered = useMemo(() => {
    if (!jobs) return [];
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((j) =>
      `${j.title} ${j.department} ${j.postType}`.toLowerCase().includes(q),
    );
  }, [jobs, query]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document
      .getElementById(`${listId}-option-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, listId, open]);

  const choose = (id: string) => {
    onChange(id);
    setQuery("");
    setActive(0);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(Math.max(filtered.length - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const job = filtered[active];
      if (job) choose(job.id);
    }
  };

  return (
    <div ref={rootRef} className="relative w-full sm:w-auto">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-full max-w-[360px] items-center justify-between gap-3 rounded-lg border-2 border-line bg-white px-3 text-left outline-none focus:border-saffron sm:w-[360px]"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold text-ink">
            {selected ? selected.title : jobs === null ? "Loading all jobs…" : "Select a job"}
          </span>
          {selected && (
            <span className="block truncate text-[11px] text-ink/55">
              {selected.department} · {statusText(selected)}
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-ink/50 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-30 w-[min(92vw,26rem)] overflow-hidden rounded-lg border border-line bg-white shadow-xl">
          <div className="border-b border-line p-2">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/40"
              />
              <input
                ref={searchRef}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={
                  filtered[active] ? `${listId}-option-${active}` : undefined
                }
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Search all latest jobs…"
                className="h-10 w-full rounded-md border border-line bg-cream/40 pl-9 pr-3 text-[13.5px] text-ink outline-none placeholder:text-ink/45 focus:border-saffron"
              />
            </div>
          </div>

          <div id={listId} role="listbox" className="max-h-[300px] overflow-y-auto">
            {jobs === null ? (
              <p className="px-3 py-6 text-center text-[13.5px] text-ink/55">
                Loading all latest jobs…
              </p>
            ) : jobs.length === 0 ? (
              <p className="px-3 py-6 text-center text-[13.5px] text-ink/55">
                No jobs available yet — try Refresh.
              </p>
            ) : filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-[13.5px] text-ink/55">
                No jobs match “{query}”.
              </p>
            ) : (
              filtered.map((job, i) => (
                <button
                  key={job.id}
                  id={`${listId}-option-${i}`}
                  type="button"
                  role="option"
                  aria-selected={job.id === value}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(job.id)}
                  className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left ${
                    i === active ? "bg-cream" : "bg-white hover:bg-cream/60"
                  }`}
                >
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-saffron" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold leading-snug text-ink">
                      {job.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-ink/55">
                      {[job.department, job.postType, statusText(job)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${statusChipClass(job.windowState)}`}
                  >
                    {job.windowState === "unknown" ? "No date" : job.windowState}
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-line bg-cream/40 px-3 py-2">
            <span className="text-[11px] text-ink/55">
              {jobs === null
                ? "Loading…"
                : `${filtered.length} of ${jobs.length} latest jobs`}
            </span>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-saffron disabled:opacity-60"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-3 ${refreshing ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
