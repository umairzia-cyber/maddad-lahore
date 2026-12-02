/**
 * Madadgaar Lahore — Bilingual Internationalization Engine
 * Natural Urdu (اردو) and English copy for Lahore's open local services & gigs marketplace.
 */

export type Locale = "en" | "ur";
export const LOCALE_DIR: Record<Locale, "ltr" | "rtl"> = { en: "ltr", ur: "rtl" };

export const en = {
  // Brand & Header
  "brand.name": "Madadgaar",
  "brand.urdu": "مددگار",
  "brand.tagline": "Lahore · Local help, made simple",
  "nav.marketplace": "Explore",
  "nav.post": "Post a request",
  "nav.find_work": "Find work",
  "nav.technician_portal": "Provider portal",
  "nav.dashboard": "My activity",
  "nav.notifications": "Notifications",
  "nav.signin": "Sign in",
  "nav.signout": "Sign out",
  "nav.account": "Account",
  "nav.admin": "Moderation",
  "nav.language": "Language",

  // Hero
  "hero.eyebrow": "LAHORE'S OPEN LOCAL MARKETPLACE",
  "hero.title": "Need local help in Lahore? Find anyone, for anything.",
  "hero.subtitle": "From mehndi, maids, darzi, and home tuition to shifting, events, repairs, and local gigs — compare private quotes across Lahore.",
  "hero.cta_post": "Post a request →",
  "hero.cta_worker": "Offer your services",
  "hero.perks": "Compare private quotes · Address stays hidden · Direct pay",
  "hero.privacy_badge": "Your street address stays private until you hire someone.",
  "hero.privacy_sub": "Only your general Lahore neighbourhood is shown publicly. Exact address unlocks only for the single provider you choose.",

  // Category choices
  "cat.choose_title": "What do you need help with?",
  "cat.plumbing_title": "Plumbing",
  "cat.plumbing_urdu": "پلمبنگ و سینیٹری",
  "cat.plumbing_desc": "Tap, pipe, leak, motor, geyser",
  "cat.electrical_title": "Electrical",
  "cat.electrical_urdu": "الیکٹریکل و یو پی ایس",
  "cat.electrical_desc": "Wiring, switch, fan, UPS, solar",

  // How it works
  "hiw.title": "How Madadgaar works in Lahore",
  "hiw.step1_title": "1. Post what you need",
  "hiw.step1_desc": "Pick a category and your Lahore area (e.g. Johar Town, Gulberg, DHA). Explain what you need in plain words.",
  "hiw.step2_title": "2. Compare private quotes",
  "hiw.step2_desc": "Local providers send clear quotes with rates and availability. No middlemen and zero platform commission.",
  "hiw.step3_title": "3. Hire with confidence",
  "hiw.step3_desc": "Choose who you trust. Your exact address unlocks only for the person you hire. Settle directly via Cash, Raast, JazzCash, or EasyPaisa.",

  // Empty state & activity
  "empty.no_jobs_title": "Be the first to post a request in your area",
  "empty.no_jobs_desc": "Local providers across Lahore are ready to respond — whether you need a darzi, mehndi artist, home tutor, maid, loader, or repair.",
  "empty.post_button": "Post a request now (Free)",
  "empty.examples_title": "Typical local rates across Lahore (guide only):",
  "empty.ex_motor": "Ladies suit stitching / darzi visit: Rs 1,200 – 4,000",
  "empty.ex_tap": "Home salon / party mehndi booking: Rs 1,500 – 6,000",
  "empty.ex_fan": "Suzuki loader + shifting helpers: Rs 3,000 – 10,000",
  "empty.ex_geyser": "AC service, plumbing, or home repair: Rs 1,500 – 4,500",

  // Trust & Safety
  "trust.title": "Real safeguards for everyday peace of mind",
  "trust.subtitle": "We keep privacy and accountability simple and transparent:",
  "trust.phone_title": "Phone Verified",
  "trust.phone_desc": "Every account confirms an active Pakistani mobile number with a 6-digit OTP.",
  "trust.id_title": "Optional ID Review",
  "trust.id_desc": "Submitted CNIC documents are manually reviewed by our Lahore moderation team to deter spam.",
  "trust.skills_title": "Clear Categories & Experience",
  "trust.skills_desc": "Providers list their offered services, years of experience, and Lahore coverage areas on their profile.",
  "trust.reviews_title": "Real Completed-Booking Reviews",
  "trust.reviews_desc": "Ratings and reviews can only be submitted after a real booking is confirmed complete.",
  "trust.privacy_guarantee_title": "Server-Enforced Address Privacy",
  "trust.privacy_guarantee_desc": "Our backend blocks access to your exact street address unless you personally accept that provider's quote.",
  "trust.report_button": "Report a problem or suspicious activity",

  // Provider recruitment
  "recruitment.title": "Offer a skill or local service in Lahore?",
  "recruitment.desc": "Connect directly with clients across your Lahore neighbourhoods — from tailoring, tutoring, and salon work to shifting, events, and repairs. Keep 100% of your earnings.",
  "recruitment.btn": "Offer Your Services →",

  // Customer Posting Flow
  "post.step1_title": "What do you need help with?",
  "post.step1_sub": "Pick the closest category. You can share full details in the next step.",
  "post.choose_trade": "Category",
  "post.problem_label": "What do you need?",
  "post.area_label": "Which area of Lahore?",
  "post.urgency_label": "When do you need help?",
  "post.urgency_asap": "Urgent — as soon as possible",
  "post.urgency_today": "Today",
  "post.urgency_tomorrow": "Tomorrow",
  "post.urgency_anytime": "Flexible / any suitable time",
  "post.next_btn": "Continue to details →",
  "post.back_btn": "← Back",
  "post.details_label": "Details & requirements",
  "post.details_placeholder": "Describe what you need in plain words (e.g. ladies darzi for 3 suits, O-Level maths tutor, bridal mehndi, or house shifting)...",
  "post.landmark_label": "Approximate landmark / block",
  "post.landmark_placeholder": "e.g. Near Liberty Market, Block C (Do not enter house number yet)",
  "post.landmark_hint": "Your exact street & house address is collected ONLY when you hire someone.",
  "post.phone_label": "Your mobile number (private — for quote alerts)",
  "post.budget_label": "Expected budget (Rs, optional)",
  "post.electrical_safety_title": "⚠️ Safety reminder for electrical or gas work",
  "post.electrical_safety_body": "If you smell burning, gas, or see sparking wires, turn off the main switch or gas valve immediately before waiting for help.",
  "post.submit_btn": "Post request (Free)",
  "post.summary_title": "Review your listing",
  "post.free_notice": "Posting is 100% free. You are never obligated to accept any quote.",

  // Quote comparison
  "quote.title": "Compare private quotes",
  "quote.empty": "No quotes received yet. Nearby local providers in your area have been alerted.",
  "quote.labour_only": "Service fee only (extras separate)",
  "quote.parts_included": "All-inclusive quote",
  "quote.inspection_fee": "Visit / consultation fee",
  "quote.accept_btn": "Accept quote & hire",
  "quote.accept_modal_title": "Confirm hire & share address",
  "quote.accept_modal_body": "Enter your exact street address. It will be unlocked exclusively for the provider you hire.",
  "quote.exact_address_label": "House number & street address:",
  "quote.exact_address_placeholder": "e.g. House 24-B, Street 3, Sector G, Johar Town",

  // Report Modal
  "report.modal_title": "Report an issue / مسئلہ رپورٹ کریں",
  "report.type_noshow": "Did not show up (وقت پر نہیں آئے)",
  "report.type_overcharge": "Misleading quote or unexpected extra charges (اضافی یا غلط چارجز)",
  "report.type_harassment": "Harassment or inappropriate behaviour (نامناسب رویہ یا دھمکی)",
  "report.type_fake": "Fake profile or fraudulent listing (جعلی اکاؤنٹ یا اشتہار)",
  "report.type_safety": "Safety concern (حفاظتی مسئلہ)",
  "report.type_other": "Other issue (کوئی اور مسئلہ)",
  "report.details_label": "Describe what happened:",
  "report.submit_btn": "Submit report to moderators",
  "report.success": "Your report has been submitted to Lahore moderation. Reference logged.",

  // Footer
  "footer.rights": "© Madadgaar Lahore · Open local services & gigs marketplace for Lahore.",
  "footer.direct_pay": "Direct settlement: clients and independent providers settle directly upon completion.",
  "footer.safety": "Safety guidelines",
  "footer.terms": "Terms of service",
  "footer.privacy": "Privacy policy",
  "footer.help": "Help & support",
} as const;

