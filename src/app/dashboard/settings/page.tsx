"use client";

import { PagerGate } from "@/components/pager/PagerGate";
import PagerSettingsView from "@/views/pager/PagerSettingsView";

export default function SettingsPage() {
  return (
    <PagerGate>
      <PagerSettingsView />
    </PagerGate>
  );
}
