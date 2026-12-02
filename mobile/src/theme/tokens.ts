import type { ViewStyle } from "react-native";

export interface ThemeColors {
  bg: string;
  bgSubtle: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primaryBright: string;
  primarySoft: string;
  primaryBorder: string;
  onPrimary: string;
  gradientPrimary: readonly [string, string];
  gradientHero: readonly [string, string, string];
  gradientDarkCard: readonly [string, string];
  accent: string;
  accentSoft: string;
  ok: string;
  okSoft: string;
  okBorder: string;
  warn: string;
  warnSoft: string;
  warnBorder: string;
  bad: string;
  badSoft: string;
  badBorder: string;
  info: string;
  infoSoft: string;
  infoBorder: string;
  whatsapp: string;
  tabBg: string;
  inputBg: string;
  placeholder: string;
  shadowColor: string;
}

/**
 * Madadgaar Lahore — "Royal Violet & Obsidian" Design System
 * Sleek porcelain daylight surfaces, Royal Violet primary actions,
 * Emerald strictly for trust/verified/completed/0%-fee signals,
 * and Warm Amber for urgency & ratings.
 */
export const LIGHT_COLORS: ThemeColors = {
  bg: "#F7F6FB",
  bgSubtle: "#EFEBF8",
  surface: "#FFFFFF",
  surfaceSubtle: "#F4F2FA",
  border: "#E6E1F2",
  borderStrong: "#CFC6E6",
  text: "#121324",
  textSecondary: "#3E415B",
  textMuted: "#6F7390",
  primary: "#6D28D9",
  primaryDark: "#5B21B6",
  primaryLight: "#7C3AED",
  primaryBright: "#8B5CF6",
  primarySoft: "#F3EEFF",
  primaryBorder: "#D8CBFE",
  onPrimary: "#FFFFFF",
  gradientPrimary: ["#7C3AED", "#5B21B6"] as const,
  gradientHero: ["#4C1D95", "#6D28D9", "#8B5CF6"] as const,
  gradientDarkCard: ["#1E1638", "#121324"] as const,
  accent: "#D97706",
  accentSoft: "#FFFBEB",
  ok: "#059669",
  okSoft: "#ECFDF5",
  okBorder: "#A7F3D0",
  warn: "#D97706",
  warnSoft: "#FFFBEB",
  warnBorder: "#FDE68A",
  bad: "#DC2626",
  badSoft: "#FEF2F2",
  badBorder: "#FECACA",
  info: "#4F46E5",
  infoSoft: "#EEF2FF",
  infoBorder: "#C7D2FE",
  whatsapp: "#16A34A",
  tabBg: "#FFFFFF",
  inputBg: "#FFFFFF",
  placeholder: "#8B8FA8",
  shadowColor: "#1E1148",
};

