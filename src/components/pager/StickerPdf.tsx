/**
 * Doork (دورك) — A5 counter sticker as a PDF document (`@react-pdf/renderer`, same lib as report-v3).
 * Rendered client-side from the settings page: `pdf(<StickerPdf …/>).toBlob()`.
 */
import React from "react";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import "@/components/pdf/PdfStylesV3"; // registers Tajawal / Cairo / Inter (Arabic-capable fonts)
import { RGEEB_LOGO_DATA_URL } from "@/components/pdf/report-v3/rgeebLogoAsset";

export interface StickerPdfProps {
  /** PNG data URL of `branchLink(settings.token)` (1024 px recommended). */
  qrDataUrl: string;
  branchName: string;
  /** "امسح وتابع طلبك" / "Scan to follow your order". */
  scanHint: string;
  /** Secondary line in the other language (optional). */
  scanHintAlt?: string;
  themeColor?: string;
  /** Printed small under the QR so a sticker can be matched to its link. */
  url?: string;
  brand?: string;
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "Tajawal",
    backgroundColor: "#ffffff",
    padding: 28,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "space-between",
  },
  band: { width: "100%", height: 14, borderRadius: 7 },
  branch: {
    fontSize: 26,
    fontWeight: "bold",
    marginTop: 18,
    textAlign: "center",
    color: "#0f172a",
  },
  qrWrap: {
    marginTop: 14,
    padding: 12,
    borderWidth: 3,
    borderStyle: "solid",
    borderRadius: 18,
    backgroundColor: "#ffffff",
  },
  qr: { width: 300, height: 300 },
  hint: { fontSize: 30, fontWeight: "bold", marginTop: 18, textAlign: "center", color: "#0f172a" },
  hintAlt: {
    fontSize: 16,
    marginTop: 6,
    textAlign: "center",
    color: "#475569",
    fontFamily: "Inter",
  },
  url: { fontSize: 9, marginTop: 10, color: "#94a3b8", fontFamily: "Inter" },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 10,
  },
  footerLogo: { width: 56, height: 18, objectFit: "contain" },
  footerText: { fontSize: 12, color: "#64748b" },
});

export function StickerPdf({
  qrDataUrl,
  branchName,
  scanHint,
  scanHintAlt,
  themeColor = "#FE9920",
  url,
  brand = "Doork · دورك",
}: StickerPdfProps) {
  return (
    <Document title={`Doork — ${branchName}`} author="Rgeeb">
      <Page size="A5" style={styles.page}>
        <View style={[styles.band, { backgroundColor: themeColor }]} />
        <Text style={styles.branch}>{branchName}</Text>
        <View style={[styles.qrWrap, { borderColor: themeColor }]}>
          <Image src={qrDataUrl} style={styles.qr} />
        </View>
        <Text style={styles.hint}>{scanHint}</Text>
        {scanHintAlt ? <Text style={styles.hintAlt}>{scanHintAlt}</Text> : null}
        {url ? <Text style={styles.url}>{url}</Text> : null}
        <View style={styles.footer}>
          <Image src={RGEEB_LOGO_DATA_URL} style={styles.footerLogo} />
          <Text style={styles.footerText}>{brand}</Text>
        </View>
      </Page>
    </Document>
  );
}

export default StickerPdf;
