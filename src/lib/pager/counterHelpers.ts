import type { PagerCounter } from "@/types/pager";

export type CounterStep = "idle" | "called" | "serving";

export function counterStep(c: PagerCounter | null | undefined): CounterStep {
  if (!c || !c.current) return "idle";
  return c.current.status === "serving" ? "serving" : "called";
}

export function primaryAction(step: CounterStep, waiting: number) {
  if (step === "idle") {
    return {
      key: "call-next",
      labelKey: "pager.counter.next",
      disabled: waiting === 0,
    } as const;
  }
  if (step === "called") {
    return {
      key: "start",
      labelKey: "pager.counter.start",
      disabled: false,
    } as const;
  }
  return {
    key: "finish",
    labelKey: "pager.counter.done",
    disabled: false,
  } as const;
}
