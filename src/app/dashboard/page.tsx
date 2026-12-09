"use client";

import { PagerGate } from "@/components/pager/PagerGate";
import PagerBoardView from "@/views/pager/PagerBoardView";

export default function DoorkDashboardPage() {
  return (
    <PagerGate>
      <PagerBoardView />
    </PagerGate>
  );
}
