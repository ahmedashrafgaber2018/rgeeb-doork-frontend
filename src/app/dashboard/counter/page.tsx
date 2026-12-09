"use client";

import { PagerGate } from "@/components/pager/PagerGate";
import CounterConsoleView from "@/views/pager/CounterConsoleView";

export default function CounterPage() {
  return (
    <PagerGate>
      <CounterConsoleView />
    </PagerGate>
  );
}
