/**
 * Static SEO landing pages for the photo/signature resizer tool.
 *
 * The resizer itself lives at /tools/photo-signature-resizer (a client-side
 * canvas tool, nothing is uploaded). These pages capture the very high-volume
 * "resize photo/signature for exam form" searches and push visitors into the
 * free tool — exactly the play sarkariresult's 'Tools' site runs, but free
 * and privacy-first.
 */

export interface ToolHubDefinition {
  path: string;
  title: string;
  description: string;
  h1: string;
  kicker: string;
  intro: string[];
  /** preset labels from lib/specs.ts PRESETS to feature on the page */
  presetLabels: string[];
  faqs: Array<[string, string]>;
}

export const TOOL_HUBS: ToolHubDefinition[] = [
  {
    path: "/tools/photo-resize-online",
    title: "Photo Resize Online for Exam Form — 20KB to 50KB, Free | RozgarBoard",
    description:
      "Resize your photo online for SSC, IBPS, UPSC exam forms — correct pixels and KB, free. Works in your browser; your photo is never uploaded anywhere.",
    h1: "Photo Resize Online for Exam Form — SSC, IBPS, UPSC",
    kicker: "free · in-browser · no upload",
    intro: [
      "Photo Resize Online for exam forms: government portals reject thousands of applications every cycle just because the photo is a few KB too big or a few pixels off. RozgarBoard's free resizer fixes dimensions and file size (20–50 KB) in your browser in seconds.",
      "Your photo is processed on your own device with the Canvas API — it is never uploaded to any server, so there is nothing to be stored, logged or misused. Compare that with sketchy 'resize' sites that keep a copy of your photograph.",
      "Pick the preset for your board (SSC 350×450, IBPS 200×230, UPSC 350×350) or set custom dimensions, and the tool compresses the JPEG to the exact KB window the form accepts.",
    ],
    presetLabels: ["SSC Photo (350×450, 20–50 KB)", "IBPS Photo (200×230, 20–50 KB)", "UPSC Photo (350×350, 20–300 KB)"],
    faqs: [
      [
        "How do I resize my photo to 20KB–50KB for an exam form?",
        "Open the RozgarBoard resizer, choose your board's preset (or set custom width, height and KB), upload the photo, and download the compressed JPEG. Everything runs in your browser.",
      ],
      [
        "Is the photo uploaded to a server?",
        "No. The resizer uses the browser Canvas API only. Your photo never leaves your device.",
      ],
      [
        "What is the correct SSC photo size?",
        "The common SSC requirement is 350×450 pixels at 20–50 KB, but always confirm against the notification PDF of your exam cycle — requirements change.",
      ],
      [
        "Why does the form keep rejecting my photo?",
        "Usually the KB range, the pixel dimensions, or the background. The tool fixes size and dimensions; use a plain white/light background with no shadows or glasses.",
      ],
    ],
  },
  {
    path: "/tools/signature-resize-online",
    title: "Signature Resize Online — 10KB to 20KB for SSC, IBPS, UPSC | RozgarBoard",
    description:
      "Resize your signature online for government exam forms — SSC 280×120, IBPS 140×60, UPSC 350×150. Free, in-browser, nothing uploaded. Name & date option included.",
    h1: "Signature Resize Online — सही साइज़ में सिग्नेचर, फ्री",
    kicker: "free · in-browser · name & date option",
    intro: [
      "Signature Resize Online for exam forms: SSC wants 280×120 at 10–20 KB, IBPS wants 140×60, UPSC wants 350×150 — getting the signature file size wrong is one of the most common form-rejection reasons. RozgarBoard's free tool resizes your signature to the exact pixels and KB in seconds.",
      "Sign on white paper, take a clear photo with your phone, upload it, and the tool crops, resizes and compresses it in your browser. Nothing is uploaded to any server.",
      "Many boards want your name and the date below the signature — the tool can add that text for you before you download.",
    ],
    presetLabels: ["SSC Signature (280×120, 10–20 KB)", "IBPS Signature (140×60, 10–20 KB)", "UPSC Signature (350×150, 20–300 KB)"],
    faqs: [
      [
        "How do I resize my signature to 10KB–20KB?",
        "Open the RozgarBoard signature resizer, pick your board preset (SSC/IBPS/UPSC), upload a photo of your signature, and download the compressed JPEG. All processing is in-browser.",
      ],
      [
        "Does the signature need my name and date?",
        "Many boards ask you to sign on white paper with your name and date written below. The tool can add that text; check your notification for the exact wording required.",
      ],
      [
        "Is my signature stored anywhere?",
        "No. The tool runs entirely on your device with the Canvas API — no server upload, no storage.",
      ],
      [
        "What pen should I use for the signature?",
        "A black or dark-blue ballpoint pen on plain white paper, signed in a single continuous stroke. Blurred or photographed-at-an-angle signatures often fail verification.",
      ],
    ],
  },
  {
    path: "/tools/ssc-photo-signature-size",
    title: "SSC Photo & Signature Size 2026 — Correct Dimensions + Free Resizer",
    description:
      "SSC photo and signature size 2026: photo 350×450 (20–50 KB), signature 280×120 (10–20 KB). Free in-browser resizer for SSC CGL, CHSL, MTS and JE forms.",
    h1: "SSC Photo & Signature Size 2026 — सही साइज़ + फ्री रिसाइज़र",
    kicker: "SSC CGL · CHSL · MTS · JE",
    intro: [
      "SSC Photo & Signature Size 2026: for SSC CGL, CHSL, MTS, JE and every other SSC online form, the standard photo requirement is 350×450 pixels at 20–50 KB, and the signature is 280×120 pixels at 10–20 KB. Applications with wrong-sized images are rejected outright.",
      "RozgarBoard's free resizer has the SSC presets built in — upload your photo or signature, and the tool outputs the exact dimensions and KB window the SSC portal accepts. Everything runs in your browser; nothing is uploaded.",
      "Always cross-check the exact limits printed in your notification PDF, because SSC can change them between cycles. The tool also has a custom mode for any other board.",
    ],
    presetLabels: ["SSC Photo (350×450, 20–50 KB)", "SSC Signature (280×120, 10–20 KB)"],
    faqs: [
      [
        "What is the SSC photo size for 2026?",
        "The standard SSC requirement is 350×450 pixels at 20–50 KB. Confirm the exact limits in the notification PDF for your exam — the resizer has this preset plus a custom mode.",
      ],
      [
        "What is the SSC signature size?",
        "280×120 pixels at 10–20 KB is the common requirement. Sign on white paper with a dark pen, and the tool will resize and compress it for you.",
      ],
      [
        "Can I use a mobile photo for the SSC form?",
        "Yes — take the photo against a plain light background and resize it in the tool. The output is a JPEG, which the SSC portal accepts.",
      ],
      [
        "Does the tool upload my photo or signature?",
        "No. All processing happens in your browser with the Canvas API. Nothing is sent to any server.",
      ],
    ],
  },
];

/** Look up a tool hub by path. */
export function toolHubForPath(path: string): ToolHubDefinition | undefined {
  return TOOL_HUBS.find((h) => h.path === path);
}
