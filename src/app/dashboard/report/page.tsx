"use client";

import { PagerGate } from "@/components/pager/PagerGate";
import PagerReportView from "@/views/pager/PagerReportView";

export default function ReportPage() {
  return (
    <PagerGate>
      <PagerReportView />
    </PagerGate>
  );
}
