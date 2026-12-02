/**
 * Smart Category Auto-Detection Engine for Maddadgaar Lahore.
 *
 * Analyzes job titles and descriptions in English, Urdu, and Roman Urdu to:
 * 1. Automatically detect the primary service category with high confidence.
 * 2. Suggest relevant sub-skill tags.
 * 3. Detect safety preferences such as "Female Provider Only" for salon/maid jobs.
 */

export type SuggestedUrgency = "asap" | "today" | "tomorrow" | null;

export interface DetectedCategoryResult {
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  categoryNameUr: string;
  confidence: "high" | "medium" | "low";
  matchedKeywords: string[];
  femaleProviderSuggested: boolean;
  suggestedUrgency: SuggestedUrgency;
}

interface CategoryRule {
  id: number;
  slug: string;
  name: string;
  nameUr: string;
  keywords: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    id: 9,
    slug: "beauty-salon",
    name: "Home Salon & Beauty",
    nameUr: "بیوٹی پارلر و ہوم سیلون",
    keywords: [
      "mehndi", "mehendi", "mehndee", "henna", "hina",
      "makeup", "make up", "make-up", "bridal", "party makeup",
      "facial", "waxing", "wax", "manicure", "pedicure", "mani pedi",
      "nail", "nails", "nail art", "eyelash", "eyebrow", "threading",
      "hair", "haircut", "hair cut", "hair styling", "blowdry", "rebonding",
      "beautician", "parlour", "parlor", "salon",
      "مہندی", "میک اپ", "فیشل", "ویکسنگ", "سیلون", "پارلر", "میکپ", "ہئیر"
    ],
  },
  {
    id: 10,
    slug: "home-care",
    name: "Maids & Home Care",
    nameUr: "ملازمہ و گھریلو صفائی",
    keywords: [
      "maid", "house maid", "kamwali", "kaam wali", "kam wali",
      "safai", "cleaning", "deep cleaning", "deep clean", "house cleaning",
      "bartan", "dishwashing", "dhona", "laundry", "ironing", "istri",
      "cook", "cooking", "khana", "chef", "bawarchi",
      "babysitter", "baby sitter", "nanny", "aya", "ayaah", "caregiver", "elderly care",
      "sofa cleaning", "carpet cleaning", "water tank cleaning",
      "ملازمہ", "صفائی", "کام والی", "آیا", "باورچی", "کھانا", "برتن", "دھونا"
    ],
  },
  {
    id: 1,
    slug: "plumbing",
    name: "Plumbing & Sanitary",
    nameUr: "پلمبنگ و سینیٹری",
    keywords: [
      "plumber", "plumbing", "pipe", "paip", "pipeline", "leak", "leek", "leakage", "seepage",
      "tap", "nalka", "nal", "mixer", "shower", "commode", "flush", "toilet", "washroom", "basin", "sink",
      "motor", "water motor", "donkey pump", "tanki", "water tank", "drain", "drainage", "blockage",
      "geyser", "gyser", "instant geyser", "gas geyser", "electric geyser",
      "پلمبر", "پائپ", "نلکا", "موٹر", "گیزر", "ٹونکی", "فلش", "لیکج", "واش روم"
    ],
  },
  {
    id: 2,
    slug: "electrical",
    name: "Electrical & Wiring",
    nameUr: "الیکٹریکل و وائرنگ",
    keywords: [
      "electrician", "electrical", "electric", "bijli", "current", "short circuit", "sparking",
      "wiring", "wire", "cable", "breaker", "db", "distribution box", "mcb", "fuse",
      "fan", "ceiling fan", "bracket fan", "exhaust", "exhaust fan", "dimmer",
      "ups", "inverter", "battery", "ups wiring", "solar",
      "switch", "socket", "switchboard", "board", "plug", "light", "lights", "led", "chandelier", "jhoomar",
      "الیکٹریکل", "بجلی", "وائرنگ", "پنکھا", "بریکر", "یو پی ایس", "شارٹ سرکٹ", "سوئچ"
    ],
  },
  {
    id: 4,
    slug: "appliances",
    name: "AC & Appliance Repair",
    nameUr: "اے سی اور گھریلو اپلائنسز مرمت",
    keywords: [
      "ac", "air conditioner", "split ac", "inverter ac", "ac service", "ac gas", "ac repair", "cooling",
      "fridge", "refrigerator", "freezer", "deep freezer",
      "washing machine", "dryer", "spinner", "automatic washing machine",
      "microwave", "oven", "baking oven", "stove", "chulha", "hood", "kitchen hood",
      "water dispenser", "iron", "vacuum cleaner",
      "اے سی", "فریج", "کولنگ", "واشنگ مشین", "مائیکرو ویو", "اوون", "چولہا"
    ],
  },
  {
    id: 5,
    slug: "carpentry",
    name: "Carpentry & Woodwork",
    nameUr: "کارپینٹری اور لکڑی کا کام",
    keywords: [
      "carpenter", "carpentry", "wood", "woodwork", "lakri", "door", "darwaza", "handle",
      "lock", "taala", "lock change", "cylinder", "hinge", "kabza",
      "wardrobe", "almari", "cupboard", "cabinet", "kitchen cabinet", "drawer",
      "bed", "table", "chair", "sofa frame", "furniture", "furniture repair",
      "کارپینٹر", "لکڑی", "دروازہ", "تالا", "الماری", "فرنیچر", "بیڈ"
    ],
  },
  {
    id: 11,
    slug: "tailoring",
    name: "Tailoring & Stitching (Darzi)",
    nameUr: "درزی و سلائی کڑھائی",
    keywords: [
      "darzi", "tailor", "tailoring", "stitch", "stitching", "silai", "silaai", "kapray",
      "suit stitching", "shalwar kameez", "kameez", "lehnga", "lehenga", "kurta", "abaya",
      "alteration", "alterations", "embroidery", "karhai", "pico", "fall", "blouse", "dressmaker",
      "درزی", "سلائی", "کپڑے", "شلوار قمیض", "کڑھائی", "سوٹ", "آلٹریشن"
    ],
  },
  {
    id: 7,
    slug: "education",
    name: "Tutoring & Home Tuition",
    nameUr: "ٹیوشن، قرآن و تعلیم",
    keywords: [
      "tutor", "tutoring", "tuition", "home tutor", "teacher", "ostad", "ustani",
      "o level", "o-level", "a level", "a-level", "matric", "fsc", "mdcat", "ecat", "ielts",
      "math", "maths", "physics", "chemistry", "english", "quran", "qari", "qaria", "hifz", "nazra",
      "ٹیوشن", "ٹیوٹر", "استاد", "استانی", "قرآن", "قاری", "میتھ", "انگلش"
    ],
  },
  {
    id: 12,
    slug: "moving-delivery",
    name: "Moving, Shifting & Delivery",
    nameUr: "شفٹنگ، لوڈر و ڈلیوری",
    keywords: [
      "moving", "mover", "movers", "shifting", "house shifting", "home shifting", "office shifting",
      "packer", "packers", "loader", "shezore", "suzuki", "mazda", "truck", "pickup", "delivery",
      "luggage", "furniture moving", "transport", "courier", "pick and drop",
      "شفٹنگ", "لوڈر", "سوزوکی", "شہزور", "ڈلیوری", "سامان منتقلی", "پیکرز"
    ],
  },
  {
    id: 13,
    slug: "events-catering",
    name: "Events, Catering & Photography",
    nameUr: "ایونٹس، کیٹرنگ و فوٹوگرافی",
    keywords: [
      "catering", "daig", "deg", "biryani", "event", "events", "decor", "decoration", "balloon",
      "dholki", "mayun", "nikkah", "nikah", "mehndi decor", "stage", "birthday", "wedding",
      "photographer", "photography", "videographer", "videography", "photoshoot", "drone", "tent", "qanaat",
      "کیٹرنگ", "دیگ", "ایونٹ", "سجاوٹ", "فوٹوگرافر", "ویڈیو", "شادی", "سالگرہ"
    ],
  },
  {
    id: 14,
    slug: "auto-mechanics",
    name: "Car & Bike Services",
    nameUr: "کار واش و مکینک سروس",
    keywords: [
      "car wash", "detailing", "car polish", "mechanic", "car mechanic", "bike mechanic", "tuning",
      "puncture", "tyre", "tire", "car battery", "jumpstart", "oil change", "car ac", "denting",
      "کار واش", "مکینک", "بائیک", "گاڑی", "پنکچر", "بیٹری", "ٹیوننگ"
    ],
  },
  {
    id: 15,
    slug: "digital-tech",
    name: "IT, Design & Digital Help",
    nameUr: "کمپیوٹر، ڈیزائن و آئی ٹی",
    keywords: [
      "laptop", "computer", "pc", "windows", "wifi", "wi-fi", "router", "cctv", "camera install",
      "website", "web design", "graphic design", "logo", "cv", "resume", "excel", "social media",
      "phone repair", "mobile repair", "screen replacement", "printer", "it support",
      "لیپ ٹاپ", "کمپیوٹر", "وائی فائی", "سی سی ٹی وی", "ویب سائٹ", "گرافک ڈیزائن", "موبائل مرمت"
    ],
  },
  {
    id: 8,
    slug: "jobs-work",
    name: "Local Jobs, Staff & Gigs",
    nameUr: "مقامی ملازمتیں، ڈرائیور و گگز",
    keywords: [
      "driver", "personal driver", "family driver", "guard", "security guard", "chowkidar",
      "office boy", "helper", "shop staff", "salesman", "cashier", "receptionist", "part time",
      "full time", "errand", "mali", "gardener",
      "ڈرائیور", "گارڈ", "چوکیدار", "آفس بوائے", "مالی", "ملازمت", "جاب"
    ],
  },
  {
    id: 6,
    slug: "painting",
    name: "Painting & Renovation",
    nameUr: "پینٹنگ و تزئین",
    keywords: [
      "painter", "painting", "paint", "rang", "rung", "wall paint", "distemper", "plastic emulsion",
      "weather sheet", "primer", "putty", "potti", "polish", "furniture polish", "wood polish",
      "wallpaper", "wall paper", "false ceiling", "gypsum",
      "پینٹر", "پینٹ", "رنگ", "پالش", "وال پیپر", "سیلنگ"
    ],
  },
];

