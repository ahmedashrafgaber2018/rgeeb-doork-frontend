"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Check, Settings } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  ConfirmDeleteDialog,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  useIsMobile,
} from "@ahmedashrafgaber2018/ui";
import { TicketCard } from "@/components/pager/TicketCard";
import { NewTicketDialog } from "@/components/pager/NewTicketDialog";
import { QueueOverviewView } from "./QueueOverviewView";
import { usePagerEntitlement } from "@/hooks/pager/usePagerEntitlement";
import {
  usePagerBranches,
  usePagerMutations,
  usePagerSettings,
  usePagerTickets,
} from "@/services/pager/queries";
import { ApiError, pagerErrorKey } from "@/services/pagerService";
import type { PagerStatus, PagerTicket } from "@/types/pager";
import {
  ACTION_TARGET,
  BOARD_COLUMNS,
  BRANCH_STORAGE_KEY,
  SOUND_STORAGE_KEY,
  bulkReadyCandidates,
  canMove,
  counters,
  filterTickets,
  groupByColumn,
  newCustomerTickets,
  pickBranch,
  todaySummary,
  type BoardColumnId,
  type TicketAction,
} from "@/lib/pager/boardHelpers";
import { buildTicketsCsv, downloadText, toIsoDay } from "@/lib/pager/reportHelpers";
import {
  COLUMN_META,
  DraggableTicket,
  DroppableColumn,
  playNewTicketBeep,
} from "./board/columnMeta";
import { BoardHeader } from "./board/BoardHeader";
import { BoardSummaryStrip } from "./board/BoardSummaryStrip";
import { BoardEmptyState } from "./board/BoardEmptyState";

export { playNewTicketBeep };

const readStorage = (k: string): string | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeStorage = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

