/**
 * SEO landing pages for the photo/signature resizer tool.
 * Static keyword content + the real board presets + a CTA into the tool.
 */
import { PRESETS } from "../../lib/specs";
import { toolHubForPath } from "../../seo/tool-hubs";

export function ToolHubPage({ path }: { path: string }) {
  const hub = toolHubForPath(path);
  if (!hub) return null;

  const presets = PRESETS.filter((p) => hub.presetLabels.includes(p.label));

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

        {/* preset table */}
        <div className="mt-7 overflow-hidden rounded-lg border border-line">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="bg-cream text-[11px] font-bold uppercase tracking-[.12em] text-ink/60">
                <th className="px-4 py-2.5">Board preset</th>
                <th className="px-4 py-2.5">Pixels</th>
                <th className="px-4 py-2.5">File size</th>
              </tr>
            </thead>
            <tbody>
              {presets.map((p) => (
                <tr key={p.label} className="border-t border-line bg-[#fbfaf7]">
                  <td className="px-4 py-2.5 font-semibold text-ink">{p.label.split(" (")[0]}</td>
                  <td className="px-4 py-2.5 tabular-nums text-ink/75">
                    {p.width}×{p.height}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink/75">
                    {p.minKB}–{p.maxKB} KB
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line bg-cream/50 px-4 py-2 text-[12px] text-ink/55">
            Dimensions are the commonly published limits. Always confirm the exact
            values in your notification PDF — boards change them between cycles.
          </p>
        </div>

        {/* main CTA */}
        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-lg border-2 border-saffron bg-saffron/5 px-5 py-5">
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-extrabold text-ink">
              Resize your photo or signature now — free
            </p>
            <p className="mt-0.5 text-[13.5px] text-ink/65">
              100% in-browser. Your image is never uploaded, stored or seen by anyone.
            </p>
          </div>
          <a
            href="/tools/photo-signature-resizer"
            className="inline-flex h-12 items-center rounded-lg bg-saffron px-6 text-[15px] font-bold text-white shadow-[0_2px_0_rgba(0,0,0,.12)]"
          >
            Open the resizer →
          </a>
        </div>

        {/* FAQ (visible text matches FAQPage schema) */}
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
      </div>
    </main>
  );
}