const FEMALE_KEYWORDS = [
  "female", "woman", "women", "girl", "girls", "larki", "larkiyan",
  "khatoon", "khawateen", "baji", "ladies", "only female", "female only",
  "خاتون", "خواتین", "لیڈیز", "لڑکی", "باجی"
];

const URGENCY_ASAP_KEYWORDS = [
  "urgent", "urgently", "emergency", "asap", "right now", "immediately", "abhi", "fori", "fauri", "jaldi",
  "فوری", "ابھی", "ایمرجنسی", "جلدی"
];

const URGENCY_TODAY_KEYWORDS = [
  "today", "aaj", "aj", "this evening", "tonight", "aaj shaam", "آج"
];

const URGENCY_TOMORROW_KEYWORDS = [
  "tomorrow", "kal", "aglay din", "کل"
];

export function detectUrgency(text: string): SuggestedUrgency {
  if (!text || text.trim().length < 2) return null;
  const normalized = text.toLowerCase();
  if (URGENCY_ASAP_KEYWORDS.some((kw) => matchesKeyword(normalized, kw))) return "asap";
  if (URGENCY_TOMORROW_KEYWORDS.some((kw) => matchesKeyword(normalized, kw))) return "tomorrow";
  if (URGENCY_TODAY_KEYWORDS.some((kw) => matchesKeyword(normalized, kw))) return "today";
  return null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(normalizedText: string, keyword: string): boolean {
  const kw = keyword.toLowerCase();
  // Use strict word boundaries for ASCII/Latin keywords so short tokens like "ac", "nal", "fan", "db"
  // never trigger false positives inside unrelated words ("packing", "back", "crack", "personal", "final").
  if (/^[a-z0-9\s-]+$/i.test(kw)) {
    return new RegExp(`\\b${escapeRegex(kw)}\\b`, "i").test(normalizedText);
  }
  return normalizedText.includes(kw);
}

export function detectSmartCategory(text: string): DetectedCategoryResult | null {
  if (!text || text.trim().length < 3) return null;

  const normalized = text.toLowerCase();

  // Check female provider preference
  const femaleProviderSuggested = FEMALE_KEYWORDS.some((kw) => matchesKeyword(normalized, kw));

  let bestRule: CategoryRule | null = null;
  let maxMatches = 0;
  let matchedList: string[] = [];

  for (const rule of CATEGORY_RULES) {
    const hits: string[] = [];
    for (const kw of rule.keywords) {
      if (matchesKeyword(normalized, kw)) {
        hits.push(kw);
      }
    }
    if (hits.length > maxMatches) {
      maxMatches = hits.length;
      bestRule = rule;
      matchedList = hits;
    }
  }

  if (!bestRule || maxMatches === 0) {
    return null;
  }

  const confidence: "high" | "medium" | "low" =
    maxMatches >= 3 ? "high" : maxMatches >= 1 ? "medium" : "low";

  return {
    categoryId: bestRule.id,
    categorySlug: bestRule.slug,
    categoryName: bestRule.name,
    categoryNameUr: bestRule.nameUr,
    confidence,
    matchedKeywords: matchedList,
    femaleProviderSuggested:
      femaleProviderSuggested || bestRule.slug === "beauty-salon",
    suggestedUrgency: detectUrgency(text),
  };
}
