/**
 * First-party attribution: remember the first UTM-tagged visit, then link a
 * later signup to it with an anonymous visit id. No cookies beyond the
 * existing session are used, and no IP/user agent is collected.
 *
 * Everything here is browser-only: the same modules are imported by the SSR
 * entry, so `window` must never be touched at module scope.
 */

import * as api from "./api";
import type { AnalyticsEventIn } from "../types";

const STORAGE_KEY = "rozgar:attribution";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;
type UtmKey = (typeof UTM_KEYS)[number];

type Attribution = {
  visit_id: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  first_seen: string;
};

function browser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function newVisitId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function read(): Attribution | null {
  if (!browser()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Attribution>;
    if (!parsed || typeof parsed.visit_id !== "string" || !parsed.visit_id) return null;
    return {
      visit_id: parsed.visit_id.slice(0, 64),
      utm_source: typeof parsed.utm_source === "string" ? parsed.utm_source : null,
      utm_medium: typeof parsed.utm_medium === "string" ? parsed.utm_medium : null,
      utm_campaign: typeof parsed.utm_campaign === "string" ? parsed.utm_campaign : null,
      first_seen: typeof parsed.first_seen === "string" ? parsed.first_seen : "",
    };
  } catch {
    return null;
  }
}

function write(value: Attribution): void {
  if (!browser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Private mode / storage disabled — attribution is best effort only.
  }
}

/** First tagged visit wins; later campaigns never overwrite earlier credit. */
function captureFromUrl(): Attribution | null {
  if (!browser()) return null;
  const current = read();
  const params = new URLSearchParams(window.location.search);
  const tagged = UTM_KEYS.some((key) => params.get(key));
  if (!current && !tagged) return null;

  const next: Attribution = current ?? {
    visit_id: newVisitId(),
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    first_seen: new Date().toISOString(),
  };
  for (const key of UTM_KEYS as readonly UtmKey[]) {
    if (!next[key]) {
      const value = params.get(key)?.trim().slice(0, 128);
      if (value) next[key] = value;
    }
  }
  write(next);
  return next;
}

function send(eventType: AnalyticsEventIn["event_type"]): void {
  const attr = read();
  if (!attr) return;
  const payload: AnalyticsEventIn = {
    event_type: eventType,
    visit_id: attr.visit_id,
    utm_source: attr.utm_source,
    utm_medium: attr.utm_medium,
    utm_campaign: attr.utm_campaign,
    path: window.location.pathname,
  };
  void api.postAnalyticsEvent(payload).catch(() => {
    // Analytics must never block or break the app.
  });
}

let visitTracked = false;

/** Call once on client mount (StrictMode runs effects twice in dev). */
export function trackVisitOnce(): void {
  if (visitTracked || !browser()) return;
  visitTracked = true;
  captureFromUrl();
  send("visit");
}

/** Call after a successful registration; the session cookie links the user. */
export function trackSignup(): void {
  send("signup");
}
