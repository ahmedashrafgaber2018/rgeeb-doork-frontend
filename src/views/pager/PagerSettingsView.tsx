"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Loader2,
  MonitorSmartphone,
  Printer,
  RefreshCw,
  Save,
  ShieldCheck,
  Tv,
} from "lucide-react";
import { Button } from "@ahmedashrafgaber2018/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ahmedashrafgaber2018/ui";
import { Input } from "@ahmedashrafgaber2018/ui";
import { Label } from "@ahmedashrafgaber2018/ui";
import { Switch } from "@ahmedashrafgaber2018/ui";
import { Textarea } from "@ahmedashrafgaber2018/ui";
import { Badge } from "@ahmedashrafgaber2018/ui";
import { Skeleton } from "@ahmedashrafgaber2018/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ahmedashrafgaber2018/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@ahmedashrafgaber2018/ui";
import { usePagerBranches, usePagerMutations, usePagerSettings } from "@/services/pager/queries";
import { ApiError, existingTicketFrom409 } from "@/services/pagerService";
import { useIsAr } from "@ahmedashrafgaber2018/ui";
import { cn } from "@ahmedashrafgaber2018/ui";
import type { PublicTicket } from "@/types/pager";
import { BRANCH_STORAGE_KEY, pickBranch } from "@/lib/pager/boardHelpers";
import { downloadUrl } from "@/lib/pager/reportHelpers";
import { boardLink, branchLink, displayLink, ticketLink } from "@/lib/pager/links";
import {
  THEME_SWATCHES,
  formToInput,
  isDirty,
  settingsToForm,
  validateSettingsForm,
  type SettingsErrors,
  type SettingsForm,
} from "@/lib/pager/settingsForm";

// ─── live preview (public TicketView, lazily loaded; falls back to a plain card) ──

interface PreviewProps {
  branch: Partial<PublicTicket["branch"]>;
  eta_min: number;
  /** Follows the dashboard language (the preview must not read the customer's `doork:lang`). */
  lang: "ar" | "en";
}

function PreviewFallback() {
  const { t } = useTranslation();
  return (
    <div className="flex h-64 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
      {t("pager.settings.previewUnavailable")}
    </div>
  );
}

const PreviewTicket = dynamic<PreviewProps>(
  () =>
    import("@/views/public/pager")
      .then((m) => ({
        default: function PreviewTicketInner({ branch, eta_min, lang }: PreviewProps) {
          const base = m.PREVIEW_TICKET;
          const ticket: PublicTicket = {
            ...base,
            eta_min,
            branch: {
              ...base.branch,
              ...branch,
              texts: { ...base.branch.texts, ...(branch.texts ?? {}) },
            },
          };
          return (
            <m.TicketView code={ticket.code} preview previewTicket={ticket} previewLang={lang} />
          );
        },
      }))
      .catch(() => ({ default: PreviewFallback })),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> },
);

// ─── helpers ─────────────────────────────────────────────────────────────────

const readStorage = (k: string): string | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(k);
  } catch {
    return null;
  }
};

async function qrDataUrl(text: string, width: number): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(text, { width, margin: 2, errorCorrectionLevel: "M" });
}

// ─── view ─────────────────────────────────────────────────────────────────────

