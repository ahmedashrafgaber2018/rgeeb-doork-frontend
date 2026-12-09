"use client";

import { PagerGate } from "@/components/pager/PagerGate";
import PagerSetupView from "@/views/pager/PagerSetupView";

export default function SetupPage() {
  return (
    <PagerGate>
      <PagerSetupView />
    </PagerGate>
  );
}
