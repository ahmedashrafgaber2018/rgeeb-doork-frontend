import { describe, expect, it } from "vitest";
import { getOrCreateDeviceId, parseDoorkError } from "./client";
import { getAllowedTransitions, isClosedStatus } from "./statusMachine";

describe("parseDoorkError", () => {
  it("extracts code and message from module/tenancy envelopes", async () => {
    const res = new Response(
      JSON.stringify({ status: false, code: "doork_feature_not_in_plan", message: "Upgrade plan", data: { feature: "api" } }),
      { status: 402, headers: { "Content-Type": "application/json" } },
    );
    const err = await parseDoorkError(res);
    expect(err.status).toBe(402);
    expect(err.code).toBe("doork_feature_not_in_plan");
    expect(err.data).toEqual({ feature: "api" });
    expect(err.isRawKey).toBe(false);
  });

  it("handles bare framework 401 and 429 with Retry-After", async () => {
    const unauth = await parseDoorkError(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401 }));
    expect(unauth.code).toBeNull();
    expect(unauth.status).toBe(401);

    const limited = await parseDoorkError(
      new Response(JSON.stringify({ message: "Too Many Attempts." }), { status: 429, headers: { "Retry-After": "45" } }),
    );
    expect(limited.retryAfterSec).toBe(45);
  });

  it("flags untranslated raw keys like no_active_subscription", async () => {
    const res = new Response(
      JSON.stringify({ status: false, code: "no_active_subscription", message: "no_active_subscription", data: null }),
      { status: 400 },
    );
    const err = await parseDoorkError(res);
    expect(err.isRawKey).toBe(true);
  });
});

describe("statusMachine", () => {
  it("enforces the 2-minute undo window in pager mode", () => {
    const now = Date.parse("2026-12-09T10:05:00Z");
    expect(getAllowedTransitions("pager", "ready", { readyAt: "2026-12-09T10:04:00Z", nowMs: now })).toContain("preparing");
    expect(getAllowedTransitions("pager", "ready", { readyAt: "2026-12-09T10:01:00Z", nowMs: now })).not.toContain("preparing");
    expect(getAllowedTransitions("pager", "ready", { readyAt: "2026-12-09T10:04:00Z", nowMs: now })).not.toContain("no_show");
  });

  it("allows queue ready -> serving, served, received, no_show, cancelled", () => {
    expect(getAllowedTransitions("queue", "ready")).toEqual(["serving", "served", "received", "no_show", "cancelled"]);
    expect(isClosedStatus("served")).toBe(true);
    expect(isClosedStatus("ready")).toBe(false);
  });
});

describe("getOrCreateDeviceId", () => {
  it("returns a stable id under 128 characters", () => {
    const a = getOrCreateDeviceId();
    const b = getOrCreateDeviceId();
    expect(a).toBe(b);
    expect(a.length).toBeGreaterThan(0);
    expect(a.length).toBeLessThanOrEqual(128);
  });
});
