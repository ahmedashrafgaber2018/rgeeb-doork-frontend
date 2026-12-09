import { StyleSheet, Font } from "@react-pdf/renderer";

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

export const THEME_PALETTES: Record<
  PdfColorTheme,
  {
    primary: string;
    accent: string;
    secondary: string;
    lightBg: string;
    border: string;
    text: string;
  }
> = {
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
    page: {
      flexDirection: "column",
      backgroundColor: "#ffffff",
      paddingTop: 42,
      paddingBottom: 55,
      paddingHorizontal: 36,
      fontFamily,
      color: palette.text,
      fontSize: 10,
    },

    // Cover Page
    coverPage: {
      flexDirection: "column",
      backgroundColor: "#ffffff",
      paddingTop: 42,
      paddingBottom: 45,
      paddingHorizontal: 42,
      fontFamily,
      justifyContent: "space-between",
    },
    coverHeader: {
      borderBottomWidth: 1,
      borderBottomColor: palette.border,
      paddingBottom: 18,
      marginBottom: 20,
    },
    coverLogoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 20,
    },
    logoRgeeb: {
      width: 115,
      height: 36,
      objectFit: "contain",
    },
    logoCustomer: {
      width: 95,
      height: 34,
      objectFit: "contain",
    },
    refBadge: {
      borderWidth: 0.5,
      borderColor: palette.border,
      borderRadius: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      backgroundColor: "#ffffff",
    },
    refText: {
      fontSize: 8,
      fontWeight: "bold",
      color: palette.secondary,
      letterSpacing: 0.5,
    },
    coverTitleAr: {
      fontSize: 24,
      fontWeight: "bold",
      color: palette.primary,
      marginBottom: 4,
    },
    coverTitleEn: {
      fontSize: 13,
      color: palette.secondary,
      fontWeight: "bold",
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 10,
    },
    coverDescription: {
      fontSize: 10,
      color: "#475569",
      lineHeight: 1.6,
      marginBottom: 20,
    },

    // Data Quality Indicator
    qualityIndicator: {
      borderWidth: 0.5,
      borderColor: "#10b981",
      borderRadius: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: "#ffffff",
      marginBottom: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    qualityText: {
      fontSize: 8.5,
      color: "#047857",
      fontWeight: "bold",
    },
    qualitySubtext: {
      fontSize: 7.5,
      color: "#64748b",
    },

    // Metadata Card
    metaCard: {
      borderWidth: 0.5,
      borderColor: palette.border,
      borderRadius: 6,
      padding: 14,
      backgroundColor: "#ffffff",
      marginBottom: 20,
    },
    metaGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: 10,
    },
    metaItem: {
      width: "50%",
      paddingRight: 8,
    },
    metaLabel: {
      fontSize: 8,
      color: "#94a3b8",
      fontWeight: "bold",
      textTransform: "uppercase",
      marginBottom: 2,
    },
    metaValue: {
      fontSize: 9.5,
      color: palette.primary,
      fontWeight: "bold",
    },

    // Signature Block & QR
    signatureBlock: {
      borderTopWidth: 0.5,
      borderTopColor: palette.border,
      paddingTop: 14,
      marginTop: 16,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    signatureBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    signatureStamp: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: palette.accent,
      borderRadius: 6,
      paddingHorizontal: 9,
      paddingVertical: 5,
      alignItems: "center",
    },
    signatureStampText: {
      fontSize: 7.5,
      fontWeight: "bold",
      color: palette.accent,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    signatureSubtext: {
      fontSize: 7,
      color: "#94a3b8",
      marginTop: 2,
    },
    qrContainer: {
      alignItems: "center",
      justifyContent: "center",
      padding: 4,
      borderWidth: 0.5,
      borderColor: palette.border,
      borderRadius: 4,
    },
    qrText: {
      fontSize: 6.5,
      color: palette.secondary,
      marginTop: 2,
    },

    // Inner Page Header
    innerHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottomWidth: 0.75,
      borderBottomColor: palette.border,
      paddingTop: 4,
      paddingBottom: 10,
      marginBottom: 18,
    },
    innerHeaderTitle: {
      fontSize: 13,
      fontWeight: "bold",
      color: palette.primary,
      lineHeight: 1.35,
      paddingTop: 2,
      marginBottom: 3,
    },
    innerHeaderSubtitle: {
      fontSize: 8,
      color: palette.secondary,
      lineHeight: 1.3,
    },
    innerHeaderLogo: {
      width: 58,
      height: 20,
      objectFit: "contain",
    },

    // Fixed Footer
    footerFixed: {
      position: "absolute",
      bottom: 16,
      left: 36,
      right: 36,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderTopWidth: 0.5,
      borderTopColor: palette.border,
      paddingTop: 4,
      zIndex: 10,
    },
    footerText: {
      fontSize: 7.5,
      color: "#94a3b8",
    },
    footerBrand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    footerLogo: {
      width: 26,
      height: 11,
      objectFit: "contain",
    },

    // Sections
    section: {
      marginBottom: 14,
    },
    sectionTitle: {
      fontSize: 11.5,
      fontWeight: "bold",
      color: palette.primary,
      borderBottomWidth: 0.5,
      borderBottomColor: "#f1f5f9",
      paddingBottom: 4,
      marginBottom: 8,
      letterSpacing: 0.3,
    },

    // Executive Summary Box
    summaryBox: {
      borderWidth: 0.5,
      borderColor: palette.border,
      borderLeftWidth: 3.5,
      borderLeftColor: palette.accent,
      borderRadius: 5,
      padding: 12,
      backgroundColor: "#ffffff",
      marginBottom: 14,
    },
    summaryTitle: {
      fontSize: 11,
      fontWeight: "bold",
      color: palette.primary,
      marginBottom: 6,
    },
    summaryGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: 8,
      marginTop: 6,
    },
    summaryItem: {
      width: "50%",
      paddingHorizontal: 4,
    },
    summaryItemTitle: {
      fontSize: 7.5,
      color: palette.secondary,
      fontWeight: "bold",
      textTransform: "uppercase",
    },
    summaryItemValue: {
      fontSize: 9.5,
      fontWeight: "bold",
      color: palette.primary,
      marginTop: 1,
    },

    // Table of Contents
    tocContainer: {
      borderWidth: 0.5,
      borderColor: palette.border,
      borderRadius: 6,
      padding: 14,
      backgroundColor: "#ffffff",
      marginBottom: 14,
    },
    tocItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 5,
      borderBottomWidth: 0.5,
      borderBottomColor: "#f8fafc",
    },
    tocTitle: {
      fontSize: 9,
      fontWeight: "bold",
      color: palette.primary,
    },
    tocDots: {
      flex: 1,
      borderBottomWidth: 1,
      borderBottomColor: "#cbd5e1",
      borderStyle: "dotted",
      marginHorizontal: 8,
      marginBottom: 2,
    },
    tocPageNum: {
      fontSize: 9,
      fontWeight: "bold",
      color: palette.accent,
    },

    // Service Analytics Cards
    card: {
      borderRadius: 8,
      borderWidth: 1,
      borderColor: palette.border || "#e2e8f0",
      backgroundColor: "#ffffff",
      padding: 7,
      minHeight: 112,
      flexShrink: 0,
      flex: 1,
      justifyContent: "space-between",
    },
    cardTitle: {
      fontSize: 7.5,
      fontWeight: "bold",
      color: palette.primary || "#1e293b",
    },
    cardSubtitle: {
      fontSize: 5.5,
      color: palette.secondary || "#64748b",
    },

    // KPI Grid (Configurable columns)
    kpiRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 12,
    },
    kpiCard1Col: {
      width: "100%",
      borderWidth: 0.5,
      borderColor: palette.border,
      borderLeftWidth: 3,
      borderLeftColor: palette.accent,
      borderRadius: 4,
      padding: 10,
      backgroundColor: "#ffffff",
    },
    kpiCard2Col: {
      width: "48.5%",
      borderWidth: 0.5,
      borderColor: palette.border,
      borderLeftWidth: 3,
      borderLeftColor: palette.accent,
      borderRadius: 4,
      padding: 10,
      backgroundColor: "#ffffff",
    },
    kpiCard3Col: {
      width: "31.8%",
      borderWidth: 0.5,
      borderColor: palette.border,
      borderLeftWidth: 3,
      borderLeftColor: palette.accent,
      borderRadius: 4,
      padding: 8,
      backgroundColor: "#ffffff",
    },
    kpiCard4Col: {
      width: "23.5%",
      borderWidth: 0.5,
      borderColor: palette.border,
      borderLeftWidth: 2.5,
      borderLeftColor: palette.accent,
      borderRadius: 4,
      padding: 7,
      backgroundColor: "#ffffff",
    },
    kpiLabel: {
      fontSize: 7.5,
      fontWeight: "bold",
      color: palette.secondary,
      textTransform: "uppercase",
      marginBottom: 3,
    },
    kpiValue: {
      fontSize: 14,
      fontWeight: "bold",
      color: palette.primary,
      marginBottom: 2,
    },
    kpiDeltaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 2,
    },
    kpiDeltaBadgeUp: {
      fontSize: 7.5,
      color: "#10b981",
      fontWeight: "bold",
    },
    kpiDeltaBadgeDown: {
      fontSize: 7.5,
      color: "#ef4444",
      fontWeight: "bold",
    },

    // Tables
    table: {
      width: "100%",
      borderWidth: 0.5,
      borderColor: palette.border,
      borderRadius: 4,
      overflow: "hidden",
      marginTop: 4,
    },
    tableHeaderRow: {
      flexDirection: "row",
      backgroundColor: "#f8fafc",
      borderBottomWidth: 0.5,
      borderBottomColor: "#cbd5e1",
      minHeight: 22,
      alignItems: "center",
    },
    tableHeaderCell: {
      fontSize: 7,
      fontWeight: "bold",
      color: palette.primary,
      paddingVertical: 3,
      paddingHorizontal: 2,
      textTransform: "uppercase",
      textAlign: "center",
    },
    tableRow: {
      flexDirection: "row",
      borderBottomWidth: 0.5,
      borderBottomColor: "#f1f5f9",
      minHeight: 22,
      alignItems: "center",
    },
    tableCell: {
      fontSize: 7.5,
      color: "#334155",
      paddingVertical: 3.5,
      paddingHorizontal: 4,
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },

    // Charts
    chartContainer: {
      borderWidth: 0.5,
      borderColor: palette.border,
      borderRadius: 4,
      padding: 10,
      backgroundColor: "#ffffff",
      marginBottom: 10,
    },
    chartTitle: {
      fontSize: 8.5,
      fontWeight: "bold",
      color: palette.primary,
      marginBottom: 6,
    },

    // Heatmap Visualization
    heatmapContainer: {
      borderWidth: 0.5,
      borderColor: palette.border,
      borderRadius: 4,
      padding: 8,
      backgroundColor: "#ffffff",
      marginBottom: 10,
    },
    heatmapRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 2,
    },
    heatmapDayLabel: {
      width: 45,
      fontSize: 7,
      color: palette.secondary,
      fontWeight: "bold",
    },
    heatmapCell: {
      width: 18,
      height: 10,
      borderRadius: 1.5,
    },

    // Branch Comparison Table
    branchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 5,
      borderBottomWidth: 0.5,
      borderBottomColor: palette.border,
    },
    branchBarContainer: {
      height: 6,
      backgroundColor: "#f1f5f9",
      borderRadius: 3,
      overflow: "hidden",
      flex: 1,
      marginHorizontal: 10,
    },
    branchBarFill: {
      height: "100%",
      backgroundColor: palette.accent,
      borderRadius: 3,
    },
  });
};

export const pdfStylesV3 = getPdfStylesV3("navy-gold");
export default pdfStylesV3;
