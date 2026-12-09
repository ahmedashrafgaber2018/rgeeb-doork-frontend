"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Ban, BarChart3, FileSpreadsheet, UserX } from "lucide-react";
import { Badge, Button, Card, CardContent, cn } from "@ahmedashrafgaber2018/ui";
import { BOARD_COLUMNS, type todaySummary } from "@/lib/pager/boardHelpers";
import { COLUMN_META } from "./columnMeta";

export interface BoardSummaryStripProps {
  branchId: number | null;
  summary: ReturnType<typeof todaySummary>;
  openCount: number;
  servedCount: number;
  canExport: boolean;
  onExportCsv: () => void;
}

export function BoardSummaryStrip({
  branchId,
  summary,
  openCount,
  servedCount,
  canExport,
  onExportCsv,
}: BoardSummaryStripProps) {
  const { t } = useTranslation();

  return (
    <Card data-testid="today-summary">
      <CardContent className="flex flex-wrap items-center gap-2 p-3 text-xs">
        <span className="me-1 text-sm font-semibold">{t("pager.board.todaySummary")}</span>
        {BOARD_COLUMNS.map((col) => (
          <Badge
            key={col}
            variant="outline"
            className="gap-1.5 py-1 tabular-nums"
            data-testid={`summary-${col}`}
          >
            {COLUMN_META[col].icon}
            {t(COLUMN_META[col].label)}
            <span className={cn("rounded px-1.5 font-bold", COLUMN_META[col].badge)}>
              {summary[col]}
            </span>
          </Badge>
        ))}
        <Badge
          variant="outline"
          className="gap-1.5 py-1 tabular-nums text-muted-foreground"
          data-testid="summary-no_show"
        >
          <UserX className="h-4 w-4" />
          {t("pager.status.no_show")}
          <span className="rounded bg-muted px-1.5 font-bold">{summary.no_show}</span>
        </Badge>
        <Badge
          variant="outline"
          className="gap-1.5 py-1 tabular-nums text-muted-foreground"
          data-testid="summary-cancelled"
        >
          <Ban className="h-4 w-4" />
          {t("pager.status.cancelled")}
          <span className="rounded bg-muted px-1.5 font-bold">{summary.cancelled}</span>
        </Badge>
        <span className="text-muted-foreground tabular-nums" data-testid="summary-counts">
          {t("pager.board.counts", { open: openCount, served: servedCount })} ·{" "}
          {t("pager.board.totalToday", { n: summary.total })}
        </span>
        <span className="hidden text-muted-foreground xl:inline">
          · {t("pager.board.keyHint")}
        </span>
        <div className="ms-auto flex items-center gap-1">
          <Button asChild variant="outline" size="sm" className="h-8 gap-1">
            <Link
              href={`/dashboard/report?range=today${branchId != null ? `&branch=${branchId}` : ""}`}
              data-testid="today-report-link"
            >
              <BarChart3 className="h-4 w-4" />
              {t("pager.board.todayReport")}
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1"
            onClick={onExportCsv}
            disabled={!canExport}
            data-testid="today-csv"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {t("pager.report.exportCsv")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
