import { describe, expect, it } from "vitest";
import {
  countClosingWithin,
  daysUntil,
  getClosingSoonExams,
  toFeedExam,
  toOpenFeedExams,
  toOpenLifecycleNotices,
} from "./exams";
import type { ExamNotification, LifecycleNotice } from "../types";

function futureISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const base: ExamNotification = {
  id: "exam-1",
  title: "Test Notification",
  organizing_body: "Staff Selection Commission",
  post_type: "Central Govt",
  notification_date: "2026-11-10",
  application_deadline: futureISO(30),
  exam_date: null,
  official_pdf_url: "https://example.gov.in/notice.pdf",
  apply_url: "https://example.gov.in/apply",
  min_age: 18,
  max_age_general: 27,
  age_cutoff_date: "2026-08-01",
  allowed_degrees: ["Any Graduate"],
  allowed_streams: null,
  min_percentage: "60.00",
  topics: ["Reasoning", "Quant"],
  state_restriction: null,
  allows_final_year: null,
  max_attempts: null,
  source_url: "https://example.gov.in",
  last_checked_at: "2026-11-16",
  is_active: true,
};

describe("toFeedExam", () => {
  it("maps a null state restriction to All India", () => {
    expect(toFeedExam(base).state).toBe("All India");
  });

  it("coerces string percentages from the API", () => {
    expect(toFeedExam(base).minPercentage).toBe(60);
  });

  it("exposes the official apply portal, not the PDF", () => {
    expect(toFeedExam(base).applyUrl).toBe("https://example.gov.in/apply");
    expect(toFeedExam({ ...base, apply_url: null }).applyUrl).toBeNull();
  });

  it("treats a 0 percentage as not stated, never Min 0%", () => {
    expect(toFeedExam({ ...base, min_percentage: "0.00" }).minPercentage).toBeNull();
    expect(toFeedExam({ ...base, min_percentage: 0 }).minPercentage).toBeNull();
  });

  it("keeps allowed streams and topics for the details panel", () => {
    const withStreams = { ...base, allowed_streams: ["Computer Science", "IT"] };
    expect(toFeedExam(withStreams).streams).toEqual(["Computer Science", "IT"]);
    expect(toFeedExam(base).topics).toEqual(["Reasoning", "Quant"]);
  });

});

describe("toOpenFeedExams", () => {
  const row = (over: Partial<ExamNotification>): ExamNotification => ({ ...base, ...over });

  it("drops inactive and closed rows, soonest deadline first", () => {
    const feed = toOpenFeedExams([
      row({ id: "later", application_deadline: futureISO(30) }),
      row({ id: "closed", application_deadline: futureISO(2), window_state: "closed" }),
      row({ id: "inactive", application_deadline: futureISO(1), is_active: false }),
      row({ id: "soon", application_deadline: futureISO(3) }),
      row({ id: "today", application_deadline: futureISO(0) }),
    ]);
    expect(feed.map((e) => e.id)).toEqual(["today", "soon", "later"]);
  });

  it("drops rows expired after prerender even if window_state is stale-open", () => {
    const feed = toOpenFeedExams([
      row({ id: "stale", application_deadline: futureISO(-2), window_state: "open" }),
      row({ id: "live", application_deadline: futureISO(5), window_state: "open" }),
    ]);
    expect(feed.map((e) => e.id)).toEqual(["live"]);
  });
});

