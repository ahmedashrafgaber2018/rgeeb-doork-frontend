"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, ChevronUp, Lock } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ahmedashrafgaber2018/ui";
import { getTemplateIcon } from "@/lib/pager/templateIcons";
import type { DoorkAccount, DoorkTemplate } from "@/types/pager";

export const DEFAULT_TEMPLATES: DoorkTemplate[] = [
  { key: "restaurant", name_ar: "مطعم ومقهى", name_en: "Restaurant & Cafe", queues_count: 2 },
  { key: "clinic", name_ar: "عيادة طبية", name_en: "Medical Clinic", queues_count: 3 },
  {
    key: "hospital",
    name_ar: "مستشفى ومراكز صحية",
    name_en: "Hospital & Health Center",
    queues_count: 4,
    requires_feature: "transfer",
  },
  {
    key: "telecom",
    name_ar: "خدمة عملاء واتصالات",
    name_en: "Customer Service & Telecom",
    queues_count: 3,
  },
  { key: "bank", name_ar: "بنك وخدمات مالية", name_en: "Bank & Finance", queues_count: 3 },
  {
    key: "government",
    name_ar: "جهة حكومية",
    name_en: "Government Office",
    queues_count: 4,
    requires_feature: "remote_join",
  },
  { key: "salon", name_ar: "صالون وسبا", name_en: "Salon & Spa", queues_count: 2 },
  { key: "auto", name_ar: "صيانة وغسيل سيارات", name_en: "Auto Service & Wash", queues_count: 2 },
  {
    key: "university",
    name_ar: "جامعة وشؤون طلاب",
    name_en: "University & Student Affairs",
    queues_count: 3,
  },
  { key: "event", name_ar: "معرض وفعالية", name_en: "Event & Exhibition", queues_count: 2 },
  { key: "generic", name_ar: "نشاط آخر", name_en: "Other Business", queues_count: 1 },
];

export interface SetupTemplatesCardProps {
  isAr: boolean;
  templates: DoorkTemplate[];
  account?: DoorkAccount;
  open: boolean;
  onToggleOpen: () => void;
  pendingTemplate: DoorkTemplate | null;
  onSelectTemplate: (tpl: DoorkTemplate | null) => void;
  onConfirmApply: () => void;
}

export function SetupTemplatesCard({
  isAr,
  templates,
  account,
  open,
  onToggleOpen,
  pendingTemplate,
  onSelectTemplate,
  onConfirmApply,
}: SetupTemplatesCardProps) {
  const { t } = useTranslation();

  return (
    <>
      <Card data-testid="setup-templates-card">
        <CardHeader
          className="cursor-pointer flex flex-row items-center justify-between"
          onClick={onToggleOpen}
        >
          <div>
            <CardTitle className="text-base font-bold">
              {t("pager.setup.businessType", "نوع النشاط")}
            </CardTitle>
            <CardDescription className="text-xs">
              {t("pager.setup.applyTemplate", "اختر قالباً جاهزاً لإنشاء الخدمات تلقائياً")}
            </CardDescription>
          </div>
          {open ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </CardHeader>
        {open && (
          <CardContent>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
              data-testid="template-grid"
            >
              {templates.map((tpl) => {
                const Icon = getTemplateIcon(tpl.key);
                const reqFeature = tpl.requires_feature;
                const featureLocked =
                  reqFeature &&
                  account?.limits &&
                  account.limits[reqFeature as keyof typeof account.limits] === false;

                return (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="flex items-start gap-3 rounded-xl border p-3.5 text-start transition-colors hover:border-primary/60 hover:bg-muted/30"
                    data-testid={`template-${tpl.key}`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-sm truncate">
                          {isAr
                            ? tpl.name_ar || t(`pager.templates.${tpl.key}.name`, tpl.key)
                            : tpl.name_en || t(`pager.templates.${tpl.key}.name`, tpl.key)}
                        </span>
                        {featureLocked && (
                          <Badge variant="outline" className="gap-1 text-[10px] text-amber-600">
                            <Lock className="h-3 w-3" />
                            <span>{t("pager.plan.featureLocked", "متاح في خطة أعلى")}</span>
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {isAr
                          ? tpl.description_ar || t(`pager.templates.${tpl.key}.desc`, "")
                          : tpl.description_en || t(`pager.templates.${tpl.key}.desc`, "")}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        )}
      </Card>

      <AlertDialog
        open={!!pendingTemplate}
        onOpenChange={(o) => {
          if (!o) onSelectTemplate(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("pager.setup.applyTemplate", "تطبيق القالب")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("pager.setup.applyConfirm", {
                count: pendingTemplate?.queues_count ?? 3,
                defaultValue: `سيُنشأ ${pendingTemplate?.queues_count ?? 3} خدمة جاهزة — تقدر تعدلها`,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel", "إلغاء")}</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmApply}>
              <Check className="h-4 w-4 me-1" />
              {t("common.confirm", "تأكيد")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
