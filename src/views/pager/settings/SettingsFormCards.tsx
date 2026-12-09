"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
  Textarea,
  cn,
} from "@ahmedashrafgaber2018/ui";
import { THEME_SWATCHES, type SettingsErrors, type SettingsForm } from "@/lib/pager/settingsForm";

export interface SettingsFormCardsProps {
  form: SettingsForm;
  errors: SettingsErrors;
  onSetField: <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) => void;
  onSetText: (key: keyof SettingsForm["texts"], value: string) => void;
}

export function SettingsFormCards({
  form,
  errors,
  onSetField,
  onSetText,
}: SettingsFormCardsProps) {
  const { t } = useTranslation();
  const err = (k: keyof SettingsErrors) =>
    errors[k] ? <p className="text-xs text-destructive">{t(errors[k] as string)}</p> : null;

  return (
    <div className="space-y-6 lg:col-span-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("pager.settings.general")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="s-enabled">{t("pager.settings.enabled")}</Label>
              <p className="text-xs text-muted-foreground">{t("pager.settings.enabledHint")}</p>
            </div>
            <Switch
              id="s-enabled"
              checked={form.enabled}
              onCheckedChange={(v) => onSetField("enabled", v)}
            />
          </div>

          <div className="space-y-2">
            <Label>{t("pager.settings.names")}</Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                dir="rtl"
                placeholder={t("pager.settings.nameAr")}
                value={form.display_name_ar}
                onChange={(e) => onSetField("display_name_ar", e.target.value)}
                aria-label={t("pager.settings.nameAr")}
              />
              <Input
                dir="ltr"
                placeholder={t("pager.settings.nameEn")}
                value={form.display_name_en}
                onChange={(e) => onSetField("display_name_en", e.target.value)}
                aria-label={t("pager.settings.nameEn")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="s-logo">{t("pager.settings.logo")}</Label>
            <Input
              id="s-logo"
              dir="ltr"
              type="url"
              placeholder="https://…/logo.png"
              value={form.logo_url}
              onChange={(e) => onSetField("logo_url", e.target.value)}
              aria-invalid={!!errors.logo_url}
            />
            <p className="text-xs text-muted-foreground">{t("pager.settings.logoHint")}</p>
            {err("logo_url")}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="s-color">{t("pager.settings.color")}</Label>
            <div className="flex flex-wrap items-center gap-2">
              {THEME_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={form.theme_color.toUpperCase() === c.toUpperCase()}
                  onClick={() => onSetField("theme_color", c)}
                  className={cn(
                    "h-8 w-8 rounded-full border-2 transition",
                    form.theme_color.toUpperCase() === c.toUpperCase()
                      ? "border-foreground scale-110"
                      : "border-transparent",
                  )}
                  style={{ background: c }}
                />
              ))}
              <Input
                id="s-color"
                dir="ltr"
                value={form.theme_color}
                onChange={(e) => onSetField("theme_color", e.target.value)}
                className="w-32 font-mono uppercase"
                maxLength={7}
                aria-invalid={!!errors.theme_color}
              />
              <span
                className="h-8 w-8 rounded-md border"
                style={{
                  background: /^#[0-9a-fA-F]{6}$/.test(form.theme_color)
                    ? form.theme_color
                    : "transparent",
                }}
              />
            </div>
            {err("theme_color")}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="s-eta">{t("pager.settings.eta")}</Label>
              <Input
                id="s-eta"
                dir="ltr"
                type="number"
                min={1}
                max={120}
                value={form.eta_min}
                onChange={(e) => onSetField("eta_min", e.target.value)}
                className="tabular-nums"
                aria-invalid={!!errors.eta_min}
              />
              {err("eta_min")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-noshow">{t("pager.settings.noShow")}</Label>
              <Input
                id="s-noshow"
                dir="ltr"
                type="number"
                min={5}
                max={180}
                value={form.auto_no_show_min}
                onChange={(e) => onSetField("auto_no_show_min", e.target.value)}
                className="tabular-nums"
                aria-invalid={!!errors.auto_no_show_min}
              />
              <p className="text-xs text-muted-foreground">{t("pager.settings.noShowHint")}</p>
              {err("auto_no_show_min")}
            </div>
          </div>

          <div className="flex items-start justify-between gap-4">
            <Label htmlFor="s-allow">{t("pager.settings.allowCustomer")}</Label>
            <Switch
              id="s-allow"
              checked={form.allow_customer_create}
              onCheckedChange={(v) => onSetField("allow_customer_create", v)}
            />
          </div>

          <div className="space-y-2">
            <Label>{t("pager.settings.orderMode")}</Label>
            <div
              className="grid gap-2 sm:grid-cols-2"
              role="radiogroup"
              aria-label={t("pager.settings.orderMode")}
            >
              {(["manual", "auto"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={form.order_no_mode === m}
                  onClick={() => onSetField("order_no_mode", m)}
                  className={cn(
                    "rounded-lg border p-3 text-start text-sm transition",
                    form.order_no_mode === m
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "hover:bg-muted/50",
                  )}
                >
                  {t(`pager.settings.${m}`)}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("pager.settings.channels")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="s-push">{t("pager.settings.push")}</Label>
            <Switch
              id="s-push"
              checked={form.channels.push}
              onCheckedChange={(v) => onSetField("channels", { ...form.channels, push: v })}
            />
          </div>
          {(["whatsapp", "sms"] as const).map((c) => (
            <div key={c} className="flex items-center justify-between opacity-70">
              <div className="flex items-center gap-2">
                <Label>{t(`pager.settings.${c}`)}</Label>
                <Badge variant="outline" className="text-[10px]">
                  {t("pager.settings.soon")}
                </Badge>
              </div>
              <Switch checked={false} disabled aria-label={t(`pager.settings.${c}`)} />
            </div>
          ))}
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {t("pager.privacy")}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("pager.settings.texts")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="t-wa">{t("pager.settings.welcomeAr")}</Label>
            <Textarea
              id="t-wa"
              dir="rtl"
              rows={2}
              maxLength={160}
              value={form.texts.welcome_ar}
              onChange={(e) => onSetText("welcome_ar", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-we">{t("pager.settings.welcomeEn")}</Label>
            <Textarea
              id="t-we"
              dir="ltr"
              rows={2}
              maxLength={160}
              value={form.texts.welcome_en}
              onChange={(e) => onSetText("welcome_en", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-ra">{t("pager.settings.readyAr")}</Label>
            <Textarea
              id="t-ra"
              dir="rtl"
              rows={2}
              maxLength={160}
              value={form.texts.ready_ar}
              onChange={(e) => onSetText("ready_ar", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-re">{t("pager.settings.readyEn")}</Label>
            <Textarea
              id="t-re"
              dir="ltr"
              rows={2}
              maxLength={160}
              value={form.texts.ready_en}
              onChange={(e) => onSetText("ready_en", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