export default function PagerSettingsView() {
  const { t } = useTranslation();
  const isAr = useIsAr();

  const branchesQ = usePagerBranches();
  const branches = branchesQ.data ?? [];
  const [branchId, setBranchId] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (branches.length === 0) return;
    setBranchId((cur) =>
      cur != null && branches.some((b) => b.branch_id === cur)
        ? cur
        : pickBranch(readStorage(BRANCH_STORAGE_KEY), branches),
    );
  }, [branches]);
  const branch = branches.find((b) => b.branch_id === branchId);

  const settingsQ = usePagerSettings(branchId);
  const settings = settingsQ.data;
  const { saveSettings, regenerateToken, createTicket } = usePagerMutations(branchId ?? "none");

  // form
  const [form, setForm] = React.useState<SettingsForm>(() => settingsToForm(undefined));
  const [errors, setErrors] = React.useState<SettingsErrors>({});
  const baseline = React.useMemo(() => settingsToForm(settings), [settings]);
  React.useEffect(() => {
    setForm(baseline);
    setErrors({});
  }, [baseline]);
  const dirty = isDirty(form, baseline);

  const set = <K extends keyof SettingsForm>(k: K, v: SettingsForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const setText = (k: keyof SettingsForm["texts"], v: string) =>
    setForm((f) => ({ ...f, texts: { ...f.texts, [k]: v } }));

  const save = () => {
    const errs = validateSettingsForm(form);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    saveSettings.mutate(formToInput(form), {
      onSuccess: () => toast.success(t("pager.settings.saved")),
      onError: (err) =>
        toast.error(
          err instanceof ApiError && err.message ? err.message : t("pager.settings.saveFailed"),
        ),
    });
  };

  // Public links — always built from the app's own origin (round 2), never from the backend URL fields.
  const token = settings?.token ?? "";
  const qrUrl = token ? branchLink(token) : "";
  const boardUrl = token ? boardLink(token) : "";
  const displayUrl = token ? displayLink(token) : "";

  // QR
  const [qr, setQr] = React.useState<string | null>(null);
  React.useEffect(() => {
    let alive = true;
    setQr(null);
    if (!qrUrl) return;
    qrDataUrl(qrUrl, 1024)
      .then((u) => alive && setQr(u))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [qrUrl]);

  const branchName =
    (isAr
      ? form.display_name_ar || form.display_name_en
      : form.display_name_en || form.display_name_ar) ||
    branch?.name ||
    "";
  const fileBase = `doork-${branchId ?? "branch"}`;

  const markStickerDownloaded = () => {
    try {
      window.localStorage.setItem("doork:sticker_downloaded", "1");
    } catch {
      /* ignore */
    }
  };
  const downloadPng = () => {
    if (!qr) return;
    markStickerDownloaded();
    downloadUrl(`${fileBase}-qr.png`, qr);
  };
  const printSticker = () => {
    markStickerDownloaded();
    window.print();
  };
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const downloadPdf = async () => {
    if (!qr || !settings) return;
    markStickerDownloaded();
    setPdfBusy(true);
    try {
      const [{ pdf }, { StickerPdf }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/components/pager/StickerPdf"),
      ]);
      const blob = await pdf(
        <StickerPdf
          qrDataUrl={qr}
          branchName={branchName}
          scanHint={t("pager.settings.scanHint", { lng: "ar" })}
          scanHintAlt={t("pager.settings.scanHint", { lng: "en" })}
          themeColor={form.theme_color}
          url={qrUrl}
          brand={t("pager.settings.stickerBrand")}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      downloadUrl(`${fileBase}-sticker.pdf`, url);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      toast.error(t("pager.report.exportFailed"));
    } finally {
      setPdfBusy(false);
    }
  };

  const [regenOpen, setRegenOpen] = React.useState(false);
  const regenerate = () =>
    regenerateToken.mutate(undefined, {
      onSuccess: () => toast.success(t("pager.settings.regenerated")),
      onError: () => toast.error(t("pager.settings.saveFailed")),
      onSettled: () => setRegenOpen(false),
    });

  const [copied, setCopied] = React.useState<"board" | "display" | null>(null);
  const copyLink = async (which: "board" | "display") => {
    const value = which === "board" ? boardUrl : displayUrl;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
      toast.success(t("pager.settings.copied"));
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  const [testBusy, setTestBusy] = React.useState(false);
  const testTicket = async () => {
    setTestBusy(true);
    try {
      const ticket = await createTicket.mutateAsync({ order_no: "TEST" });
      window.open(ticketLink(ticket.code), "_blank", "noopener");
    } catch (err) {
      const existing = existingTicketFrom409(err);
      if (existing) window.open(ticketLink(existing.code), "_blank", "noopener");
      else toast.error(t("pager.ticket.failed"));
    } finally {
      setTestBusy(false);
    }
  };

  const err = (k: keyof SettingsErrors) =>
    errors[k] ? <p className="text-xs text-destructive">{t(errors[k] as string)}</p> : null;
  const loading = branchesQ.isLoading || (branchId != null && settingsQ.isLoading);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" data-testid="pager-settings">
      <style>{`@media print { body * { visibility: hidden !important; } #doork-sticker, #doork-sticker * { visibility: visible !important; } #doork-sticker { position: fixed; inset: 0; display: flex !important; } @page { size: A5; margin: 10mm; } }`}</style>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("pager.settings.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("pager.settings.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 && (
            <Select
              value={branchId != null ? String(branchId) : undefined}
              onValueChange={(v) => {
                setBranchId(Number(v));
                try {
                  window.localStorage.setItem(BRANCH_STORAGE_KEY, v);
                } catch {
                  /* ignore */
                }
              }}
            >
              <SelectTrigger className="w-48" aria-label={t("pager.board.branch")}>
                <SelectValue placeholder={t("pager.board.branch")} />
              </SelectTrigger>
              <SelectContent>
                {branches.map((b) => (
                  <SelectItem key={b.branch_id} value={String(b.branch_id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            type="button"
            onClick={save}
            disabled={!dirty || saveSettings.isPending || !settings}
            className="gap-2"
            data-testid="save-settings"
          >
            {saveSettings.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saveSettings.isPending ? t("pager.settings.saving") : t("pager.settings.save")}
          </Button>
        </div>
      </div>

      {dirty && <p className="text-xs text-amber-600">{t("pager.settings.unsaved")}</p>}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* ── left: form ── */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("pager.settings.general")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Label htmlFor="s-enabled">{t("pager.settings.enabled")}</Label>
                    <p className="text-xs text-muted-foreground">
                      {t("pager.settings.enabledHint")}
                    </p>
                  </div>
                  <Switch
                    id="s-enabled"
                    checked={form.enabled}
                    onCheckedChange={(v) => set("enabled", v)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>{t("pager.settings.names")}</Label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      dir="rtl"
                      placeholder={t("pager.settings.nameAr")}
                      value={form.display_name_ar}
                      onChange={(e) => set("display_name_ar", e.target.value)}
                      aria-label={t("pager.settings.nameAr")}
                    />
                    <Input
                      dir="ltr"
                      placeholder={t("pager.settings.nameEn")}
                      value={form.display_name_en}
                      onChange={(e) => set("display_name_en", e.target.value)}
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
                    onChange={(e) => set("logo_url", e.target.value)}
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
                        onClick={() => set("theme_color", c)}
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
                      onChange={(e) => set("theme_color", e.target.value)}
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
                      onChange={(e) => set("eta_min", e.target.value)}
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
                      onChange={(e) => set("auto_no_show_min", e.target.value)}
                      className="tabular-nums"
                      aria-invalid={!!errors.auto_no_show_min}
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("pager.settings.noShowHint")}
                    </p>
                    {err("auto_no_show_min")}
                  </div>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <Label htmlFor="s-allow">{t("pager.settings.allowCustomer")}</Label>
                  <Switch
                    id="s-allow"
                    checked={form.allow_customer_create}
                    onCheckedChange={(v) => set("allow_customer_create", v)}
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
                        onClick={() => set("order_no_mode", m)}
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
                    onCheckedChange={(v) => set("channels", { ...form.channels, push: v })}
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
                    onChange={(e) => setText("welcome_ar", e.target.value)}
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
                    onChange={(e) => setText("welcome_en", e.target.value)}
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
                    onChange={(e) => setText("ready_ar", e.target.value)}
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
                    onChange={(e) => setText("ready_en", e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── right: preview, QR, board URL ── */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("pager.settings.preview")}</CardTitle>
                <CardDescription>{t("pager.settings.previewHint")}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="pointer-events-none select-none rounded-2xl bg-muted/40 p-3">
                  <PreviewTicket
                    lang={isAr ? "ar" : "en"}
                    eta_min={Number(form.eta_min) || 7}
                    branch={{
                      name_ar: form.display_name_ar || branch?.name || "",
                      name_en: form.display_name_en || branch?.name || "",
                      logo_url: form.logo_url || null,
                      theme_color: /^#[0-9a-fA-F]{6}$/.test(form.theme_color)
                        ? form.theme_color
                        : "#FE9920",
                      texts: {
                        welcome_ar: form.texts.welcome_ar || undefined,
                        welcome_en: form.texts.welcome_en || undefined,
                        ready_ar: form.texts.ready_ar || undefined,
                        ready_en: form.texts.ready_en || undefined,
                      },
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("pager.settings.qr")}</CardTitle>
                <CardDescription>{t("pager.settings.qrHint")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center rounded-xl border bg-white p-2">
                  {qr ? (
                    <img
                      src={qr}
                      alt={t("pager.settings.qr")}
                      className="h-full w-full"
                      data-testid="branch-qr"
                    />
                  ) : (
                    <Skeleton className="h-full w-full" />
                  )}
                </div>
                {qrUrl && (
                  <p
                    className="truncate text-center text-xs text-muted-foreground"
                    dir="ltr"
                    data-testid="branch-link"
                  >
                    {qrUrl}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={!qr}
                    onClick={downloadPng}
                  >
                    <Download className="h-4 w-4" />
                    {t("pager.settings.downloadPng")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={!qr}
                    onClick={printSticker}
                  >
                    <Printer className="h-4 w-4" />
                    {t("pager.settings.printSticker")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={!qr || pdfBusy}
                    onClick={() => void downloadPdf()}
                  >
                    {pdfBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileDown className="h-4 w-4" />
                    )}
                    {t("pager.settings.downloadPdf")}
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full gap-1 text-destructive hover:text-destructive"
                  onClick={() => setRegenOpen(true)}
                  disabled={!settings}
                >
                  <RefreshCw className="h-4 w-4" />
                  {t("pager.settings.regenerate")}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Tv className="h-4 w-4" />
                  {t("pager.settings.boardUrl")}
                </CardTitle>
                <CardDescription>{t("pager.settings.boardUrlHint")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    readOnly
                    dir="ltr"
                    value={boardUrl}
                    className="font-mono text-xs"
                    aria-label={t("pager.settings.boardUrl")}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => void copyLink("board")}
                    aria-label={t("pager.settings.copy")}
                    disabled={!boardUrl}
                    data-testid="copy-board-url"
                  >
                    {copied === "board" ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="icon"
                    aria-label={t("pager.settings.boardUrl")}
                    disabled={!boardUrl}
                  >
                    <a href={boardUrl || "#"} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
                {/* round 2: customer-facing counter display (tablet) */}
                <div className="space-y-1.5">
                  <Label htmlFor="s-display-url" className="flex items-center gap-2">
                    <MonitorSmartphone className="h-4 w-4" />
                    {t("pager.settings.displayUrl")}
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="s-display-url"
                      readOnly
                      dir="ltr"
                      value={displayUrl}
                      className="font-mono text-xs"
                      aria-label={t("pager.settings.displayUrl")}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => void copyLink("display")}
                      aria-label={t("pager.settings.copyDisplayUrl")}
                      disabled={!displayUrl}
                      data-testid="copy-display-url"
                    >
                      {copied === "display" ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="icon"
                      aria-label={t("pager.settings.displayUrl")}
                      disabled={!displayUrl}
                    >
                      <a href={displayUrl || "#"} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("pager.settings.displayUrlHint")}
                  </p>
                </div>
                <div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1"
                    onClick={() => void testTicket()}
                    disabled={!settings || testBusy}
                  >
                    {testBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ExternalLink className="h-4 w-4" />
                    )}
                    {t("pager.settings.testTicket")}
                  </Button>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("pager.settings.testTicketHint")}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* printable A5 sticker — hidden on screen, the only visible thing on print */}
      <div
        id="doork-sticker"
        className="hidden flex-col items-center justify-center gap-6 bg-white p-8 text-center text-black"
      >
        <div className="h-3 w-full rounded-full" style={{ background: form.theme_color }} />
        <p className="text-3xl font-bold">{branchName}</p>
        {qr && (
          <img
            src={qr}
            alt=""
            className="h-[90mm] w-[90mm] rounded-xl border-4 p-2"
            style={{ borderColor: form.theme_color }}
          />
        )}
        <p className="text-4xl font-black" dir="rtl">
          {t("pager.settings.scanHint", { lng: "ar" })}
        </p>
        <p className="text-xl text-slate-600" dir="ltr">
          {t("pager.settings.scanHint", { lng: "en" })}
        </p>
        <p className="text-sm text-slate-500" dir="ltr">
          {t("pager.settings.stickerBrand")}
        </p>
      </div>

      <AlertDialog open={regenOpen} onOpenChange={setRegenOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("pager.settings.regenerate")}</AlertDialogTitle>
            <AlertDialogDescription>{t("pager.settings.regenerateConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-3">
            <AlertDialogCancel disabled={regenerateToken.isPending}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                regenerate();
              }}
              disabled={regenerateToken.isPending}
              className="gap-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {regenerateToken.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("pager.settings.regenerate")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