describe("homepage open count and closing-soon totals", () => {
  const row = (over: Partial<ExamNotification>): ExamNotification => ({ ...base, ...over });
  const now = new Date(2026, 11, 21, 12, 0, 0); // 21 Dec 2026 local

  it("recomputes the open feed from real deadlines for the supplied clock", () => {
    const rows = Array.from({ length: 84 }, (_, i) =>
      row({
        id: `job-${String(i).padStart(2, "0")}`, // <= 36 chars
        application_deadline: i < 7 ? "2026-12-20" : "2026-12-31",
      }),
    );
    const buildDay = new Date(2026, 11, 20, 12, 0, 0);
    expect(toOpenFeedExams(rows, buildDay)).toHaveLength(84);

    const nextDayOpen = toOpenFeedExams(rows, now);
    expect(nextDayOpen).toHaveLength(77);
    // The count must always equal the rows actually rendered.
    expect(nextDayOpen.every((e) => e.deadlineDays >= 0)).toBe(true);
  });

  it("keeps a job with deadline today open (Last day), drops yesterday", () => {
    const open = toOpenFeedExams(
      [
        row({ id: "yesterday", application_deadline: "2026-12-20" }),
        row({ id: "today", application_deadline: "2026-12-21" }),
      ],
      now,
    );
    expect(open.map((e) => e.id)).toEqual(["today"]);
    expect(open[0].deadlineDays).toBe(0);
  });

  it("reports the full closing-soon total while displaying only the top 5", () => {
    const rows = Array.from({ length: 45 }, (_, i) =>
      row({
        id: `soon-${i}`,
        application_deadline: `2026-12-${String(21 + (i % 10)).padStart(2, "0")}`,
      }),
    );
    // Include rows that must not count: closed and beyond 10 days.
    rows.push(
      row({ id: "closed", application_deadline: "2026-12-20" }),
      row({ id: "later", application_deadline: "2027-01-15" }),
    );
    const open = toOpenFeedExams(rows, now);
    const summary = getClosingSoonExams(open, 10, 5);
    expect(summary.total).toBe(45);
    expect(summary.items).toHaveLength(5);
    expect(summary.items.every((e) => e.deadlineDays >= 0 && e.deadlineDays <= 10)).toBe(true);
    expect(countClosingWithin(open, 10)).toBe(45);
  });
});

describe("toOpenLifecycleNotices", () => {
  const notice = (over: Partial<LifecycleNotice>): LifecycleNotice => ({
    id: "n1",
    kind: "result",
    exam_id: null,
    title: "Test Result 2026",
    organizing_body: "Test Board",
    exam_name: null,
    stage_label: null,
    notification_date: futureISO(2),
    event_date: null,
    official_url: "https://example.gov.in/result",
    source_url: "https://example.gov.in",
    last_checked_at: "2026-12-01",
    is_active: true,
    ...over,
  });

  it("keeps only active notices of the requested kind, newest first", () => {
    const list = toOpenLifecycleNotices(
      [
        notice({ id: "old", notification_date: futureISO(-30) }),
        notice({ id: "key", kind: "answer_key", notification_date: futureISO(0) }),
        notice({ id: "new", notification_date: futureISO(-1) }),
        notice({ id: "inactive", is_active: false, notification_date: futureISO(0) }),
        notice({ id: "expired", notification_date: futureISO(-400) }),
        notice({ id: "undated", notification_date: null }),
      ],
      "result",
    );
    expect(list.map((n) => n.id)).toEqual(["new", "old", "undated"]);
  });

  it("maps announcement recency for the card label", () => {
    const [n] = toOpenLifecycleNotices([notice({ notification_date: futureISO(0) })], "result");
    expect(n.announcedDaysAgo).toBe(0);
    expect(n.isNew).toBe(true);
  });
});

describe("daysUntil", () => {
  it("counts whole days ahead of today", () => {
    const target = new Date();
    target.setDate(target.getDate() + 10);
    const iso = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(
      target.getDate(),
    ).padStart(2, "0")}`;
    expect(daysUntil(iso)).toBe(10);
  });

  it("uses the IST calendar date even when the clock is still on the previous UTC day", () => {
    // 20 Dec 20:00 UTC = 21 Dec 01:30 IST
    const now = new Date("2026-12-20T20:00:00Z");
    expect(daysUntil("2026-12-20", now)).toBe(-1);
    expect(daysUntil("2026-12-21", now)).toBe(0);
  });
});
