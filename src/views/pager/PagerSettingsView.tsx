"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  useIsAr,
} from "@ahmedashrafgaber2018/ui";
import { usePagerBranches, usePagerMutations, usePagerSettings } from "@/services/pager/queries";
import { ApiError, existingTicketFrom409 } from "@/services/pagerService";
import type { PublicTicket } from "@/types/pager";
import { BRANCH_STORAGE_KEY, pickBranch } from "@/lib/pager/boardHelpers";
import { downloadUrl } from "@/lib/pager/reportHelpers";
import { boardLink, branchLink, displayLink, ticketLink } from "@/lib/pager/links";
import {
  formToInput,
  isDirty,
  settingsToForm,
  validateSettingsForm,
  type SettingsErrors,
  type SettingsForm,
} from "@/lib/pager/settingsForm";
import { SettingsFormCards } from "./settings/SettingsFormCards";
import { SettingsQrCard } from "./settings/SettingsQrCard";
import { SettingsDisplayLinksCard } from "./settings/SettingsDisplayLinksCard";

// ─── live preview ────────────────────────────────────────────────────────────

interface PreviewProps {
  branch: Partial<PublicTicket["branch"]>;
  eta_min: number;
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

  const token = settings?.token ?? "";
  const qrUrl = token ? branchLink(token) : "";
  const boardUrl = token ? boardLink(token) : "";
  const displayUrl = token ? displayLink(token) : "";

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
          <SettingsFormCards
            form={form}
            errors={errors}
            onSetField={set}
            onSetText={setText}
          />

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

            <SettingsQrCard
              qr={qr}
              qrUrl={qrUrl}
              pdfBusy={pdfBusy}
              hasSettings={Boolean(settings)}
              onDownloadPng={downloadPng}
              onPrintSticker={printSticker}
              onDownloadPdf={() => void downloadPdf()}
              onRegenerateOpen={() => setRegenOpen(true)}
            />

            <SettingsDisplayLinksCard
              boardUrl={boardUrl}
              displayUrl={displayUrl}
              copied={copied}
              hasSettings={Boolean(settings)}
              testBusy={testBusy}
              onCopyLink={(which) => void copyLink(which)}
              onTestTicket={() => void testTicket()}
            />
          </div>
        </div>
      )}

      {/* printable A5 sticker */}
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
