/**
 * Dedicated SEO landing pages for single, high-search-volume exams
 * (e.g. /up-police-si-2026) — the exam-specific counterpart of hubs.ts.
 *
 * Every fact here is read from the board's own notification PDF (page
 * references in comments), never from a third-party summary. Each page
 * links to the live job-detail record (`examId`) for the dynamic
 * dates/apply link, so the landing copy and the detail page never drift
 * on the facts that change.
 *
 * Wiring is the same as HUBS: App.tsx routes, meta.ts titles,
 * prerender.mjs routes + FAQ schema, and sitemap.xml all pick these up.
 */

export interface ExamPageTable {
  heading: string;
  head: string[];
  rows: string[][];
  note?: string;
}

export interface ExamPageDefinition {
  path: string;
  /** exam_notifications.id / seed id of the live job this page promotes */
  examId: string;
  /** Fallback detail URL when the live record is not in the prerender payload */
  detailFallbackPath: string;
  title: string;
  description: string;
  h1: string;
  kicker: string;
  intro: string[];
  applyUrl: string;
  officialPdfUrl: string;
  /** label/value rows rendered as the quick-facts table */
  highlights: Array<[string, string]>;
  tables: ExamPageTable[];
  /** headed bullet sections (eligibility, selection, how to apply…) */
  sections: Array<{ heading: string; items: string[] }>;
  /** FAQ pairs rendered on the page + FAQPage schema (must stay identical) */
  faqs: Array<[string, string]>;
}

