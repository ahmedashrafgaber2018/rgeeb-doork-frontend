"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, ExternalLink, Loader2, MonitorSmartphone, Tv } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@ahmedashrafgaber2018/ui";

export interface SettingsDisplayLinksCardProps {
  boardUrl: string;
  displayUrl: string;
  copied: "board" | "display" | null;
  hasSettings: boolean;
  testBusy: boolean;
  onCopyLink: (which: "board" | "display") => void;
  onTestTicket: () => void;
}

export function SettingsDisplayLinksCard({
  boardUrl,
  displayUrl,
  copied,
  hasSettings,
  testBusy,
  onCopyLink,
  onTestTicket,
}: SettingsDisplayLinksCardProps) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Tv className="h-4 w-4" />
          {t("pager.settings.boardUrl")}
        </CardTitle>
        <CardDescription>{t("pager.settings.boardUrlHint")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input
            readOnly
            dir="ltr"
            value={boardUrl}
            className="font-mono text-xs"
            aria-label={t("pager.settings.boardUrl")}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onCopyLink("board")}
            aria-label={t("pager.settings.copy")}
            disabled={!boardUrl}
            data-testid="copy-board-url"
          >
            {copied === "board" ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
          <Button
            asChild
            variant="outline"
            size="icon"
            aria-label={t("pager.settings.boardUrl")}
            disabled={!boardUrl}
          >
            <a href={boardUrl || "#"} target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="s-display-url" className="flex items-center gap-2">
            <MonitorSmartphone className="h-4 w-4" />
            {t("pager.settings.displayUrl")}
          </Label>
          <div className="flex gap-2">
            <Input
              id="s-display-url"
              readOnly
              dir="ltr"
              value={displayUrl}
              className="font-mono text-xs"
              aria-label={t("pager.settings.displayUrl")}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => onCopyLink("display")}
              aria-label={t("pager.settings.copyDisplayUrl")}
              disabled={!displayUrl}
              data-testid="copy-display-url"
            >
              {copied === "display" ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
            <Button
              asChild
              variant="outline"
              size="icon"
              aria-label={t("pager.settings.displayUrl")}
              disabled={!displayUrl}
            >
              <a href={displayUrl || "#"} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t("pager.settings.displayUrlHint")}</p>
        </div>

        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="gap-1"
            onClick={onTestTicket}
            disabled={!hasSettings || testBusy}
          >
            {testBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            {t("pager.settings.testTicket")}
          </Button>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("pager.settings.testTicketHint")}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
