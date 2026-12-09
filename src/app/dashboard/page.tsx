"use client";

import { EmptyState, PageHeader, StatCard } from "@ahmedashrafgaber2018/ui";
import { BellRing, CheckCircle2, Clock, UserX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { env } from "@/lib/env";

export default function DoorkConsolePage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <PageHeader title={t("overview.title")} description={t("overview.subtitle", { api: env.doorkApiUrl })} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("overview.waiting")} value="—" icon={<Clock />} />
        <StatCard label={t("overview.ready")} value="—" icon={<BellRing />} />
        <StatCard label={t("overview.servedToday")} value="—" icon={<CheckCircle2 />} />
        <StatCard label={t("overview.noShow")} value="—" icon={<UserX />} />
      </div>

      <div className="bg-card rounded-xl border">
        <EmptyState title={t("overview.emptyTitle")} description={t("overview.emptyDesc")} />
      </div>
    </div>
  );
}
