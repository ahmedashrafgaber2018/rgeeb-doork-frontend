"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { MonitorSmartphone, Plus, QrCode } from "lucide-react";
import { Button, Card, CardContent } from "@ahmedashrafgaber2018/ui";
import { displayLink } from "@/lib/pager/links";
import type { PagerBranchSettings } from "@/types/pager";

export interface BoardEmptyStateProps {
  noBranch: boolean;
  manage: boolean;
  settings?: PagerBranchSettings;
  onNewTicket: () => void;
}

export function BoardEmptyState({
  noBranch,
  manage,
  settings,
  onNewTicket,
}: BoardEmptyStateProps) {
  const { t } = useTranslation();

  if (noBranch) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          {t("pager.board.empty")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
        <QrCode className="h-10 w-10 text-muted-foreground" />
        <p className="text-lg font-semibold">{t("pager.board.empty")}</p>
        <p className="max-w-md text-sm text-muted-foreground">{t("pager.board.emptyHint")}</p>
        <p className="max-w-md text-xs text-muted-foreground" data-testid="empty-display-hint">
          {t("pager.board.emptyDisplayHint")}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={onNewTicket} className="gap-2">
            <Plus className="h-4 w-4" />
            {t("pager.board.newTicket")}
          </Button>
          {manage && (
            <Button asChild variant="outline" className="gap-2">
              <Link href="/dashboard/settings">
                <QrCode className="h-4 w-4" />
                {t("pager.board.emptyCta")}
              </Link>
            </Button>
          )}
          {settings?.token && (
            <Button asChild variant="outline" className="gap-2">
              <a
                href={displayLink(settings.token)}
                target="_blank"
                rel="noreferrer"
                data-testid="open-display"
              >
                <MonitorSmartphone className="h-4 w-4" />
                {t("pager.board.openDisplay")}
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
