"use client";

import { PagerGate } from "@/components/pager/PagerGate";
import PagerPlanView from "@/views/pager/PagerPlanView";

export default function PlanPage() {
  return (
    <PagerGate>
      <PagerPlanView />
    </PagerGate>
  );
}