export const ur: Record<keyof typeof en, string> = {
  // Brand & Header
  "brand.name": "مددگار",
  "brand.urdu": "مددگار",
  "brand.tagline": "لاہور · ہر روزمرہ کی سروس اور مدد",
  "nav.marketplace": "مارکیٹ پلیس",
  "nav.post": "درخواست پوسٹ کریں",
  "nav.find_work": "کام تلاش کریں",
  "nav.technician_portal": "پرووائیڈر پورٹل",
  "nav.dashboard": "میری سرگرمیاں",
  "nav.notifications": "اطلاعات",
  "nav.signin": "لاگ ان",
  "nav.signout": "لاگ آؤٹ",
  "nav.account": "اکاؤنٹ",
  "nav.admin": "انتظامیہ",
  "nav.language": "زبان",

  // Hero
  "hero.eyebrow": "لاہور کی اوپن لوکل سروسز مارکیٹ پلیس",
  "hero.title": "لاہور میں کسی بھی کام یا سروس کی ضرورت ہے؟",
  "hero.subtitle": "مہندی، ہوم سیلون، صفائی، درزی، ٹیوشن، شفٹنگ، ایونٹس، مرمت یا کوئی بھی مقامی کام — قریبی سروس فراہم کنندگان سے براہ راست ریٹ حاصل کریں۔",
  "hero.cta_post": "درخواست پوسٹ کریں ←",
  "hero.cta_worker": "اپنی سروس پیش کریں",
  "hero.perks": "پرائیویٹ ریٹس کا موازنہ · محفوظ ایڈریس · براہِ راست ادائیگی",
  "hero.privacy_badge": "آپ کا مکمل پتہ اس وقت تک خفیہ رہتا ہے جب تک آپ کسی کو منتخب نہیں کرتے۔",
  "hero.privacy_sub": "پبلک لسٹنگ پر صرف آپ کا علاقہ نظر آتا ہے۔ مکمل پتہ صرف اس فرد کو ملتا ہے جسے آپ خود ہائر کرتے ہیں۔",

  // Category choices
  "cat.choose_title": "آپ کو کس کام میں مدد چاہیے؟",
  "cat.plumbing_title": "پلمبنگ و سینیٹری",
  "cat.plumbing_urdu": "پلمبنگ",
  "cat.plumbing_desc": "نل، پائپ لیکیج، پانی کی موٹر، گیزر",
  "cat.electrical_title": "الیکٹریکل و یو پی ایس",
  "cat.electrical_urdu": "الیکٹریکل",
  "cat.electrical_desc": "وائرنگ، پنکھا، یو پی ایس، سولر، بریکر",

  // How it works
  "hiw.title": "مددگار لاہور کیسے کام کرتا ہے",
  "hiw.step1_title": "1. اپنی ضرورت پوسٹ کریں",
  "hiw.step1_desc": "کیٹیگری اور لاہور کا علاقہ منتخب کریں (جیسے جوہر ٹاؤن، گلبرگ، ڈی ایچ اے) اور سادہ الفاظ میں تفصیل لکھیں۔",
  "hiw.step2_title": "2. ریٹس کا موازنہ کریں",
  "hiw.step2_desc": "قریبی سروس فراہم کنندگان آپ کو اپنے ریٹ اور دستیابی بھیجتے ہیں۔ کوئی مڈل مین یا کمیشن نہیں۔",
  "hiw.step3_title": "3. اعتماد سے ہائر کریں",
  "hiw.step3_desc": "اپنی پسند کا فرد منتخب کریں۔ مکمل پتہ صرف منتخب فرد کو نظر آئے گا۔ کام مکمل ہونے پر کیش، راست یا جاز کیش سے براہ راست ادائیگی کریں۔",

  // Empty state & activity
  "empty.no_jobs_title": "اپنے علاقے میں پہلی درخواست پوسٹ کریں",
  "empty.no_jobs_desc": "لاہور بھر میں مقامی سروس فراہم کنندگان دستیاب ہیں — درزی، مہندی آرٹسٹ، ٹیوٹر، صفائی، لوڈر یا مرمت، اپنی ضرورت پوسٹ کریں اور ریٹس حاصل کریں۔",
  "empty.post_button": "ابھی درخواست پوسٹ کریں (مفت)",
  "empty.examples_title": "لاہور میں مختلف سروسز کے متوقع ریٹس (صرف رہنمائی):",
  "empty.ex_motor": "لیڈیز سوٹ سلائی / درزی سروس: 1,200 تا 4,000 روپے",
  "empty.ex_tap": "ہوم سیلون / پارٹی مہندی بکنگ: 1,500 تا 6,000 روپے",
  "empty.ex_fan": "سوزوکی لوڈر اور شفٹنگ ہیلپرز: 3,000 تا 10,000 روپے",
  "empty.ex_geyser": "اے سی سروس، پلمبنگ یا گھریلو مرمت: 1,500 تا 4,500 روپے",

  // Trust & Safety
  "trust.title": "آپ کے تحفظ اور رازداری کے لیے عملی اقدامات",
  "trust.subtitle": "ہم ہر مرحلے پر شفافیت اور پرائیویسی کو یقینی بناتے ہیں:",
  "trust.phone_title": "فون تصدیق شدہ",
  "trust.phone_desc": "ہر اکاؤنٹ پاکستانی موبائل نمبر پر 6 ہندسوں کے او ٹی پی سے تصدیق ہوتا ہے۔",
  "trust.id_title": "شناختی دستاویز کی جانچ (اختیاری)",
  "trust.id_desc": "جمع کروائے گئے شناختی کارڈ کا ہماری لاہور موڈریشن ٹیم دستی معائنہ کرتی ہے۔",
  "trust.skills_title": "واضح کیٹیگریز اور تجربہ",
  "trust.skills_desc": "پروفائل پر پیش کردہ سروسز، تجربے کے سال اور لاہور کے علاقے واضح درج ہوتے ہیں۔",
  "trust.reviews_title": "صرف اصلی بکنگز کے جائزے",
  "trust.reviews_desc": "ریٹنگ صرف مکمل شدہ بکنگ کے بعد دی جا سکتی ہے۔",
  "trust.privacy_guarantee_title": "پتے کی مکمل رازداری (سرور سائیڈ کنٹرول)",
  "trust.privacy_guarantee_desc": "آپ کا مکمل پتہ کبھی پبلک نہیں ہوتا۔ سسٹم اس وقت تک پتہ خفیہ رکھتا ہے جب تک آپ خود کسی کو ہائر نہ کریں۔",
  "trust.report_button": "شکایت درج کریں یا مسئلہ رپورٹ کریں",

  // Provider recruitment
  "recruitment.title": "کیا آپ لاہور میں کوئی ہنر یا سروس پیش کرتے ہیں؟",
  "recruitment.desc": "سلائی، مہندی، ٹیوشن، صفائی، شفٹنگ، ایونٹس یا مرمت — اپنے قریبی علاقوں میں براہ راست کلائنٹس حاصل کریں اور 100 فیصد کمائی خود رکھیں۔",
  "recruitment.btn": "اپنی سروس رجسٹر کریں ←",

  // Customer Posting Flow
  "post.step1_title": "آپ کو کس کام میں مدد چاہیے؟",
  "post.step1_sub": "قریبی کیٹیگری منتخب کریں۔ اگلے مرحلے میں آپ مزید تفصیل لکھ سکتے ہیں۔",
  "post.choose_trade": "کیٹیگری",
  "post.problem_label": "آپ کو کیا سروس چاہیے؟",
  "post.area_label": "لاہور کا علاقہ",
  "post.urgency_label": "کام کب کروانا ہے؟",
  "post.urgency_asap": "فوری — جتنا جلدی ممکن ہو",
  "post.urgency_today": "آج ہی",
  "post.urgency_tomorrow": "کل",
  "post.urgency_anytime": "کسی بھی مناسب وقت پر",
  "post.next_btn": "تفصیلات درج کریں ←",
  "post.back_btn": "← واپس",
  "post.details_label": "تفصیل اور ضروریات",
  "post.details_placeholder": "سادہ الفاظ میں لکھیں (مثلاً: 3 سوٹوں کی سلائی، او لیول میتھ ٹیوٹر، مہندی بکنگ یا گھر شفٹنگ)...",
  "post.landmark_label": "قریبی مشہور جگہ یا بلاک",
  "post.landmark_placeholder": "مثلاً: لبرٹی مارکیٹ کے قریب، بلاک سی (ابھی مکان نمبر مت لکھیں)",
  "post.landmark_hint": "مکمل پتہ صرف اسی وقت لیا جائے گا جب آپ کسی کو ہائر کریں گے۔",
  "post.phone_label": "آپ کا موبائل نمبر (ریٹ کی اطلاع کے لیے)",
  "post.budget_label": "اندازاً بجٹ (روپے، اختیاری)",
  "post.electrical_safety_title": "⚠️ بجلی یا گیس کے کام کے لیے حفاظتی انتباہ",
  "post.electrical_safety_body": "اگر جلنے یا گیس کی بو آئے یا تاروں سے چنگاریاں نکلیں تو فوراً مین سوئچ یا گیس والو بند کر دیں۔",
  "post.submit_btn": "درخواست پوسٹ کریں (بالکل مفت)",
  "post.summary_title": "اپنی درخواست کا جائزہ لیں",
  "post.free_notice": "پوسٹ کرنا بالکل مفت ہے۔ آپ کسی بھی کوٹیشن کو قبول کرنے کے پابند نہیں ہیں۔",

  // Quote comparison
  "quote.title": "ریٹس کا موازنہ کریں",
  "quote.empty": "ابھی تک کوئی ریٹ موصول نہیں ہوا۔ آپ کے علاقے کے سروس فراہم کنندگان کو اطلاع بھیج دی گئی ہے۔",
  "quote.labour_only": "صرف سروس فیس (اضافی سامان علیحدہ)",
  "quote.parts_included": "مکمل پیکج ریٹ",
  "quote.inspection_fee": "وزٹ / معائنہ فیس",
  "quote.accept_btn": "یہ ریٹ قبول کریں اور ہائر کریں",
  "quote.accept_modal_title": "ہائرنگ کی تصدیق کریں اور پتہ درج کریں",
  "quote.accept_modal_body": "اپنا مکمل پتہ اور گلی درج کریں۔ یہ پتہ صرف منتخب شدہ فرد کو نظر آئے گا۔",
  "quote.exact_address_label": "مکان نمبر اور گلی کا پتہ:",
  "quote.exact_address_placeholder": "مثلاً: مکان نمبر 18-A، گلی 4، بلاک بی، گلبرگ III، لاہور",

  // Report Modal
  "report.modal_title": "مسئلہ یا شکایت درج کریں",
  "report.type_noshow": "وقت پر نہیں آئے (No-show)",
  "report.type_overcharge": "غلط یا اضافی چارجز کا مطالبہ (Overcharging)",
  "report.type_harassment": "غیر مناسب رویہ یا بدتمیزی (Harassment)",
  "report.type_fake": "جعلی اکاؤنٹ یا اشتہار (Fake listing)",
  "report.type_safety": "حفاظتی مسئلہ (Safety concern)",
  "report.type_other": "دیگر کوئی شکایت (Other issue)",
  "report.details_label": "تفصیل سے بتائیں کہ کیا مسئلہ ہوا:",
  "report.submit_btn": "شکایت جمع کروائیں",
  "report.success": "آپ کی شکایت موصول ہو چکی ہے اور لاہور موڈریشن ٹیم کو بھیج دی گئی ہے۔",

  // Footer
  "footer.rights": "© مددگار لاہور · لاہور کی اوپن لوکل سروسز اور گگز مارکیٹ پلیس۔",
  "footer.direct_pay": "براہ راست ادائیگی: کسٹمر کام مکمل ہونے پر براہ راست سروس فراہم کنندہ کو رقم ادا کرتا ہے۔",
  "footer.safety": "حفاظتی رہنمائی",
  "footer.terms": "شرائط و ضوابط",
  "footer.privacy": "پرائیویسی پالیسی",
  "footer.help": "مدد و رابطہ",
};

export type MessageKey = keyof typeof en;
const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, ur };

export function getLocale(): Locale {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("maddad_locale") as Locale | null;
    if (saved === "ur" || saved === "en") return saved;
  }
  return "en";
}

export function t(key: MessageKey, locale: Locale = "en"): string {
  return dictionaries[locale]?.[key] ?? en[key] ?? key;
}
