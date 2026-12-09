"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AlertTriangle, ArrowUpRight, CheckCircle2, CreditCard, Loader2 } from "lucide-react";
import { Button } from "@ahmedashrafgaber2018/ui";
import { Badge } from "@ahmedashrafgaber2018/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from "@ahmedashrafgaber2018/ui";
import { useDoorkAccount, useDoorkBillingMutations, useDoorkPlans } from "@/services/pager/queries";
import { useProductType } from "@/hooks/useProductType";
import { useIsAr } from "@ahmedashrafgaber2018/ui";
import { cn } from "@ahmedashrafgaber2018/ui";
import type { DoorkPlanKey } from "@/types/pager";

function UsageMeter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null | undefined;
}) {
  const pct = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const barTone = pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : "bg-emerald-600";

  return (
    <div className="space-y-1.5 tabular-nums">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="font-bold">
          {used} / {limit ?? "∞"}
        </span>
      </div>
      {limit != null && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full transition-all", barTone)} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

export default function PagerPlanView() {
  const { t } = useTranslation();
  const isAr = useIsAr();
  const { isFull } = useProductType();

  const accountQ = useDoorkAccount();
  const plansQ = useDoorkPlans();
  const { checkout } = useDoorkBillingMutations();

  const [cycle, setCycle] = React.useState<"monthly" | "yearly">("monthly");
  const account = accountQ.data;
  const plans = plansQ.data ?? [];

  const handleCheckout = async (plan: DoorkPlanKey) => {
    try {
      const res = await checkout.mutateAsync({ plan, cycle });
      if (res.payment_url) {
        window.location.href = res.payment_url;
        return;
      }
      toast.success(t("pager.plan.upgraded", "تم تحديث الخطة بنجاح"));
    } catch {
      toast.error(t("pager.settings.saveFailed", "تعذر بدء الدفع"));
    }
  };

  if (accountQ.isLoading || plansQ.isLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="pager-plan-loading">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="lg:col-span-2 h-40 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="pager-plan-view">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {t("navigation.pagerPlan", "الخطة والاستهلاك")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("pager.plan.usage", "متابعة استهلاك التذاكر والطوابير والشبابيك")}
        </p>
      </div>

      {account?.status === "past_due" && (
        <div
          className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200"
          data-testid="plan-past-due-banner"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <span>{t("pager.plan.pastDue", "يرجى تحديث وسيلة الدفع لتجنب إيقاف الخدمة")}</span>
        </div>
      )}

      {/* Current Plan & Usage Meters */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardDescription>{t("pager.plan.current", "الخطة الحالية")}</CardDescription>
            <CardTitle className="text-2xl font-black uppercase">
              {account?.plan ?? "FREE"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            {account?.period_end && (
              <div>
                {t("pager.plan.renews", "تتجدد في")}:{" "}
                <strong className="text-foreground tabular-nums">{account.period_end}</strong>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-bold">
              {t("pager.plan.usage", "الاستهلاك الشهري")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <UsageMeter
              label={t("pager.plan.tickets", "تذاكر هذا الشهر")}
              used={account?.usage?.tickets ?? 0}
              limit={account?.limits?.tickets_month}
            />
            <UsageMeter
              label={t("pager.plan.queues", "الخدمات (الطوابير)")}
              used={0}
              limit={account?.limits?.max_queues}
            />
            <UsageMeter
              label={t("pager.plan.counters", "الشبابيك")}
              used={0}
              limit={account?.limits?.max_counters}
            />
          </CardContent>
        </Card>
      </div>

      {/* Full camera clients vs standalone Doork plan table */}
      {isFull ? (
        <Card data-testid="plan-included-card">
          <CardContent className="flex items-center gap-3 p-6 text-sm font-medium">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span>{t("pager.plan.included", "مشمولة ضمن اشتراك رقيب الخاص بك")}</span>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle className="text-base font-bold">
              {t("pager.plan.upgrade", "ترقية الخطة")}
            </CardTitle>
            <div className="inline-flex items-center rounded-lg border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => setCycle("monthly")}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold",
                  cycle === "monthly" ? "bg-background shadow-sm" : "text-muted-foreground",
                )}
              >
                {t("pager.plan.monthly", "شهري")}
              </button>
              <button
                type="button"
                onClick={() => setCycle("yearly")}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold flex items-center gap-1.5",
                  cycle === "yearly" ? "bg-background shadow-sm" : "text-muted-foreground",
                )}
              >
                <span>{t("pager.plan.yearly", "سنوي")}</span>
                <Badge variant="secondary" className="text-[10px]">
                  {t("pager.plan.twoMonthsFree", "شهران مجاناً")}
                </Badge>
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {plans.map((p) => {
                const isCurrent = account?.plan === p.plan;
                const price =
                  cycle === "yearly"
                    ? (p.price_yearly_sar ?? (p.price_monthly_sar ?? 0) * 10)
                    : p.price_monthly_sar;
                return (
                  <div
                    key={p.plan}
                    className={cn(
                      "flex flex-col justify-between rounded-2xl border p-5 space-y-4",
                      isCurrent && "border-primary bg-primary/5",
                    )}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-base uppercase">
                          {isAr ? p.name_ar || p.plan : p.name_en || p.plan}
                        </span>
                        {isCurrent && (
                          <Badge variant="outline">{t("pager.plan.current", "الحالية")}</Badge>
                        )}
                      </div>
                      {price != null && (
                        <div className="text-2xl font-black tabular-nums">
                          {price} {t("pager.plan.sar", "ر.س")}
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      disabled={isCurrent || checkout.isPending}
                      onClick={() => void handleCheckout(p.plan)}
                      className="w-full gap-1.5"
                    >
                      {checkout.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4" />
                      )}
                      <span>
                        {isCurrent
                          ? t("pager.plan.current", "الخطة الحالية")
                          : t("pager.plan.upgrade", "ترقية")}
                      </span>
                      {!isCurrent && <ArrowUpRight className="h-4 w-4" />}
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