export default function PagerBoardView() {
  const { t } = useTranslation();
  const { manage } = usePagerEntitlement();
  const isMobile = useIsMobile();

  // branch
  const branchesQ = usePagerBranches();
  const branches = branchesQ.data ?? [];
  const [branchId, setBranchId] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (branches.length === 0) return;
    setBranchId((cur) => {
      if (cur != null && branches.some((b) => b.branch_id === cur)) return cur;
      return pickBranch(readStorage(BRANCH_STORAGE_KEY), branches);
    });
  }, [branches]);
  const selectBranch = (id: number) => {
    setBranchId(id);
    writeStorage(BRANCH_STORAGE_KEY, String(id));
    setSelected(new Set());
  };

  const settingsQ = usePagerSettings(branchId);
  const ticketsQ = usePagerTickets(branchId);
  const { createTicket, setStatus, bulkStatus, cancelTicket, adoptTicket } = usePagerMutations(
    branchId ?? "none",
  );

  const tickets = ticketsQ.data?.tickets ?? [];
  const counts = ticketsQ.data?.counts;

  // optimistic render-time overrides
  const [overrides, setOverrides] = React.useState<Record<number, PagerStatus>>({});
  React.useEffect(() => {
    setOverrides((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      let changed = false;
      const next = { ...prev };
      for (const tk of tickets) {
        if (next[tk.id] && next[tk.id] === tk.status) {
          delete next[tk.id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [tickets]);
  const statusOf = React.useCallback(
    (tk: PagerTicket): PagerStatus => overrides[tk.id] ?? tk.status,
    [overrides],
  );
  const clearOverride = (id: number) =>
    setOverrides((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

  // search / selection / dialogs
  const [query, setQuery] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [newOpen, setNewOpen] = React.useState(false);
  const [cancelTarget, setCancelTarget] = React.useState<PagerTicket | null>(null);
  const [highlightId, setHighlightId] = React.useState<number | null>(null);
  const [pendingIds, setPendingIds] = React.useState<Set<number>>(new Set());

  // sound
  const [sound, setSound] = React.useState<boolean>(() => readStorage(SOUND_STORAGE_KEY) !== "0");
  const toggleSound = () => {
    setSound((s) => {
      writeStorage(SOUND_STORAGE_KEY, s ? "0" : "1");
      return !s;
    });
  };
  const prevIds = React.useRef<Set<number> | null>(null);
  React.useEffect(() => {
    if (!ticketsQ.data) return;
    const ids = new Set(tickets.map((tk) => tk.id));
    if (prevIds.current && sound) {
      const fresh = newCustomerTickets(prevIds.current, tickets);
      if (fresh.length > 0) playNewTicketBeep();
    }
    prevIds.current = ids;
  }, [tickets, ticketsQ.data, sound]);
  React.useEffect(() => {
    prevIds.current = null;
  }, [branchId]);

  // keyboard: digits focus search, N opens new ticket
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (typing || newOpen || cancelTarget || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        searchRef.current?.focus();
        return;
      }
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setNewOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [newOpen, cancelTarget]);

  // derived
  const visible = React.useMemo(() => filterTickets(tickets, query), [tickets, query]);
  const grouped = React.useMemo(() => groupByColumn(visible, statusOf), [visible, statusOf]);
  const headerCounts = React.useMemo(() => counters(tickets, counts), [tickets, counts]);
  const openCount = headerCounts.received + headerCounts.preparing + headerCounts.ready;
  const summary = React.useMemo(() => todaySummary(tickets, counts), [tickets, counts]);
  const bulkIds = React.useMemo(() => bulkReadyCandidates(tickets, selected), [tickets, selected]);

  const exportTodayCsv = () => {
    if (tickets.length === 0) return;
    const statuses: Record<string, string> = {};
    for (const s of ["received", "preparing", "ready", "served", "no_show", "cancelled"])
      statuses[s] = t(`pager.status.${s}`);
    const csv = buildTicketsCsv(tickets, {
      orderNo: t("pager.ticket.orderNo"),
      status: t("pager.board.csvStatus"),
      source: t("pager.board.csvSource"),
      createdAt: t("pager.board.csvCreatedAt"),
      readyAt: t("pager.board.csvReadyAt"),
      closedAt: t("pager.board.csvClosedAt"),
      waitedMin: t("pager.board.csvWaitedMin"),
      channel: t("pager.report.channel"),
      note: t("pager.ticket.note"),
      statuses,
      sources: {
        cashier: t("pager.board.sourceCashier"),
        customer: t("pager.board.customerBadge"),
      },
    });
    downloadText(`doork-tickets-${branchId ?? "branch"}-${toIsoDay(new Date())}.csv`, csv);
    toast.success(t("pager.report.exported"));
  };

  // ── transitions ───────────────────────────────────────────────────────────
  const onTransitionError = React.useCallback(
    (err: unknown) => {
      const key = pagerErrorKey(err);
      if (key === "pager_ticket_closed") {
        toast.error(t("pager.board.closedToast"));
      } else if (
        key === "pager_invalid_transition" ||
        (err instanceof ApiError && err.status === 422)
      ) {
        toast.error(t("pager.board.notAllowed"));
      } else {
        toast.error(t("pager.board.moveFailed"));
      }
      void ticketsQ.refetch();
    },
    [t, ticketsQ],
  );

  const moveTicket = React.useCallback(
    (ticket: PagerTicket, status: PagerStatus) => {
      setOverrides((prev) => ({ ...prev, [ticket.id]: status }));
      setPendingIds((p) => new Set(p).add(ticket.id));
      setStatus.mutate(
        { id: ticket.id, status },
        {
          onError: (err) => {
            clearOverride(ticket.id);
            onTransitionError(err);
          },
          onSettled: () =>
            setPendingIds((p) => {
              const n = new Set(p);
              n.delete(ticket.id);
              return n;
            }),
        },
      );
    },
    [setStatus, onTransitionError],
  );

  const handleAction = React.useCallback(
    (ticket: PagerTicket, action: TicketAction) => {
      if (action === "cancel") {
        setCancelTarget(ticket);
        return;
      }
      moveTicket(ticket, ACTION_TARGET[action]);
    },
    [moveTicket],
  );

  const confirmCancel = () => {
    const tk = cancelTarget;
    if (!tk) return;
    cancelTicket.mutate(tk.id, {
      onSuccess: () => toast.success(t("pager.board.cancelled")),
      onError: onTransitionError,
      onSettled: () => setCancelTarget(null),
    });
  };

  const runBulkReady = () => {
    if (bulkIds.length === 0) return;
    setOverrides((prev) => {
      const next = { ...prev };
      bulkIds.forEach((id) => (next[id] = "ready"));
      return next;
    });
    bulkStatus.mutate(
      { ids: bulkIds, status: "ready" },
      {
        onError: (err) => {
          setOverrides((prev) => {
            const next = { ...prev };
            bulkIds.forEach((id) => delete next[id]);
            return next;
          });
          onTransitionError(err);
        },
        onSuccess: () => setSelected(new Set()),
      },
    );
  };

  const onSelectChange = (ticket: PagerTicket, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(ticket.id);
      else n.delete(ticket.id);
      return n;
    });

  const openExisting = (ticket: PagerTicket) => {
    setQuery(ticket.order_no);
    setHighlightId(ticket.id);
    window.setTimeout(() => setHighlightId(null), 4000);
  };

  // ── dnd ───────────────────────────────────────────────────────────────────
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const [activeId, setActiveId] = React.useState<number | null>(null);
  const activeTicket = React.useMemo(
    () => tickets.find((tk) => tk.id === activeId) ?? null,
    [tickets, activeId],
  );

  const resolveColumn = (overId: string, data?: Record<string, unknown>): BoardColumnId | null => {
    if ((BOARD_COLUMNS as readonly string[]).includes(overId)) return overId as BoardColumnId;
    const c = data?.columnId;
    return typeof c === "string" && (BOARD_COLUMNS as readonly string[]).includes(c)
      ? (c as BoardColumnId)
      : null;
  };
  const handleDragStart = (e: DragStartEvent) => setActiveId(Number(e.active.id));
  const handleDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (!e.over) return;
    const id = Number(e.active.id);
    const ticket = tickets.find((tk) => tk.id === id);
    if (!ticket) return;
    const target = resolveColumn(
      String(e.over.id),
      e.over.data.current as Record<string, unknown> | undefined,
    );
    if (!target) return;
    const from = statusOf(ticket);
    if (target === from) return;
    if (!canMove(from, target, { sinceReadySec: ticket.since_ready_sec })) {
      toast.warning(t("pager.board.notAllowed"));
      return;
    }
    moveTicket(ticket, target);
  };

  // ── render ────────────────────────────────────────────────────────────────
  const settings = settingsQ.data;
  const isEmpty = !ticketsQ.isLoading && !!ticketsQ.data && tickets.length === 0;
  const noBranch = !branchesQ.isLoading && branches.length === 0;

  const renderColumnBody = (col: BoardColumnId) => {
    const list = grouped[col];
    if (ticketsQ.isLoading) {
      return Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="h-36 animate-pulse rounded-xl bg-muted" />
      ));
    }
    if (list.length === 0) {
      return (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/60 py-10 text-center text-xs text-muted-foreground">
          {query ? t("pager.board.noMatch") : t("pager.board.dragHint")}
        </div>
      );
    }
    return list.map((tk) => (
      <DraggableTicket
        key={tk.id}
        ticket={tk}
        columnId={col}
        manage={manage}
        isActive={activeId === tk.id}
        selectable={col === "received" || col === "preparing"}
        selected={selected.has(tk.id)}
        onSelectChange={onSelectChange}
        onAction={handleAction}
        highlighted={highlightId === tk.id}
        pending={pendingIds.has(tk.id)}
      />
    ));
  };

  if (settingsQ.data?.mode === "queue") {
    return (
      <QueueOverviewView
        branchId={branchId}
        branches={branches}
        onSelectBranch={selectBranch}
        manage={manage}
      />
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-6 lg:p-8" data-testid="pager-board">
      <BoardHeader
        branches={branches}
        branchId={branchId}
        onSelectBranch={selectBranch}
        query={query}
        onQueryChange={setQuery}
        searchRef={searchRef}
        sound={sound}
        onToggleSound={toggleSound}
        isFetching={ticketsQ.isFetching}
        onRefresh={() => void ticketsQ.refetch()}
        manage={manage}
        onNewTicket={() => setNewOpen(true)}
      />

      <BoardSummaryStrip
        branchId={branchId}
        summary={summary}
        openCount={openCount}
        servedCount={headerCounts.served}
        canExport={tickets.length > 0}
        onExportCsv={exportTodayCsv}
      />

      {settings && !settings.enabled && (
        <Card className="border-amber-500/40 bg-amber-500/10">
          <CardContent className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <span>{t("pager.board.disabledBanner")}</span>
            {manage && (
              <Button asChild variant="outline" size="sm" className="gap-1">
                <Link href="/dashboard/settings">
                  <Settings className="h-4 w-4" />
                  {t("pager.board.openSettings")}
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {selected.size > 0 && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-wrap items-center gap-2 p-3">
            <span className="text-sm font-medium tabular-nums">
              {t("pager.board.selected", { n: selected.size })}
            </span>
            <Button
              type="button"
              size="sm"
              className="gap-1 bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={bulkIds.length === 0 || bulkStatus.isPending}
              onClick={runBulkReady}
              data-testid="bulk-ready"
            >
              <Check className="h-4 w-4" />
              {t("pager.board.bulkReady")}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              {t("pager.board.clearSelection")}
            </Button>
          </CardContent>
        </Card>
      )}

      {noBranch || (isEmpty && !query) ? (
        <BoardEmptyState
          noBranch={noBranch}
          manage={manage}
          settings={settings}
          onNewTicket={() => setNewOpen(true)}
        />
      ) : isMobile ? (
        <Tabs defaultValue="received" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            {BOARD_COLUMNS.map((col) => (
              <TabsTrigger key={col} value={col} className="gap-1 text-xs">
                {t(COLUMN_META[col].label)}
                <span
                  className={cn(
                    "rounded px-1 text-[10px] font-bold tabular-nums",
                    COLUMN_META[col].badge,
                  )}
                >
                  {grouped[col].length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
          {BOARD_COLUMNS.map((col) => (
            <TabsContent key={col} value={col} className="mt-3 flex flex-col gap-2">
              {renderColumnBody(col)}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {BOARD_COLUMNS.map((col) => (
              <DroppableColumn key={col} col={col} count={grouped[col].length}>
                {renderColumnBody(col)}
              </DroppableColumn>
            ))}
          </div>
          <DragOverlay dropAnimation={{ duration: 180, easing: "ease" }}>
            {activeTicket ? (
              <TicketCard
                ticket={activeTicket}
                manage={manage}
                onAction={() => undefined}
                isOverlay
                className="w-72 shadow-xl"
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <NewTicketDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        settings={settings}
        manage={manage}
        onCreate={(input) => createTicket.mutateAsync(input)}
        onOpenExisting={openExisting}
        onAdopt={(ticket) => adoptTicket.mutateAsync(ticket.id)}
      />

      <ConfirmDeleteDialog
        open={cancelTarget != null}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        onConfirm={confirmCancel}
        isLoading={cancelTicket.isPending}
        title={t("pager.board.cancelTitle", { no: cancelTarget?.order_no ?? "" })}
        description={t("pager.board.cancelDesc")}
        confirmLabel={t("pager.board.cancelConfirm", { no: cancelTarget?.order_no ?? "" })}
        cancelLabel={t("pager.board.cancelKeep")}
      />
    </div>
  );
}
