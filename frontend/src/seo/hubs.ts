/**
 * Static SEO hub pages — keyword landing pages for the highest-volume
 * sarkari-naukri searches (state hubs, education hubs, brand terms).
 *
 * Every hub is prerendered with real job links from the live feed, gets its
 * own title/description/H1/FAQs, and lands in sitemap.xml via the build.
 */

export type HubFilter =
  | { kind: "state"; state: string }
  | { kind: "degree"; degree: "10th" | "12th" | "graduate" };

export interface HubDefinition {
  path: string;
  /** <title> — brand + keywords, ~60-90 chars */
  title: string;
  /** meta description — keyword + promise, ~150 chars */
  description: string;
  /** H1 with the exact search phrase */
  h1: string;
  /** kicker line above H1 */
  kicker: string;
  /** intro paragraphs (plain text, no HTML) */
  intro: string[];
  /** boards / exams mentioned in static copy */
  boards: string[];
  filter: HubFilter;
  /** FAQ pairs rendered on the page + FAQPage schema */
  faqs: Array<[string, string]>;
}

export const HUBS: HubDefinition[] = [
  {
    path: "/sarkari-result",
    title: "Sarkari Result 2026 — Latest Sarkari Exam Results & Updates | RozgarBoard",
    description:
      "Sarkari Result 2026: every government exam result, admit card and answer key in one place — SSC, UPSC, Railway, Bank, Police, State PSC. Verified against official boards.",
    h1: "Sarkari Result 2026 — लेटेस्ट सरकारी एग्जाम रिज़ल्ट",
    kicker: "exam results · admit cards · answer keys",
    intro: [
      "Sarkari Result 2026: here you get every government exam update in one place — application forms, admit cards, exam dates and results, each linked to the official board notice or PDF. No fake dates, no copied lists: every entry is checked against the board that published it.",
      "A sarkari exam follows a fixed lifecycle: notification → online form → admit card → exam → answer key → result. RozgarBoard tracks each stage for SSC, UPSC, Railway (RRB/RRC), Bank (IBPS/SBI), Police and every State PSC (UPPSC, BPSC, RPSC, MPPSC…).",
      "The moment a result or answer key is declared, it appears here as an admit-card style update with the official download link, so you never land on a lookalike site or a fake result link.",
    ],
    boards: ["SSC", "UPSC", "RRB", "IBPS", "SBI", "UPPSC", "BPSC", "RPSC", "MPPSC", "UKSSSC"],
    filter: { kind: "state", state: "All India" },
    faqs: [
      [
        "Where do I check my sarkari result 2026?",
        "Always on the official board website — ssc.gov.in, upsc.gov.in, rrbapply.gov.in, ibps.in or your state commission (uppsc.up.nic.in, bpsc.bihar.gov.in). RozgarBoard links the official result page or PDF for every exam it tracks.",
      ],
      [
        "Is RozgarBoard an official sarkari result website?",
        "No. RozgarBoard is an independent tracker that links to official notifications. We are not associated with any government board, and every update carries the official source link for verification.",
      ],
      [
        "How fast are results updated here?",
        "Daily. The site is updated every day from official board notices; each entry shows the date it was last checked against the source.",
      ],
      [
        "Does RozgarBoard charge for results or alerts?",
        "No. Everything is free — results, admit cards, eligibility checks and Telegram alerts. We never ask for money to 'check a result'.",
      ],
    ],
  },
  {
    path: "/sarkari-naukri",
    title: "Sarkari Naukri 2026 — सरकारी नौकरी | Latest Govt Jobs in Hindi | RozgarBoard",
    description:
      "Sarkari Naukri 2026 (सरकारी नौकरी): रोज़ाना अपडेट होने वाली लेटेस्ट सरकारी भर्तियाँ — SSC, UPSC, रेलवे, बैंक, पुलिस। ऑफिशियल PDF के साथ, हिंदी में जानकारी।",
    h1: "Sarkari Naukri 2026 — सरकारी नौकरी की लेटेस्ट भर्तियाँ",
    kicker: "रोज़ाना अपडेट · ऑफिशियल PDF के साथ",
    intro: [
      "Sarkari Naukri 2026 (सरकारी नौकरी): RozgarBoard पर आपको मिलती है हर सरकारी भर्ती की पूरी जानकारी — पद, आयु सीमा, योग्यता, आखिरी तारीख — और साथ में ऑफिशियल नोटिफिकेशन PDF का लिंक, ताकि आप सीधे सरकारी सोर्स से जांच कर सकें।",
      "हम हर भर्ती को रोज़ाना ऑफिशियल बोर्ड की वेबसाइट से मिला कर अपडेट करते हैं — SSC, UPSC, रेलवे (RRB/RRC), बैंक (IBPS/SBI), पुलिस और सभी राज्य आयोग (UPPSC, BPSC, RPSC, MPPSC)।",
      "रेज़्यूमे अपलोड करें और RozgarBoard आपको बता देगा कि आप किन-किन भर्तियों के लिए योग्य हैं — उम्र, डिग्री और स्टेट के नियमों के हिसाब से। फ्री टेलीग्राम अलर्ट से कोई आखिरी तारीख नहीं छूटेगी।",
    ],
    boards: ["SSC", "UPSC", "रेलवे (RRB)", "IBPS", "SBI", "UPPSC", "BPSC", "RPSC", "MPPSC"],
    filter: { kind: "state", state: "All India" },
    faqs: [
      [
        "सरकारी नौकरी की जानकारी कहाँ से मिलेगी?",
        "RozgarBoard.in पर — हर भर्ती ऑफिशियल PDF से जुड़ी होती है। टेलीग्राम चैनल जॉइन करें तो हर नई भर्ती का अलर्ट सीधे फोन पर आएगा।",
      ],
      [
        "क्या RozgarBoard सरकारी वेबसाइट है?",
        "नहीं। RozgarBoard एक स्वतंत्र पोर्टल है जो सरकारी नोटिफिकेशन के लिंक देता है। आवेदन हमेशा ऑफिशियल सरकारी वेबसाइट पर ही करें।",
      ],
      [
        "क्या एलिजिबिलिटी चेक करना फ्री है?",
        "हाँ, बिल्कुल फ्री। रेज़्यूमे अपलोड करें या अपनी जानकारी भरें — RozgarBoard हर खुली भर्ती के नियमों से आपकी प्रोफ़ाइल मिलाएगा।",
      ],
      [
        "12वीं पास और 10वीं पास के लिए नौकरी कैसे खोजें?",
        "होमपेज पर '12th pass' और '10th pass' फिल्टर इस्तेमाल करें, या सीधे 12th Pass Govt Jobs और 10th Pass Govt Jobs पेज खोलें — वहाँ सिर्फ वही भर्तियाँ दिखती हैं जो आपकी योग्यता से मेल खाती हैं।",
      ],
    ],
  },
  {
    path: "/bihar-govt-jobs",
    title: "Bihar Govt Jobs 2026 — बिहार सरकारी नौकरी | Latest Bihar Sarkari Naukri",
    description:
      "Bihar Govt Jobs 2026 (बिहार सरकारी नौकरी): BPSC, Bihar Police, BSSC, Vidhan Sabha, DElEd भर्तियाँ — ऑफिशियल PDF, आयु सीमा और आखिरी तारीख के साथ, रोज़ अपडेट।",
    h1: "Bihar Govt Jobs 2026 — बिहार सरकारी नौकरी की लेटेस्ट भर्तियाँ",
    kicker: "BPSC · Bihar Police · BSSC · Vidhan Sabha",
    intro: [
      "Bihar Govt Jobs 2026 (बिहार सरकारी नौकरी): BPSC, बिहार पुलिस, BSSC, विधान सभा, BSEB DElEd और बिहार सरकार के हर विभाग की लेटेस्ट भर्ती — एक ही पेज पर, ऑफिशियल नोटिफिकेशन के साथ।",
      "हर एंट्री में आपको मिलती है: कुल पद, आयु सीमा (रिलैक्सेशन सहित), योग्यता, आखिरी तारीख और आवेदन का ऑफिशियल लिंक। सभी तारीखें बोर्ड की वेबसाइट से जांची गई हैं।",
      "अपना रेज़्यूमे अपलोड करें — RozgarBoard तुरंत बता देगा कि बिहार की किन-किन भर्तियों के लिए आप योग्य हैं, और कौन सी अभी खुली हैं।",
    ],
    boards: ["BPSC", "Bihar Police (CSBC)", "BSSC", "Bihar Vidhan Sabha", "BSEB", "JSSC (झारखंड के लिए)"],
    filter: { kind: "state", state: "Bihar" },
    faqs: [
      [
        "बिहार में सरकारी नौकरी की जानकारी कहाँ मिलेगी?",
        "बिहार की हर भर्ती की आधिकारिक जानकारी bpsc.bihar.gov.in, csbc.bih.nic.in (पुलिस) और संबंधित विभाग की वेबसाइट पर मिलती है। RozgarBoard इन्हीं सोर्स से डेटा लेकर एक पेज पर दिखाता है।",
      ],
      [
        "BPSC की अगली भर्ती कब आएगी?",
        "BPSC समय-समय पर विज्ञापन जारी करता है। हमारे टेलीग्राम चैनल से जुड़ें — नई BPSC भर्ती आते ही अलर्ट मिलेगा।",
      ],
      [
        "क्या बिहार सरकारी नौकरी के लिए आयु सीमा में छूट मिलती है?",
        "हाँ — बिहार सरकार के नियमों के अनुसार OBC/EWS को 3 साल, SC/ST को 5 साल और दिव्यांग उम्मीदवारों को अतिरिक्त छूट मिलती है। हर भर्ती पेज पर उम्र की जानकारी नोटिफिकेशन से ली गई है।",
      ],
    ],
  },
  {
    path: "/uttar-pradesh-govt-jobs",
    title: "UP Govt Jobs 2026 — उत्तर प्रदेश सरकारी नौकरी | UPPSC, UPSSSC, UP Police",
    description:
      "UP Govt Jobs 2026 (उत्तर प्रदेश सरकारी नौकरी): UPPSC, UPSSSC, UP Police, UPTET की लेटेस्ट भर्तियाँ — ऑफिशियल PDF, तारीखें और एलिजिबिलिटी के साथ।",
    h1: "UP Govt Jobs 2026 — उत्तर प्रदेश सरकारी नौकरी की लेटेस्ट भर्तियाँ",
    kicker: "UPPSC · UPSSSC · UP Police · UPTET",
    intro: [
      "UP Govt Jobs 2026 (उत्तर प्रदेश सरकारी नौकरी): UPPSC, UPSSSC, उत्तर प्रदेश पुलिस (UPPRPB), UPTET, आंगनवाड़ी और प्रदेश के हर विभाग की ताज़ा भर्ती — एक ही जगह, ऑफिशियल नोटिफिकेशन PDF के साथ।",
      "हर भर्ती में दिखता है: कुल पद, आयु सीमा, योग्यता, आखिरी तारीख और आवेदन का सरकारी लिंक — सब कुछ आयोग की वेबसाइट से सत्यापित।",
      "रेज़्यूमे अपलोड कीजिए और RozgarBoard बताएगा कि UP की कौन-सी भर्तियाँ आपके लिए खुली हैं — उम्र, डिग्री और डोमिसाइल के हिसाब से।",
    ],
    boards: ["UPPSC", "UPSSSC", "UPPRPB (UP Police)", "UPESSC", "ICDS (आंगनवाड़ी)"],
    filter: { kind: "state", state: "Uttar Pradesh" },
    faqs: [
      [
        "UP की सरकारी भर्तियों की जानकारी कहाँ से मिलेगी?",
        "आधिकारिक सोर्स हैं: uppsc.up.nic.in, upsssc.gov.in, uppbpb.gov.in और upessc.up.gov.in। RozgarBoard इन्हीं सोर्स से अपडेट लेकर सब एक पेज पर दिखाता है।",
      ],
      [
        "UPSSSC इंटर स्तर की भर्ती कब आती है?",
        "UPSSSC समय-समय पर इंटर (12th) स्तर की भर्तियाँ निकालता है। हमारे टेलीग्राम चैनल से हर नई भर्ती का अलर्ट तुरंत मिलेगा।",
      ],
      [
        "UP Police भर्ती की तैयारी कैसे करूँ?",
        "UP Police सिलेबस के हिसाब से RozgarBoard का AI रोडमैप बनवाएँ — हफ्ते-दर-हफ्ते पढ़ाई का प्लान, बिल्कुल फ्री।",
      ],
    ],
  },
  {
    path: "/rajasthan-govt-jobs",
    title: "Rajasthan Govt Jobs 2026 — राजस्थान सरकारी नौकरी | RSSB, RPSC",
    description:
      "Rajasthan Govt Jobs 2026 (राजस्थान सरकारी नौकरी): RSSB CET, RPSC, Rajasthan Police भर्तियाँ — ऑफिशियल PDF, आयु सीमा और अंतिम तिथि के साथ।",
    h1: "Rajasthan Govt Jobs 2026 — राजस्थान सरकारी नौकरी की लेटेस्ट भर्तियाँ",
    kicker: "RSSB · RPSC · Rajasthan Police",
    intro: [
      "Rajasthan Govt Jobs 2026 (राजस्थान सरकारी नौकरी): RSSB (Rajasthan Staff Selection Board), RPSC और राजस्थान पुलिस की सभी लेटेस्ट भर्तियाँ — ऑफिशियल नोटिफिकेशन, आयु सीमा और आखिरी तारीख के साथ।",
      "हर भर्ती रोज़ाना बोर्ड की वेबसाइट (rssb.rajasthan.gov.in, rpsc.rajasthan.gov.in) से जांची जाती है, ताकि आपको गलत तारीख या फर्जी लिंक न मिले।",
      "अपना रेज़्यूमे अपलोड करें — RozgarBoard राजस्थान की हर खुली भर्ती के नियमों से आपकी प्रोफ़ाइल मिलाकर बताएगा कि आप कहाँ आवेदन कर सकते हैं।",
    ],
    boards: ["RSSB (RSMSSB)", "RPSC", "Rajasthan Police", "RSSB CET"],
    filter: { kind: "state", state: "Rajasthan" },
    faqs: [
      [
        "RSSB CET क्या है?",
        "RSSB CET राजस्थान कर्मचारी चयन बोर्ड की सामान्य पात्रता परीक्षा है — 12th और ग्रेजुएट स्तर की भर्तियों के लिए। CET पास करने के बाद अभ्यर्थी कई पदों के लिए आवेदन कर सकते हैं।",
      ],
      [
        "राजस्थान सरकारी नौकरी की जानकारी कहाँ से लें?",
        "आधिकारिक सोर्स: rssb.rajasthan.gov.in और rpsc.rajasthan.gov.in। RozgarBoard इन्हीं से अपडेट लेता है और फ्री टेलीग्राम अलर्ट भी भेजता है।",
      ],
    ],
  },
  {
    path: "/madhya-pradesh-govt-jobs",
    title: "MP Govt Jobs 2026 — मध्य प्रदेश सरकारी नौकरी | MPESB, MPPSC",
    description:
      "MP Govt Jobs 2026 (मध्य प्रदेश सरकारी नौकरी): MPESB, MPPSC, MP Police की लेटेस्ट भर्तियाँ — ऑफिशियल PDF और अंतिम तिथि के साथ, रोज़ अपडेट।",
    h1: "MP Govt Jobs 2026 — मध्य प्रदेश सरकारी नौकरी की लेटेस्ट भर्तियाँ",
    kicker: "MPESB · MPPSC · MP Police",
    intro: [
      "MP Govt Jobs 2026 (मध्य प्रदेश सरकारी नौकरी): MPESB (कर्मचारी चयन बोर्ड), MPPSC और मध्य प्रदेश पुलिस की सभी ताज़ा भर्तियाँ — एक ही पेज पर, ऑफिशियल नोटिफिकेशन के साथ।",
      "हर एंट्री में कुल पद, आयु सीमा, योग्यता और आखिरी तारीख दिखती है — सब कुछ esb.mp.gov.in और mppsc.mp.gov.in से सत्यापित।",
      "रेज़्यूमे अपलोड करें और RozgarBoard बताएगा कि MP की कौन-सी भर्तियाँ आपकी योग्यता से मेल खाती हैं।",
    ],
    boards: ["MPESB", "MPPSC", "MP Police", "MP High Court"],
    filter: { kind: "state", state: "Madhya Pradesh" },
    faqs: [
      [
        "MPESB भर्ती की जानकारी कहाँ मिलेगी?",
        "आधिकारिक वेबसाइट esb.mp.gov.in पर। RozgarBoard वहीं से अपडेट लेकर हर भर्ती की सारी जानकारी एक पेज पर दिखाता है।",
      ],
      [
        "क्या MP सरकारी नौकरी की एलिजिबिलिटी चेक फ्री है?",
        "हाँ — RozgarBoard पर रेज़्यूमे अपलोड करके MP की सभी खुली भर्तियों के लिए अपनी एलिजिबिलिटी फ्री में चेक करें।",
      ],
    ],
  },
  {
    path: "/10th-pass-govt-jobs",
    title: "10th Pass Govt Jobs 2026 — 10वीं पास सरकारी नौकरी | RozgarBoard",
    description:
      "10th Pass Govt Jobs 2026 (10वीं पास सरकारी नौकरी): रेलवे, पुलिस, डाक, सेना की लेटेस्ट भर्तियाँ — केवल वही जॉब जो 10th पास के लिए खुली हैं, ऑफिशियल PDF के साथ।",
    h1: "10th Pass Govt Jobs 2026 — 10वीं पास के लिए सरकारी नौकरी",
    kicker: "Railway · Police · Postal · Defence",
    intro: [
      "10th Pass Govt Jobs 2026 (10वीं पास सरकारी नौकरी): यह पेज सिर्फ वही भर्तियाँ दिखाता है जिनमें न्यूनतम योग्यता 10वीं (मैट्रिक) है — रेलवे अपरेंटिस, पुलिस कांस्टेबल, डाक विभाग, सेना और कई विभाग।",
      "हर भर्ती में आयु सीमा, आखिरी तारीख और ऑफिशियल नोटिफिकेशन PDF का लिंक दिया गया है — ताकि आप सीधे सरकारी सोर्स से जांच कर सकें।",
      "अपना रेज़्यूमे अपलोड करें और RozgarBoard आपकी उम्र और योग्यता के हिसाब से बताएगा कि कौन-सी भर्तियाँ अभी आपके लिए खुली हैं।",
    ],
    boards: ["RRC (Railway Apprentice)", "SSC MTS", "DSSSB", "Bihar Vidhan Sabha", "India Post"],
    filter: { kind: "degree", degree: "10th" },
    faqs: [
      [
        "10वीं पास के लिए कौन-सी सरकारी नौकरियाँ हैं?",
        "रेलवे अपरेंटिस (RRC), पुलिस कांस्टेबल, SSC MTS, डाक विभाग GDS, सेना GD/Tradesman और राज्य बोर्ड की कई भर्तियाँ 10वीं पास के लिए खुलती हैं। ऊपर लिस्ट में वही भर्तियाँ दिखती हैं जो अभी खुली हैं।",
      ],
      [
        "क्या 10th पास के लिए टेलीग्राम अलर्ट मिल सकता है?",
        "हाँ — RozgarBoard का टेलीग्राम चैनल जॉइन करें, हर नई भर्ती का अलर्ट फ्री मिलेगा।",
      ],
    ],
  },
  {
    path: "/12th-pass-govt-jobs",
    title: "12th Pass Govt Jobs 2026 — 12वीं पास सरकारी नौकरी | RozgarBoard",
    description:
      "12th Pass Govt Jobs 2026 (12वीं पास सरकारी नौकरी): UPSSSC, SSC CHSL, रेलवे, बैंक क्लर्क की लेटेस्ट भर्तियाँ — ऑफिशियल PDF और तारीखों के साथ।",
    h1: "12th Pass Govt Jobs 2026 — 12वीं पास के लिए सरकारी नौकरी",
    kicker: "UPSSSC · SSC CHSL · Railway · Bank Clerk",
    intro: [
      "12th Pass Govt Jobs 2026 (12वीं पास सरकारी नौकरी): यह पेज सिर्फ वही भर्तियाँ दिखाता है जिनमें न्यूनतम योग्यता 12वीं (इंटरमीडिएट) है — UPSSSC इंटर स्तर, SSC CHSL, रेलवे RRB, बैंक क्लर्क और बहुत कुछ।",
      "हर भर्ती में आयु सीमा, आखिरी तारीख और ऑफिशियल नोटिफिकेशन PDF का लिंक है — कोई गेसवर्क नहीं, सब कुछ बोर्ड से सत्यापित।",
      "रेज़्यूमे अपलोड करें और RozgarBoard बताएगा कि 12वीं पास की कौन-सी भर्तियाँ आपकी उम्र और राज्य से मेल खाती हैं।",
    ],
    boards: ["UPSSSC", "SSC CHSL", "RRB (Railway)", "IBPS Clerk", "UPTET"],
    filter: { kind: "degree", degree: "12th" },
    faqs: [
      [
        "12वीं पास के लिए सबसे अच्छी सरकारी नौकरी कौन-सी है?",
        "लोकप्रिय विकल्प: SSC CHSL (LDC/DEO), रेलवे RRB ग्रुप डी/क्लर्क, बैंक क्लर्क, UPSSSC इंटर स्तर पद और पुलिस कांस्टेबल। ऊपर लिस्ट में वही भर्तियाँ हैं जो इस समय खुली हैं।",
      ],
      [
        "क्या 12th पास सरकारी नौकरी की तैयारी का प्लान मिल सकता है?",
        "हाँ — RozgarBoard का AI रोडमैप आपकी परीक्षा के सिलेबस के हिसाब से हफ्ते-दर-हफ्ते पढ़ाई का प्लान बनाता है, बिल्कुल फ्री।",
      ],
    ],
  },
  {
    path: "/graduate-govt-jobs",
    title: "Graduate Govt Jobs 2026 — ग्रेजुएट सरकारी नौकरी | SSC, UPSC, Bank, PSU",
    description:
      "Graduate Govt Jobs 2026 (ग्रेजुएट सरकारी नौकरी): SSC CGL, UPSC, बैंक PO, PSU, राज्य PSC की लेटेस्ट भर्तियाँ — ऑफिशियल PDF और अंतिम तिथि के साथ।",
    h1: "Graduate Govt Jobs 2026 — ग्रेजुएट्स के लिए सरकारी नौकरी",
    kicker: "SSC CGL · UPSC · Bank PO · PSU",
    intro: [
      "Graduate Govt Jobs 2026 (ग्रेजुएट सरकारी नौकरी): SSC CGL, UPSC, बैंक PO/SO, PSU (BHEL, NTPC, IOCL, GAIL…) और राज्य PSC की सभी ग्रेजुएट-स्तर भर्तियाँ — एक ही पेज पर।",
      "हर भर्ती में योग्यता, आयु सीमा, आखिरी तारीख और ऑफिशियल नोटिफिकेशन का लिंक दिया गया है। तारीखें रोज़ाना बोर्ड की वेबसाइट से जांची जाती हैं।",
      "अपना रेज़्यूमे अपलोड करें — RozgarBoard आपकी डिग्री, स्ट्रीम और उम्र के हिसाब से हर खुली ग्रेजुएट भर्ती की एलिजिबिलिटी चेक करेगा और AI स्टडी रोडमैप भी बनाएगा।",
    ],
    boards: ["SSC (CGL/CHSL)", "UPSC", "IBPS/SBI", "BHEL", "NTPC", "IOCL", "GAIL", "UPPSC", "BPSC"],
    filter: { kind: "degree", degree: "graduate" },
    faqs: [
      [
        "ग्रेजुएट्स के लिए कौन-सी सरकारी नौकरियाँ हैं?",
        "SSC CGL, UPSC CSE, बैंक PO/SO, रेलवे RRB NTPC, PSU एग्जीक्यूटिव ट्रेनी (BHEL, NTPC, IOCL) और राज्य PSC की अधिकारी-स्तर भर्तियाँ। ऊपर लिस्ट में वही भर्तियाँ हैं जो अभी खुली हैं।",
      ],
      [
        "क्या RozgarBoard से परीक्षा की तैयारी का प्लान मिल सकता है?",
        "हाँ — अपनी परीक्षा चुनें और RozgarBoard का AI रोडमैप हफ्ते-दर-हफ्ते सिलेबस-वार पढ़ाई का प्लान बना देगा। फ्री।",
      ],
    ],
  },
];

/** Look up a hub by path. */
export function hubForPath(path: string): HubDefinition | undefined {
  return HUBS.find((h) => h.path === path);
}
