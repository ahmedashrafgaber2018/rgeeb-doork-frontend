"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, Check, Loader2, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ahmedashrafgaber2018/ui";
import { Button } from "@ahmedashrafgaber2018/ui";
import { Badge } from "@ahmedashrafgaber2018/ui";
import { DOORK_PLAN_ERROR_EVENT, type DoorkPlanError } from "@/services/pagerService";
import { useDoorkAccount, useDoorkBillingMutations, useDoorkPlans } from "@/services/pager/queries";
import { useIsAr } from "@ahmedashrafgaber2018/ui";
import { cn } from "@ahmedashrafgaber2018/ui";
import type { DoorkPlanItem, DoorkPlanKey } from "@/types/pager";

const FALLBACK_PLANS: DoorkPlanItem[] = [
  {
    plan: "pro",
    name_ar: "برو",
    name_en: "Pro",
    price_monthly_sar: 50,
    price_yearly_sar: 500,
    popular: true,
    limits: {
      plan: "pro",
      max_branches: 3,
      max_queues: 5,
      max_counters: 5,
      tickets_month: 3000,
      report_days: 30,
      branding: false,
      voice_call: true,
      remote_join: false,
      rating: true,
      transfer: false,
      api: false,
    },
  },
  {
    plan: "business",
    name_ar: "أعمال",
    name_en: "Business",
    price_monthly_sar: 100,
    price_yearly_sar: 1000,
    limits: {
      plan: "business",
      max_branches: 10,
      max_queues: null,
      max_counters: null,
      tickets_month: null,
      report_days: 365,
      branding: false,
      voice_call: true,
      remote_join: true,
      rating: true,
      transfer: true,
      api: true,
    },
  },
];

export interface DoorkUpgradeDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialReason?: { code: string; limit?: string } | null;
}

export function DoorkUpgradeDialog({
  open: controlledOpen,
  onOpenChange,
  initialReason = null,
}: DoorkUpgradeDialogProps) {
  const { t } = useTranslation();
  const isAr = useIsAr();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [reason, setReason] = React.useState<{ code: string; limit?: string } | null>(
    initialReason,
  );
  const [cycle, setCycle] = React.useState<"monthly" | "yearly">("monthly");
  const [selectedPlan, setSelectedPlan] = React.useState<DoorkPlanKey>("pro");

  const isOpen = controlledOpen ?? internalOpen;
  const setOpen = React.useCallback(
    (next: boolean) => {
      setInternalOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  // Single 402 listener for the Doork layout (A2)
  React.useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<DoorkPlanError>).detail;
      setReason({
        code: detail?.code ?? "doork_limit_reached",
        limit: detail?.limit,
      });
      setOpen(true);
    };
    window.addEventListener(DOORK_PLAN_ERROR_EVENT, handler);
    return () => window.removeEventListener(DOORK_PLAN_ERROR_EVENT, handler);
  }, [setOpen]);

  const accountQ = useDoorkAccount({ enabled: isOpen });
  const plansQ = useDoorkPlans({ enabled: isOpen });
  const { checkout } = useDoorkBillingMutations();

  const plans = React.useMemo(() => {
    const raw = (plansQ.data ?? []).filter((p) => p.plan !== "free");
    return raw.length > 0 ? raw : FALLBACK_PLANS;
  }, [plansQ.data]);

  const currentPlan = accountQ.data?.plan ?? "free";

  const handleUpgrade = async () => {
    try {
      const res = await checkout.mutateAsync({ plan: selectedPlan, cycle });
      if (res.payment_url) {
        window.location.href = res.payment_url;
        return;
      }
      toast.success(t("pager.plan.upgraded", "تم تحديث الخطة بنجاح"));
      setOpen(false);
    } catch {
      toast.error(t("pager.settings.saveFailed", "تعذر الحفظ"));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <DialogContent
        className="w-[95vw] sm:max-w-xl sm:rounded-2xl"
        data-testid="doork-upgrade-dialog"
      >
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <DialogTitle className="text-lg font-bold">
              {t("pager.plan.upgrade", "ترقية خطة دورك")}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs sm:text-sm">
            {reason?.code === "doork_feature_not_in_plan"
              ? t("pager.plan.featureLocked", "هذه الميزة متاحة في خطة أعلى")
              : t("pager.plan.limitReached", "وصلت إلى الحد المسموح في خطتك الحالية")}
            {reason?.limit ? ` (${reason.limit})` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex items-center justify-center gap-2 rounded-lg bg-muted/50 p-1">
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                cycle === "monthly" ? "bg-background shadow-sm" : "text-muted-foreground",
              )}
            >
              {t("pager.plan.monthly", "شهري")}
            </button>
            <button
              type="button"
              onClick={() => setCycle("yearly")}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5",
                cycle === "yearly" ? "bg-background shadow-sm" : "text-muted-foreground",
              )}
            >
              <span>{t("pager.plan.yearly", "سنوي")}</span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {t("pager.plan.twoMonthsFree", "شهران مجاناً")}
              </Badge>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {plans.map((p) => {
              const active = selectedPlan === p.plan;
              const isCurrent = currentPlan === p.plan;
              const price =
                cycle === "yearly"
                  ? (p.price_yearly_sar ?? (p.price_monthly_sar ?? 0) * 10)
                  : p.price_monthly_sar;
              const label = isAr ? p.name_ar || p.plan : p.name_en || p.plan;
              return (
                <button
                  key={p.plan}
                  type="button"
                  onClick={() => setSelectedPlan(p.plan)}
                  className={cn(
                    "relative flex flex-col justify-between rounded-xl border p-4 text-start transition-all",
                    active
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-primary/40",
                  )}
                  data-testid={`upgrade-plan-${p.plan}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm capitalize">{label}</span>
                      {isCurrent ? (
                        <Badge variant="outline" className="text-[10px]">
                          {t("pager.plan.current", "الخطة الحالية")}
                        </Badge>
                      ) : active ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : null}
                    </div>
                    {price != null && (
                      <div className="mt-2 flex items-baseline gap-1 tabular-nums">
                        <span className="text-2xl font-black">{price}</span>
                        <span className="text-xs text-muted-foreground">
                          {t("pager.plan.sar", "ر.س")} /{" "}
                          {cycle === "yearly"
                            ? t("pager.plan.perYear", "سنة")
                            : t("pager.plan.perMonth", "شهر")}
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row items-center justify-between gap-2">
          <Link
            href="/dashboard/plan"
            onClick={() => setOpen(false)}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            {t("pager.plan.viewDetails", "عرض تفاصيل الخطة والاستهلاك")}
          </Link>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="flex-1 sm:flex-initial"
            >
              {t("common.cancel", "إلغاء")}
            </Button>
            <Button
              type="button"
              onClick={handleUpgrade}
              disabled={checkout.isPending || selectedPlan === currentPlan}
              className="flex-1 sm:flex-initial gap-1.5"
              data-testid="upgrade-confirm-btn"
            >
              {checkout.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUpRight className="h-4 w-4" />
              )}
              <span>{t("pager.plan.upgrade", "ترقية")}</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export { Lock };