export const UP_POLICE_SI_2026: ExamPageDefinition = {
  path: "/up-police-si-2026",
  examId: "up-police-si-2026-1668",
  detailFallbackPath:
    "/jobs/up-police-sub-inspector-si-platoon-commander-2026-1-668-posts-advt-25-2026-uppolicesi20261668",
  title:
    "UP Police SI Online Form 2026-27 — 1,668 Sub Inspector & Platoon Commander Posts | RozgarBoard",
  description:
    "UP Police SI Online Form 2026-27: UPPRPB Advt 25/2026 — 1,668 Sub Inspector & Platoon Commander posts. Age 21–28, graduation eligibility, ₹500/₹400 fee, exam pattern, PST/PET standards and the 4 Jan 2027 last date.",
  h1: "UP Police SI 2026-27 Online Form — 1,668 Sub Inspector & Platoon Commander Posts",
  kicker: "UPPRPB · Advt. 25/2026 · यू.पी. पुलिस उप निरीक्षक भर्ती",
  intro: [
    "UP Police SI Online Form 2026-27: उत्तर प्रदेश पुलिस भर्ती एवं प्रोन्नति बोर्ड (UPPRPB) ने Sub Inspector (उप निरीक्षक) और Platoon Commander के 1,668 पदों पर सीधी भर्ती का विज्ञापन जारी कर दिया है — Advt. No. 25/2026, दिनांक 04 दिसम्बर 2026। ऑनलाइन आवेदन 05 दिसम्बर 2026 से शुरू हैं और आखिरी तारीख 04 जनवरी 2027 है। इस पेज पर नोटिफिकेशन PDF से ली गई सारी जानकारी एक जगह है: पदों का ब्रेक-अप, आयु सीमा, योग्यता, फीस, परीक्षा पैटर्न और शारीरिक मानक।",
    "कुल 1,668 पदों में Sub Inspector Civil Police (पुरुष/महिला) के 115, Platoon Commander PAC / Sub Inspector Armed Police (केवल पुरुष) के 1,513 और Platoon Commander / Sub Inspector Special Security Force (केवल पुरुष) के 40 पद हैं। चयन merit-cum-preference पर होगा — आवेदन में पदों की वरीयता (preference order) देना अनिवार्य है और देने के बाद उसे बदला नहीं जा सकता।",
    "आवेदन करने से पहले One Time Registration (OTR) कराना अनिवार्य है। सिर्फ़ वही उम्मीदवार आवेदन करें जिनके पास स्नातक (graduation) की डिग्री या अंकपत्र आवेदन के समय उपलब्ध हो — notification के अनुसार appearing उम्मीदवार पात्र नहीं हैं। नीचे ऑफिशियल नोटिफिकेशन PDF और आवेदन पोर्टल के लिंक दिए गए हैं; आवेदन हमेशा वहीं से करें।",
  ],
  applyUrl: "https://www.upprpb.in/#/auth/landing",
  officialPdfUrl:
    "https://uppbpb.gov.in/FilesUploaded/Notice/1-%20Application%20Form%20Vigyapti%20Dated-04.12.20261e36f29e-6d40-44e1-afef-f0d3ddc6d69f.pdf",
  // §2 schedule (PDF p.2) + §1.1 pay (PDF p.1)
  highlights: [
    ["Total posts", "1,668 (Advt. 25/2026, dated 04 Dec 2026)"],
    ["Applications open", "05 Dec 2026"],
    ["Last date to apply", "04 Jan 2027"],
    ["Fee payment last date", "04 Jan 2027 (fee-adjustment window till 07 Jan 2027)"],
    ["Exam date", "Not announced yet — board will notify on uppbpb.gov.in"],
    ["Age (as on 01 Jul 2026)", "21–28 years (general)"],
    ["Qualification", "Graduation in any discipline from a recognised university"],
    ["Pay scale", "Pay Level-6 matrix: ₹35,400 – ₹1,12,400"],
  ],
  tables: [
    {
      heading: "Post-wise vacancy details (category-wise)",
      head: ["Post", "Who can apply", "UR", "EWS", "OBC", "SC", "ST", "Total"],
      rows: [
        ["Sub Inspector, Civil Police", "Male / Female", "47", "11", "31", "24", "02", "115"],
        ["Platoon Commander PAC / Sub Inspector, Armed Police", "Male only", "607", "151", "408", "317", "30", "1,513"],
        ["Platoon Commander / Sub Inspector, Special Security Force", "Male only", "18", "04", "10", "08", "00", "40"],
      ],
      note: "Category-wise breakup as printed in §1.2 of the official notification (PDF pp.1–2). The board may change vacancy numbers before the exam (§1.3).",
    },
    {
      heading: "Application fee",
      head: ["Category", "Fee"],
      rows: [
        ["General / EWS / OBC", "₹500"],
        ["SC / ST", "₹400"],
      ],
      note: "Fee schedule §2.5 of the notification (PDF p.3). Pay online within the application window.",
    },
    {
      heading: "Written exam pattern — 400 marks, OMR",
      head: ["Section", "Subject", "Questions", "Max marks"],
      rows: [
        ["Section-1", "General Hindi (सामान्य हिन्दी)", "40", "100"],
        ["Section-2", "Basic Law / Constitution / General Knowledge", "40", "100"],
        ["Section-3", "Numerical & Mental Ability", "40", "100"],
        ["Section-4", "Mental Aptitude / Intelligence / Logical Test", "40", "100"],
      ],
      note: "One objective-type paper, OMR (pen-and-paper) based: 160 questions, 400 marks, 2 hours (§3.1, PDF pp.7–8). Qualifying marks: at least 35% in every section and 50% in total, failing which the candidate is not eligible (§3.1(i)). Except General Hindi, questions are in Hindi and English; in case of doubt the English version prevails. Detailed syllabus is Appendix-1 of the notification.",
    },
    {
      heading: "Physical Standard Test (PST) — minimum standards",
      head: ["Candidate", "Height", "Chest / Weight"],
      rows: [
        ["Male — General / OBC / SC", "168 cm", "Chest 79 cm (unexpanded) → 84 cm (expanded)"],
        ["Male — ST", "160 cm", "Chest 77 cm (unexpanded) → 82 cm (expanded)"],
        ["Female — General / OBC / SC", "152 cm", "Minimum weight 40 kg"],
        ["Female — ST", "147 cm", "Minimum weight 40 kg"],
      ],
      note: "Minimum physical standards §3.2(2) (PDF p.11). Chest expansion of at least 5 cm is mandatory. PST is qualifying in nature and is held along with document scrutiny after the written exam.",
    },
    {
      heading: "Physical Efficiency Test (PET) — qualifying race",
      head: ["Candidate", "Race distance", "Maximum time"],
      rows: [
        ["Male", "4.8 km", "28 minutes"],
        ["Female", "2.4 km", "16 minutes"],
      ],
      note: "Physical efficiency test §3.3 (PDF p.12). Candidates who do not finish within the time are out of the selection process at that stage.",
    },
  ],
  sections: [
    {
      heading: "Eligibility — who can apply?",
      items: [
        "Graduation: a bachelor's degree from a university established by law in India, or an equivalent qualification recognised by the government, in any discipline (§2.7).",
        "Final-year / appearing candidates are NOT eligible: you must already hold the required qualification, with its mark sheet or certificate available at the time of applying (§2.7 note (i)).",
        "Age 21–28 years as on 01 July 2026 for the general category — i.e. born between 02 July 1998 and 01 July 2005 for Sub Inspector Civil Police posts, with the post-wise date-of-birth window printed in the §2.10 table of the notification.",
        "Age relaxation: 5 years for SC, ST, OBC and Uttar Pradesh government employees; up to 3 years for ex-servicemen (resultant age not above 31 years as on 01 July 2026), as per the §2.10 table.",
        "Women can apply only for Sub Inspector Civil Police posts. Platoon Commander PAC / Sub Inspector Armed Police and Special Security Force posts are for male candidates only (§1.2 note).",
        "Preferential qualifications (no extra marks — used only to break ties on equal marks): DOEACC/NIELIT 'O' level computer certificate, minimum 2 years' service in the Territorial Army, or NCC 'B' certificate. Only one preferential qualification counts (§2.8).",
      ],
    },
    {
      heading: "Selection process",
      items: [
        "Written examination (400 marks, OMR) for candidates whose applications are found correct (§3.1).",
        "Document scrutiny and Physical Standard Test (PST) for candidates successful in the written exam — qualifying in nature; the board decides how many candidates to call on merit (§3.2).",
        "Physical Efficiency Test (PET) race — qualifying in nature (§3.3).",
        "Medical examination as per the applicable service rules for candidates placed in the selection list (§2.13).",
        "Final selection is made on merit-cum-order-of-preference, based on written-exam marks and the preference order you give in the application form (§2.4). Giving the post preference in the form is mandatory and cannot be changed afterwards.",
      ],
    },
    {
      heading: "How to apply — step by step",
      items: [
        "First complete One Time Registration (OTR) on the UPPRPB portal — it is mandatory before applying (§2.1).",
        "Fill the online application carefully and upload your educational and reservation-related certificates with the form itself; documents submitted through any other means or stage will not be accepted (§2.2).",
        "Give your order of preference for the posts in the form — it is mandatory, you must choose against all available options, and it cannot be changed later (§2.4).",
        "Pay the application fee online (₹500 for General/EWS/OBC, ₹400 for SC/ST) and submit before the last date, 04 January 2027.",
        "Download and keep the official notification PDF (linked below) and re-read the eligibility, age-relaxation table (§2.10) and exam syllabus appendix before submitting.",
      ],
    },
  ],
  faqs: [
    [
      "UP Police SI 2026-27 me total kitne pad hain?",
      "Total 1,668 posts hain (Advt. 25/2026): Sub Inspector Civil Police 115 (पुरुष/महिला), Platoon Commander PAC / Sub Inspector Armed Police 1,513 (केवल पुरुष) aur Platoon Commander / Sub Inspector Special Security Force 40 (केवल पुरुष). Category-wise breakup upar diya gaya hai.",
    ],
    [
      "UP Police SI Online Form 2026-27 ki last date kya hai?",
      "Online apply 05 December 2026 se shuru hai aur last date 04 January 2027 hai. Fee bhi 04 January 2027 tak hi jama hogi. Time par form bhar lein — last day portal par bheed rehti hai.",
    ],
    [
      "UP Police SI ke liye age limit kya hai?",
      "General category ke liye 21–28 saal, age counted as on 01 July 2026. SC, ST, OBC aur UP government employees ko 5 saal ki chhoot milti hai, aur ex-servicemen ko adhiktam 3 saal ki — exact janm-tithi window notification ke §2.10 table me di gayi hai.",
    ],
    [
      "Kya final-year (appearing) candidate UP Police SI ke liye apply kar sakta hai?",
      "Nahi. Notification §2.7 ke note (i) ke anusaar appearing candidates paatra nahi hain — aapke paas graduation ki degree/ankpatra aavedan ke samay uplabdh hona chahiye.",
    ],
    [
      "Kya mahila (female) candidates UP Police SI ke liye apply kar sakti hain?",
      "Haan, lekin sirf Sub Inspector Civil Police posts (115) ke liye, jo पुरुष/महिला dono ke liye hain. Platoon Commander PAC / Sub Inspector Armed Police aur Special Security Force ke pad keval purush candidates ke liye hain.",
    ],
    [
      "UP Police SI 2026-27 ki application fee kitni hai?",
      "General / EWS / OBC ke liye ₹500 aur SC / ST ke liye ₹400 (§2.5). Fee online mode se 04 January 2027 tak jama karni hogi.",
    ],
    [
      "UP Police SI exam pattern kya hai? Qualifying marks kitne chahiye?",
      "Written exam OMR based hai: 4 sections × 40 questions × 100 marks = 160 questions, 400 marks, 2 ghante. Har section me kam se kam 35% aur total me 50% marks lana anivaarya hai, warna candidate paatra nahi hoga. Iske baad document scrutiny + PST, phir PET race (purush 4.8 km/28 min, mahila 2.4 km/16 min) qualifying hai.",
    ],
    [
      "UP Police SI Online Form kahan se bharein? Official website kya hai?",
      "Sirf official UPPRPB portal (upprpb.in) se bharein — apply link is page par bhi diya hai. Pehle One Time Registration (OTR) karna hoga, phir form bhar kar fee jama karein. Official notification PDF ka link bhi neeche diya gaya hai; form bharne se pehle use zaroor padhein.",
    ],
  ],
};

export const EXAM_PAGES: ExamPageDefinition[] = [UP_POLICE_SI_2026];

/** Look up an exam page by path. */
export function examPageForPath(path: string): ExamPageDefinition | undefined {
  return EXAM_PAGES.find((p) => p.path === path);
}

/** Look up the exam SEO guide for a live job id (detail-page cross-link). */
export function examPageForExamId(examId: string): ExamPageDefinition | undefined {
  return EXAM_PAGES.find((p) => p.examId === examId);
}
