/**
 * Doork (دورك) — report export as a simple table PDF (`@react-pdf/renderer`).
 * KPI table + by-hour table + by-day table + by-channel table. Bilingual labels come from the caller.
 */
import React from "react";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import "@/components/pdf/PdfStylesV3"; // registers Tajawal / Cairo / Inter
import { RGEEB_LOGO_DATA_URL } from "@/components/pdf/report-v3/rgeebLogoAsset";
import type { PagerReport } from "@/types/pager";
import {
  CHANNELS,
  computeKpis,
  daySeries,
  hourSeries,
  type CsvLabels,
} from "@/lib/pager/reportHelpers";

export interface ReportPdfProps {
  report: PagerReport;
  range: { from: string; to: string };
  labels: CsvLabels & {
    title: string;
    period: string;
    generated: string;
    byHour: string;
    byDay: string;
    byChannel: string;
  };
  isAr: boolean;
}

const styles = StyleSheet.create({
  page: { fontFamily: "Tajawal", fontSize: 10, padding: 32, color: "#0f172a" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: "bold" },
  sub: { fontSize: 10, color: "#64748b", marginTop: 2 },
  logo: { width: 70, height: 22, objectFit: "contain" },
  section: { fontSize: 12, fontWeight: "bold", marginTop: 14, marginBottom: 6, color: "#1c3a63" },
  table: { borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 4 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e2e8f0" },
  head: { backgroundColor: "#f8fafc", fontWeight: "bold" },
  cell: { flex: 1, paddingVertical: 4, paddingHorizontal: 6 },
  num: { fontFamily: "Inter" },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 32,
    right: 32,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: "#94a3b8",
  },
});

function Table({
  rows,
  head,
  rtl,
}: {
  rows: Array<Array<string | number>>;
  head: string[];
  rtl: boolean;
}) {
  const dir = rtl ? "row-reverse" : "row";
  return (
    <View style={styles.table}>
      <View style={[styles.row, styles.head, { flexDirection: dir }]}>
        {head.map((h, i) => (
          <Text key={i} style={[styles.cell, { textAlign: rtl ? "right" : "left" }]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View
          key={ri}
          style={[
            styles.row,
            { flexDirection: dir },
            ri === rows.length - 1 ? { borderBottomWidth: 0 } : {},
          ]}
        >
          {r.map((c, ci) => (
            <Text
              key={ci}
              style={[
                styles.cell,
                typeof c === "number" ? styles.num : {},
                { textAlign: rtl ? "right" : "left" },
              ]}
            >
              {String(c)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export function ReportPdf({ report, range, labels, isAr }: ReportPdfProps) {
  const k = computeKpis(report);
  const kpiRows: Array<[string, number]> = [
    [labels.kpi.tickets, k.tickets],
    [labels.kpi.served, k.served],
    [labels.kpi.avgPrepMin, k.avgPrepMin],
    [labels.kpi.avgPickupMin, k.avgPickupMin],
    [labels.kpi.noShowPct, k.noShowPct],
    [labels.kpi.notifiedPct, k.notifiedPct],
    [labels.kpi.p90ReadyMin, k.p90ReadyMin],
  ];
  const hourRows = hourSeries(report)
    .filter((h) => h.tickets > 0)
    .map((h) => [h.name, h.tickets, h.avgReadyMin]);
  const dayRows = daySeries(report).map((d) => [d.name, d.tickets, d.avgPrepMin]);
  const channelRows = CHANNELS.map((c) => [labels.channels[c], report.by_channel?.[c] ?? 0]);
  const align = { textAlign: isAr ? ("right" as const) : ("left" as const) };

  return (
    <Document title={labels.title} author="Rgeeb">
      <Page size="A4" style={styles.page}>
        <View style={[styles.header, { flexDirection: isAr ? "row-reverse" : "row" }]}>
          <View>
            <Text style={[styles.title, align]}>{labels.title}</Text>
            <Text style={[styles.sub, align]}>{labels.period}</Text>
          </View>
          <Image src={RGEEB_LOGO_DATA_URL} style={styles.logo} />
        </View>

        <Text style={[styles.section, align]}>{labels.metric}</Text>
        <Table head={[labels.metric, labels.value]} rows={kpiRows} rtl={isAr} />

        <Text style={[styles.section, align]}>{labels.byHour}</Text>
        <Table head={[labels.hour, labels.tickets, labels.avgPrepMin]} rows={hourRows} rtl={isAr} />

        {dayRows.length > 0 && (
          <>
            <Text style={[styles.section, align]}>{labels.byDay}</Text>
            <Table
              head={[labels.day, labels.tickets, labels.avgPrepMin]}
              rows={dayRows}
              rtl={isAr}
            />
          </>
        )}

        <Text style={[styles.section, align]}>{labels.byChannel}</Text>
        <Table head={[labels.channel, labels.tickets]} rows={channelRows} rtl={isAr} />

        <View style={styles.footer} fixed>
          <Text>{labels.generated}</Text>
          <Text>
            {range.from} → {range.to}
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export default ReportPdf;
