import { useAuth } from "../../lib/auth";

export function Footer() {
  const { promptSignIn } = useAuth();

  return (
    <footer className="border-t-2 border-ink bg-cream">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-5">
        {/* main slab */}
        <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr]">
          {/* brand */}
          <div>
            <p className="flex items-center gap-3">
              <span className="flex h-10 w-1.5 flex-col overflow-hidden rounded-full" aria-hidden="true">
                <span className="flex-1 bg-saffron" />
                <span className="flex-1 bg-white" />
                <span className="flex-1 bg-govgreen" />
              </span>
              <span className="text-[24px] font-extrabold tracking-tight text-ink">
                Rozgar<span className="text-saffron">Board</span>
              </span>
            </p>
            <p className="mt-3 max-w-sm text-[14.5px] leading-relaxed text-ink/75">
              Government jobs, without the noise — every notification linked to the
              official PDF, checked against you in seconds.
            </p>
            <p className="mt-4 flex items-center gap-2 text-[12.5px] text-ink/60">
              <span className="size-1.5 rounded-full bg-govgreen" aria-hidden="true" />
              Sourced from official notifications · Updated daily · Official PDF linked
              on every job
            </p>
          </div>

          {/* alerts */}
          <div>
            <p className="font-mono text-[11px] font-bold tracking-[.14em] text-ink/50 uppercase">
              Notifications
            </p>
            <p className="mt-3 text-[14.5px] leading-snug text-ink/80">
              Get a Telegram message the moment a deadline you care about is close.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href="https://t.me/+7BlJ9BrUVYo2ZTQ1"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center rounded-lg bg-govgreen px-4 text-[13.5px] font-bold text-white transition-transform hover:-translate-y-0.5"
              >
                Join job alerts channel →
              </a>
              <button
                onClick={() => promptSignIn("login")}
                className="inline-flex h-11 items-center rounded-lg bg-saffron px-4 text-[13.5px] font-bold text-white transition-transform hover:-translate-y-0.5"
              >
                Get personal alerts →
              </button>
            </div>
            <p className="mt-5 text-[12px] text-ink/55">
              You can unlink any time from <span className="font-semibold">My account</span>.
            </p>
          </div>
        </div>

        {/* bottom bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-[12px] text-ink/55">
          <p className="flex flex-wrap items-center gap-3">
            <span>© 2026 RozgarBoard · Government jobs in India</span>
            <a href="/privacy" className="font-semibold hover:text-ink hover:underline">
              Privacy policy
            </a>
          </p>
          <p className="flex flex-wrap gap-2">
            {[
              ["SSC", "https://ssc.gov.in"],
              ["UPSC", "https://www.upsc.gov.in"],
              ["IBPS", "https://www.ibps.in"],
              ["RRB", "https://www.rrb.gov.in"],
            ].map(([label, href]) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 hover:text-ink"
              >
                {label}
              </a>
            ))}
          </p>
        </div>

        {/* hub links: internal linking to the SEO landing pages */}
        <nav
          aria-label="Popular searches"
          className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line py-3 text-[12.5px] text-ink/60"
        >
          {[
            ["Sarkari Result 2026", "/sarkari-result"],
            ["Results", "/results"],
            ["Answer Keys", "/answer-keys"],
            ["Admit Cards", "/admit-cards"],
            ["Sarkari Naukri (हिंदी)", "/sarkari-naukri"],
            ["Bihar Govt Jobs", "/bihar-govt-jobs"],
            ["UP Govt Jobs", "/uttar-pradesh-govt-jobs"],
            ["UP Police SI 2026-27", "/up-police-si-2026"],
            ["Rajasthan Govt Jobs", "/rajasthan-govt-jobs"],
            ["MP Govt Jobs", "/madhya-pradesh-govt-jobs"],
            ["10th Pass Jobs", "/10th-pass-govt-jobs"],
            ["12th Pass Jobs", "/12th-pass-govt-jobs"],
            ["Graduate Jobs", "/graduate-govt-jobs"],
            ["Photo Resize Online", "/tools/photo-resize-online"],
            ["Signature Resize Online", "/tools/signature-resize-online"],
            ["SSC Photo & Signature Size", "/tools/ssc-photo-signature-size"],
          ].map(([label, href]) => (
            <a key={href} href={href} className="hover:text-ink hover:underline">
              {label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
