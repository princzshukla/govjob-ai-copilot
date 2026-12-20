import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError, confirmEmailCode, resendEmailCode } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  isValidOtp,
  RESEND_COOLDOWN_SECONDS,
  sanitizeOtpInput,
} from "../lib/emailVerification";
import { toast } from "../lib/toast";

const input =
  "h-11 w-full rounded-lg border-2 border-line bg-white px-3 text-base tracking-[.3em] text-ink outline-none placeholder:tracking-normal placeholder:text-ink/45 focus:border-saffron sm:text-[14.5px]";
const label = "mb-1 text-[11px] font-bold tracking-[.12em] text-ink/55 uppercase";

const card = "w-full max-w-md rounded-lg border border-line bg-white p-5 shadow-sm";

export function VerifyEmailPage() {
  const navigate = useNavigate();
  const { user, loading, refresh, promptSignIn, signOut } = useAuth();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const verified = !!user?.email_verified;

  useEffect(() => {
    if (verified) navigate("/", { replace: true });
  }, [verified, navigate]);

  // Countdown starts only after a resend succeeds (or returns 429), never on mount.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-12">
        <div className={card}>
          <p className="text-center text-[14px] text-ink/70">Checking your session…</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-12">
        <div className={`${card} space-y-4 text-center`}>
          <h1 className="text-[20px] font-extrabold tracking-tight text-ink">
            Sign in to verify your email
          </h1>
          <p className="text-[13.5px] leading-relaxed text-ink/70">
            Use your RozgarBoard account to continue.
          </p>
          <button
            type="button"
            onClick={() => promptSignIn("login")}
            className="h-12 w-full rounded-lg bg-saffron text-[15px] font-bold text-white shadow-[0_2px_0_rgba(0,0,0,.12)] transition-opacity"
          >
            Sign in
          </button>
        </div>
      </main>
    );
  }

  if (user.email_verified) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-12">
        <div className={card}>
          <p className="text-center text-[14px] text-ink/70">Redirecting…</p>
        </div>
      </main>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidOtp(code)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setSubmitting(true);
    try {
      await confirmEmailCode(code);
      await refresh();
      toast("success", "Email verified");
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the code.");
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    if (resending || cooldown > 0) return;
    setError(null);
    setResending(true);
    try {
      await resendEmailCode();
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast("info", "Code sent", "We sent a new 6-digit code to your email.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
      setError(err instanceof Error ? err.message : "Could not resend the code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-12">
      <div className={`${card} space-y-4`}>
        <div>
          <h1 className="text-[20px] font-extrabold tracking-tight text-ink">
            Verify your email
          </h1>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink/70">
            Enter the 6-digit code we sent to {user.email}.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="verify-email-code" className={label}>
              Verification code
            </label>
            <input
              id="verify-email-code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(sanitizeOtpInput(e.target.value))}
              placeholder="••••••"
              className={input}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-alert/40 bg-alert/10 px-3 py-2 text-[13px] font-medium text-alert"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-lg bg-saffron text-[15px] font-bold text-white shadow-[0_2px_0_rgba(0,0,0,.12)] transition-opacity disabled:opacity-60"
          >
            {submitting ? "Verifying…" : "Verify email"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void resend()}
          disabled={resending || cooldown > 0}
          className="h-11 w-full rounded-lg border-2 border-line bg-white text-[14px] font-bold text-ink transition-colors hover:bg-paper disabled:opacity-60"
        >
          {cooldown > 0
            ? `Resend in ${cooldown}s`
            : resending
              ? "Sending…"
              : "Resend code"}
        </button>

        <p className="text-center text-[13px] text-ink/60">
          Wrong account?{" "}
          <button
            type="button"
            onClick={() => void signOut()}
            className="font-bold text-saffron hover:underline"
          >
            Sign out
          </button>
        </p>
      </div>
    </main>
  );
}
