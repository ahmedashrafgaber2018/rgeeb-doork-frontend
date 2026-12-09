import { describe, expect, it } from "vitest";
import {
  allowedActions,
  bulkReadyCandidates,
  canMove,
  columnOf,
  counters,
  filterTickets,
  groupByColumn,
  newCustomerTickets,
  pickBranch,
  todaySummary,
} from "@/lib/pager/boardHelpers";
import { counterStep, primaryAction } from "@/lib/pager/counterHelpers";
import {
  EMPTY_SETTINGS_FORM,
  formToInput,
  isDirty,
  settingsToForm,
  validateSettingsForm,
} from "@/lib/pager/settingsForm";
import type { PagerCounter, PagerTicket } from "@/types/pager";

function makeTicket(overrides: Partial<PagerTicket> = {}): PagerTicket {
  return {
    id: 1,
    code: "ABC123",
    order_no: "101",
    status: "received",
    source: "cashier",
    channel: "none",
    created_at: "2026-12-09T10:00:00Z",
    preparing_at: null,
    ready_at: null,
    served_at: null,
    closed_at: null,
    waited_sec: 120,
    since_ready_sec: 0,
    note: null,
    eta_min: null,
    version: 1,
    notified_at: null,
    notify_error: null,
    has_phone: false,
    ticket_url: "https://doork.rgeeb.com/t/ABC123",
    ...overrides,
  };
}

describe("Doork boardHelpers", () => {
  it("maps statuses to board columns including closed statuses", () => {
    expect(columnOf("received")).toBe("received");
    expect(columnOf("preparing")).toBe("preparing");
    expect(columnOf("ready")).toBe("ready");
    expect(columnOf("served")).toBe("served");
    expect(columnOf("no_show")).toBe("served");
    expect(columnOf("cancelled")).toBe("served");
    expect(columnOf("unknown")).toBeNull();
  });

  it("enforces allowedActions and 2-minute undo window", () => {
    expect(allowedActions({ status: "received", since_ready_sec: 0 }, { manage: false })).toEqual([
      "start",
      "ready",
    ]);
    expect(allowedActions({ status: "received", since_ready_sec: 0 }, { manage: true })).toEqual([
      "start",
      "ready",
      "cancel",
    ]);
    expect(allowedActions({ status: "ready", since_ready_sec: 60 }, { manage: false })).toEqual([
      "served",
      "undo",
    ]);
    expect(allowedActions({ status: "ready", since_ready_sec: 180 }, { manage: false })).toEqual([
      "served",
    ]);
    expect(allowedActions({ status: "served", since_ready_sec: 0 }, { manage: true })).toEqual([]);
  });

  it("validates drag-and-drop transitions via canMove", () => {
    expect(canMove("received", "preparing")).toBe(true);
    expect(canMove("received", "ready")).toBe(true);
    expect(canMove("received", "served")).toBe(false);
    expect(canMove("preparing", "ready")).toBe(true);
    expect(canMove("ready", "served")).toBe(true);
    expect(canMove("ready", "preparing", { sinceReadySec: 90 })).toBe(true);
    expect(canMove("ready", "preparing", { sinceReadySec: 150 })).toBe(false);
  });

  it("groups tickets FIFO for active columns and newest-first for served", () => {
    const t1 = makeTicket({ id: 1, status: "received", created_at: "2026-12-09T10:05:00Z" });
    const t2 = makeTicket({ id: 2, status: "received", created_at: "2026-12-09T10:01:00Z" });
    const s1 = makeTicket({ id: 3, status: "served", served_at: "2026-12-09T10:10:00Z" });
    const s2 = makeTicket({ id: 4, status: "served", served_at: "2026-12-09T10:20:00Z" });

    const grouped = groupByColumn([t1, t2, s1, s2]);
    expect(grouped.received.map((t) => t.id)).toEqual([2, 1]);
    expect(grouped.served.map((t) => t.id)).toEqual([4, 3]);
  });

  it("filters tickets, computes bulk candidates, detects new customer tickets, and summarizes counts", () => {
    const t1 = makeTicket({ id: 1, order_no: "101", status: "received", source: "customer" });
    const t2 = makeTicket({ id: 2, order_no: "205", status: "ready", source: "cashier" });

    expect(filterTickets([t1, t2], "205").map((t) => t.id)).toEqual([2]);
    expect(bulkReadyCandidates([t1, t2], new Set([1, 2]))).toEqual([1]);
    expect(newCustomerTickets(new Set([2]), [t1, t2]).map((t) => t.id)).toEqual([1]);
    expect(counters([t1, t2])).toEqual({ received: 1, preparing: 0, ready: 1, served: 0 });
    expect(todaySummary([t1, t2]).total).toBe(2);
    expect(pickBranch("2", [{ branch_id: 1 }, { branch_id: 2 }])).toBe(2);
    expect(pickBranch("99", [{ branch_id: 1 }, { branch_id: 2 }])).toBe(1);
  });
});

describe("Doork counterHelpers", () => {
  it("computes counterStep and primaryAction for idle, called, and serving", () => {
    expect(counterStep(null)).toBe("idle");
    expect(primaryAction("idle", 0)).toEqual({
      key: "call-next",
      labelKey: "pager.counter.next",
      disabled: true,
    });
    expect(primaryAction("idle", 3).disabled).toBe(false);

    const calledCounter = {
      id: 1,
      current: makeTicket({ status: "ready" }),
    } as PagerCounter;
    expect(counterStep(calledCounter)).toBe("called");
    expect(primaryAction("called", 0).key).toBe("start");

    const servingCounter = {
      id: 1,
      current: makeTicket({ status: "serving" }),
    } as PagerCounter;
    expect(counterStep(servingCounter)).toBe("serving");
    expect(primaryAction("serving", 0).key).toBe("finish");
  });
});

describe("Doork settingsForm", () => {
  it("validates ETA, auto_no_show, hex color, and logo URL", () => {
    expect(validateSettingsForm(EMPTY_SETTINGS_FORM)).toEqual({});
    const errs = validateSettingsForm({
      ...EMPTY_SETTINGS_FORM,
      eta_min: "0",
      auto_no_show_min: "2",
      theme_color: "not-hex",
      logo_url: "ftp://bad",
    });
    expect(errs.eta_min).toBe("pager.settings.etaRange");
    expect(errs.auto_no_show_min).toBe("pager.settings.noShowRange");
    expect(errs.theme_color).toBe("pager.settings.colorInvalid");
    expect(errs.logo_url).toBe("pager.settings.logoInvalid");
  });

  it("maps form to API input and detects dirty state", () => {
    const base = settingsToForm(undefined);
    const edited = { ...base, display_name_ar: "فرع الرياض", theme_color: "#fe9920" };
    expect(isDirty(base, edited)).toBe(true);
    const input = formToInput(edited);
    expect(input.display_name_ar).toBe("فرع الرياض");
    expect(input.display_name_en).toBeNull();
    expect(input.theme_color).toBe("#FE9920");
  });
});