export const DARK_COLORS: ThemeColors = {
  bg: "#0B0D14",
  bgSubtle: "#121522",
  surface: "#171C2D",
  surfaceSubtle: "#20263C",
  border: "#2D3452",
  borderStrong: "#404970",
  text: "#F7F6FC",
  textSecondary: "#D5D9EE",
  textMuted: "#A3AAC9",
  primary: "#8B5CF6",
  primaryDark: "#6D28D9",
  primaryLight: "#A78BFA",
  primaryBright: "#C4B5FD",
  primarySoft: "rgba(139, 92, 246, 0.16)",
  primaryBorder: "rgba(167, 139, 250, 0.34)",
  onPrimary: "#FFFFFF",
  gradientPrimary: ["#8B5CF6", "#6D28D9"] as const,
  gradientHero: ["#2E1065", "#4C1D95", "#6D28D9"] as const,
  gradientDarkCard: ["#231942", "#141826"] as const,
  accent: "#F59E0B",
  accentSoft: "rgba(245, 158, 11, 0.15)",
  ok: "#34D399",
  okSoft: "rgba(16, 185, 129, 0.15)",
  okBorder: "rgba(52, 211, 153, 0.35)",
  warn: "#FBBF24",
  warnSoft: "rgba(245, 158, 11, 0.15)",
  warnBorder: "rgba(251, 191, 36, 0.35)",
  bad: "#F87171",
  badSoft: "rgba(239, 68, 68, 0.16)",
  badBorder: "rgba(248, 113, 113, 0.36)",
  info: "#818CF8",
  infoSoft: "rgba(99, 102, 241, 0.16)",
  infoBorder: "rgba(129, 140, 248, 0.35)",
  whatsapp: "#22C55E",
  tabBg: "#121623",
  inputBg: "#10131F",
  placeholder: "#7C83A6",
  shadowColor: "#000000",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const RADII = {
  xs: 8,
  sm: 12,
  md: 18,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export function getShadow(level: "sm" | "md" | "glow", isDark: boolean): ViewStyle {
  if (level === "glow") {
    return {
      shadowColor: "#6D28D9",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isDark ? 0.5 : 0.28,
      shadowRadius: 16,
      elevation: 8,
    };
  }
  if (level === "md") {
    return {
      shadowColor: isDark ? "#000000" : "#1E1148",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.38 : 0.08,
      shadowRadius: 14,
      elevation: 4,
    };
  }
  return {
    shadowColor: isDark ? "#000000" : "#1E1148",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDark ? 0.26 : 0.05,
    shadowRadius: 6,
    elevation: 2,
  };
}

export interface CategoryVisual {
  icon: string;
  shortLabel: string;
  shortLabelUr: string;
  color: string;
  bgLight: string;
  bgDark: string;
}

/**
 * Refined vector icons + soft cohesive tints for all 16 Lahore marketplace categories.
 * shortLabel / shortLabelUr match Web Hero showcase cards 1:1 (unified cross-platform taxonomy).
 */
export function getCategoryVisual(slug: string): CategoryVisual {
  const s = (slug || "").toLowerCase();
  if (s.includes("beauty") || s.includes("salon") || s.includes("mehndi")) {
    return { icon: "sparkles", shortLabel: "Salon & Mehndi", shortLabelUr: "سیلون و مہندی", color: "#DB2777", bgLight: "#FCE7F3", bgDark: "rgba(219,39,119,0.18)" };
  }
  if (s.includes("maid") || s.includes("care") || s.includes("clean")) {
    return { icon: "home", shortLabel: "Maids & Cleaning", shortLabelUr: "ملازمہ و صفائی", color: "#0D9488", bgLight: "#CCFBF1", bgDark: "rgba(13,148,136,0.18)" };
  }
  if (s.includes("tailor") || s.includes("darzi") || s.includes("stitch")) {
    return { icon: "cut", shortLabel: "Darzi & Stitching", shortLabelUr: "درزی و سلائی", color: "#9333EA", bgLight: "#F3E8FF", bgDark: "rgba(147,51,234,0.18)" };
  }
  if (s.includes("tutor") || s.includes("edu")) {
    return { icon: "school", shortLabel: "Home Tuition", shortLabelUr: "ہوم و قرآن ٹیوشن", color: "#4F46E5", bgLight: "#E0E7FF", bgDark: "rgba(79,70,229,0.18)" };
  }
  if (s.includes("mov") || s.includes("shift") || s.includes("deliver")) {
    return { icon: "cube", shortLabel: "Shifting & Loader", shortLabelUr: "شفٹنگ و لوڈر", color: "#D97706", bgLight: "#FEF3C7", bgDark: "rgba(217,119,6,0.18)" };
  }
  if (s.includes("event") || s.includes("cater") || s.includes("photo")) {
    return { icon: "gift", shortLabel: "Events & Catering", shortLabelUr: "ایونٹس و کیٹرنگ", color: "#C026D3", bgLight: "#FAE8FF", bgDark: "rgba(192,38,211,0.18)" };
  }
  if (s.includes("appliance") || s.includes("ac")) {
    return { icon: "snow", shortLabel: "AC & Appliances", shortLabelUr: "اے سی و اپلائنسز", color: "#0284C7", bgLight: "#E0F2FE", bgDark: "rgba(2,132,199,0.18)" };
  }
  if (s.includes("plumb")) {
    return { icon: "water", shortLabel: "Plumbing", shortLabelUr: "پلمبنگ و سینیٹری", color: "#2563EB", bgLight: "#DBEAFE", bgDark: "rgba(37,99,235,0.18)" };
  }
  if (s.includes("electr")) {
    return { icon: "flash", shortLabel: "Electrical", shortLabelUr: "الیکٹریکل و یو پی ایس", color: "#EA580C", bgLight: "#FFEDD5", bgDark: "rgba(234,88,12,0.18)" };
  }
  if (s.includes("carpent") || s.includes("wood")) {
    return { icon: "hammer", shortLabel: "Carpentry", shortLabelUr: "کارپینٹری و فرنیچر", color: "#B45309", bgLight: "#FEF3C7", bgDark: "rgba(180,83,9,0.18)" };
  }
  if (s.includes("paint") || s.includes("renov")) {
    return { icon: "color-palette", shortLabel: "Painting & Decor", shortLabelUr: "پینٹنگ و تزئین", color: "#E11D48", bgLight: "#FFE4E6", bgDark: "rgba(225,29,72,0.18)" };
  }
  if (s.includes("repair") || s.includes("handy")) {
    return { icon: "construct", shortLabel: "Home Repairs", shortLabelUr: "گھریلو مرمت", color: "#7C3AED", bgLight: "#EDE9FE", bgDark: "rgba(124,58,237,0.18)" };
  }
  if (s.includes("auto") || s.includes("car") || s.includes("bike") || s.includes("mech")) {
    return { icon: "car-sport", shortLabel: "Car & Bike", shortLabelUr: "کار و بائیک سروس", color: "#475569", bgLight: "#E2E8F0", bgDark: "rgba(148,163,184,0.18)" };
  }
  if (s.includes("digital") || s.includes("tech") || s.includes("it")) {
    return { icon: "laptop", shortLabel: "IT & Digital", shortLabelUr: "آئی ٹی و ڈیزائن", color: "#4338CA", bgLight: "#E0E7FF", bgDark: "rgba(67,56,202,0.18)" };
  }
  if (s.includes("job") || s.includes("hir") || s.includes("work")) {
    return { icon: "briefcase", shortLabel: "Local Gigs", shortLabelUr: "مقامی گگز و سٹاف", color: "#059669", bgLight: "#D1FAE5", bgDark: "rgba(5,150,105,0.18)" };
  }
  return { icon: "grid", shortLabel: "General Help", shortLabelUr: "دیگر مقامی مدد", color: "#6D28D9", bgLight: "#F3EEFF", bgDark: "rgba(109,40,217,0.18)" };
}
