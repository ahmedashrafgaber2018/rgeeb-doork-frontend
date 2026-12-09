"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { Download, FileDown, Loader2, Printer, RefreshCw } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@ahmedashrafgaber2018/ui";

export interface SettingsQrCardProps {
  qr: string | null;
  qrUrl: string;
  pdfBusy: boolean;
  hasSettings: boolean;
  onDownloadPng: () => void;
  onPrintSticker: () => void;
  onDownloadPdf: () => void;
  onRegenerateOpen: () => void;
}

export function SettingsQrCard({
  qr,
  qrUrl,
  pdfBusy,
  hasSettings,
  onDownloadPng,
  onPrintSticker,
  onDownloadPdf,
  onRegenerateOpen,
}: SettingsQrCardProps) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("pager.settings.qr")}</CardTitle>
        <CardDescription>{t("pager.settings.qrHint")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center rounded-xl border bg-white p-2">
          {qr ? (
            <img
              src={qr}
              alt={t("pager.settings.qr")}
              className="h-full w-full"
              data-testid="branch-qr"
            />
          ) : (
            <Skeleton className="h-full w-full" />
          )}
        </div>
        {qrUrl && (
          <p
            className="truncate text-center text-xs text-muted-foreground"
            dir="ltr"
            data-testid="branch-link"
          >
            {qrUrl}
          </p>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={!qr}
            onClick={onDownloadPng}
          >
            <Download className="h-4 w-4" />
            {t("pager.settings.downloadPng")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={!qr}
            onClick={onPrintSticker}
          >
            <Printer className="h-4 w-4" />
            {t("pager.settings.printSticker")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={!qr || pdfBusy}
            onClick={onDownloadPdf}
          >
            {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            {t("pager.settings.downloadPdf")}
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-full gap-1 text-destructive hover:text-destructive"
          onClick={onRegenerateOpen}
          disabled={!hasSettings}
        >
          <RefreshCw className="h-4 w-4" />
          {t("pager.settings.regenerate")}
        </Button>
      </CardContent>
    </Card>
  );
}
