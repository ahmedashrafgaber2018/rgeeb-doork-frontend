/**
 * Doork (دورك) — settings form model (useState + manual validation, repo rule). Pure; tested with boardHelpers.
 */
import type {
  PagerBranchSettings,
  PagerBranchSettingsInput,
  PagerChannels,
  PagerOrderNoMode,
} from "@/types/pager";

export const THEME_SWATCHES = ["#FE9920", "#10b981", "#3b82f6", "#8b5cf6"] as const;
export const DEFAULT_THEME = THEME_SWATCHES[0];

export interface SettingsTexts {
  welcome_ar: string;
  welcome_en: string;
  ready_ar: string;
  ready_en: string;
}

export interface SettingsForm {
  enabled: boolean;
  display_name_ar: string;
  display_name_en: string;
  logo_url: string;
  theme_color: string;
  eta_min: string;
  auto_no_show_min: string;
  allow_customer_create: boolean;
  order_no_mode: PagerOrderNoMode;
  channels: PagerChannels;
  texts: SettingsTexts;
}

export type SettingsErrors = Partial<
  Record<"eta_min" | "auto_no_show_min" | "theme_color" | "logo_url", string>
>;

export const EMPTY_SETTINGS_FORM: SettingsForm = {
  enabled: true,
  display_name_ar: "",
  display_name_en: "",
  logo_url: "",
  theme_color: DEFAULT_THEME,
  eta_min: "7",
  auto_no_show_min: "30",
  allow_customer_create: true,
  order_no_mode: "manual",
  channels: { push: true, whatsapp: false, sms: false },
  texts: { welcome_ar: "", welcome_en: "", ready_ar: "", ready_en: "" },
};

export function settingsToForm(s: PagerBranchSettings | null | undefined): SettingsForm {
  if (!s) return EMPTY_SETTINGS_FORM;
  return {
    enabled: !!s.enabled,
    display_name_ar: s.display_name_ar ?? "",
    display_name_en: s.display_name_en ?? "",
    logo_url: s.logo_url ?? "",
    theme_color: s.theme_color || DEFAULT_THEME,
    eta_min: String(s.eta_min ?? 7),
    auto_no_show_min: String(s.auto_no_show_min ?? 30),
    allow_customer_create: !!s.allow_customer_create,
    order_no_mode: s.order_no_mode ?? "manual",
    channels: {
      push: s.channels?.push ?? true,
      whatsapp: s.channels?.whatsapp ?? false,
      sms: s.channels?.sms ?? false,
    },
    texts: {
      welcome_ar: s.texts?.welcome_ar ?? "",
      welcome_en: s.texts?.welcome_en ?? "",
      ready_ar: s.texts?.ready_ar ?? "",
      ready_en: s.texts?.ready_en ?? "",
    },
  };
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const URL_RE = /^https?:\/\/\S+$/i;

/** Returns i18n keys under `pager.settings.*`. */
export function validateSettingsForm(f: SettingsForm): SettingsErrors {
  const e: SettingsErrors = {};
  const eta = Number(f.eta_min);
  if (!Number.isInteger(eta) || eta < 1 || eta > 120) e.eta_min = "pager.settings.etaRange";
  const ns = Number(f.auto_no_show_min);
  if (!Number.isInteger(ns) || ns < 5 || ns > 180)
    e.auto_no_show_min = "pager.settings.noShowRange";
  if (!HEX_RE.test(f.theme_color.trim())) e.theme_color = "pager.settings.colorInvalid";
  if (f.logo_url.trim() && !URL_RE.test(f.logo_url.trim()))
    e.logo_url = "pager.settings.logoInvalid";
  return e;
}

const blankToNull = (v: string): string | null => (v.trim() ? v.trim() : null);

export function formToInput(f: SettingsForm): PagerBranchSettingsInput {
  return {
    enabled: f.enabled,
    display_name_ar: blankToNull(f.display_name_ar),
    display_name_en: blankToNull(f.display_name_en),
    logo_url: blankToNull(f.logo_url),
    theme_color: f.theme_color.trim().toUpperCase(),
    eta_min: Number(f.eta_min),
    auto_no_show_min: Number(f.auto_no_show_min),
    allow_customer_create: f.allow_customer_create,
    order_no_mode: f.order_no_mode,
    channels: { ...f.channels },
    texts: {
      welcome_ar: f.texts.welcome_ar.trim() || undefined,
      welcome_en: f.texts.welcome_en.trim() || undefined,
      ready_ar: f.texts.ready_ar.trim() || undefined,
      ready_en: f.texts.ready_en.trim() || undefined,
    },
  };
}

export function isDirty(a: SettingsForm, b: SettingsForm): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}
