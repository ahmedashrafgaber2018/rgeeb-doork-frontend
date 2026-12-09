"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import {
  BarChart3,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from "@ahmedashrafgaber2018/ui";
export interface BoardBranchOption {
  branch_id: number;
  name: string;
}

export interface BoardHeaderProps {
  branches: BoardBranchOption[];
  branchId: number | null;
  onSelectBranch: (id: number) => void;
  query: string;
  onQueryChange: (value: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  sound: boolean;
  onToggleSound: () => void;
  isFetching: boolean;
  onRefresh: () => void;
  manage: boolean;
  onNewTicket: () => void;
}

export function BoardHeader({
  branches,
  branchId,
  onSelectBranch,
  query,
  onQueryChange,
  searchRef,
  sound,
  onToggleSound,
  isFetching,
  onRefresh,
  manage,
  onNewTicket,
}: BoardHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{t("pager.board.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("pager.board.subtitle")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {branches.length > 1 && (
          <Select
            value={branchId != null ? String(branchId) : undefined}
            onValueChange={(v) => onSelectBranch(Number(v))}
          >
            <SelectTrigger className="w-44" aria-label={t("pager.board.branch")}>
              <SelectValue placeholder={t("pager.board.branch")} />
            </SelectTrigger>
            <SelectContent>
              {branches.map((b) => (
                <SelectItem key={b.branch_id} value={String(b.branch_id)}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t("pager.board.search")}
            className="w-44 ps-8 tabular-nums"
            inputMode="search"
            aria-label={t("pager.board.search")}
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              className="absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-label={t("common.clear", "Clear")}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onToggleSound}
          aria-pressed={sound}
          aria-label={sound ? t("pager.board.soundOn") : t("pager.board.soundOff")}
          title={t("pager.board.sound")}
        >
          {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRefresh}
          aria-label={t("pager.board.refresh")}
          className={cn(isFetching && "animate-spin")}
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button
          asChild
          type="button"
          variant="outline"
          size="icon"
          title={t("pager.board.openReport")}
        >
          <Link
            href={`/dashboard/report?range=today${branchId != null ? `&branch=${branchId}` : ""}`}
            aria-label={t("pager.board.openReport")}
            data-testid="header-report-link"
          >
            <BarChart3 className="h-4 w-4" />
          </Link>
        </Button>
        {manage && (
          <Button
            asChild
            type="button"
            variant="outline"
            size="icon"
            title={t("pager.board.openSettings")}
          >
            <Link
              href={`/dashboard/settings${branchId != null ? `?branch=${branchId}` : ""}`}
              aria-label={t("pager.board.openSettings")}
              data-testid="header-settings-link"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </Button>
        )}
        <Button
          type="button"
          size="lg"
          className="h-11 gap-2 text-base font-bold"
          onClick={onNewTicket}
          disabled={branchId == null}
          data-testid="new-ticket"
        >
          <Plus className="h-5 w-5" />
          {t("pager.board.newTicket")}
        </Button>
      </div>
    </div>
  );
}
