import { StyleSheet, Font } from "@react-pdf/renderer";
import { buildCoverStyles, type PdfPalette } from "./styles/coverStyles";
import { buildContentStyles } from "./styles/contentStyles";

// Register Tajawal and Cairo fonts for full Arabic & English support
Font.register({
  family: "Tajawal",
  fonts: [
    { src: "/fonts/Tajawal-Regular.ttf" },
    { src: "/fonts/Tajawal-Bold.ttf", fontWeight: "bold" },
  ],
});

Font.register({
  family: "Cairo",
  fonts: [
    { src: "/fonts/Cairo-Regular.ttf" },
    { src: "/fonts/Cairo-Bold.ttf", fontWeight: "bold" },
  ],
});

// Register Inter for English typography
Font.register({
  family: "Inter",
  fonts: [
    { src: "/fonts/Inter-Regular.ttf" },
    { src: "/fonts/Inter-Bold.ttf", fontWeight: "bold" },
  ],
});

// Disable hyphenation for clean Arabic text rendering
Font.registerHyphenationCallback((word) => [word]);

export type PdfFontFamily = "Tajawal" | "Cairo" | "Inter";
export type PdfColorTheme = "navy-gold" | "slate-emerald" | "charcoal-blue";

export const THEME_PALETTES: Record<PdfColorTheme, PdfPalette> = {
  "navy-gold": {
    primary: "#1c3a63",
    accent: "#f59e33",
    secondary: "#64748b",
    lightBg: "#f8fafc",
    border: "#e2e8f0",
    text: "#1c3a63",
  },
  "slate-emerald": {
    primary: "#334155",
    accent: "#10b981",
    secondary: "#64748b",
    lightBg: "#f8fafc",
    border: "#e2e8f0",
    text: "#1e293b",
  },
  "charcoal-blue": {
    primary: "#1e293b",
    accent: "#3b82f6",
    secondary: "#64748b",
    lightBg: "#f8fafc",
    border: "#e2e8f0",
    text: "#0f172a",
  },
};

/**
 * Ink-efficient PDF Styles (V3)
 * Full corporate report design with multi-theme support
 */
export const getPdfStylesV3 = (
  theme: PdfColorTheme = "navy-gold",
  fontFamily: PdfFontFamily = "Tajawal",
) => {
  const palette = THEME_PALETTES[theme] || THEME_PALETTES["navy-gold"];
  return StyleSheet.create({
    ...buildCoverStyles(palette, fontFamily),
    ...buildContentStyles(palette),
  });
};

export const pdfStylesV3 = getPdfStylesV3("navy-gold");
export default pdfStylesV3;
