"use client";

import * as React from "react";
import { Download, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@ahmedashrafgaber2018/ui";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "doork.pwa.dismissed";

export function PwaInstallBanner() {
  const { i18n } = useTranslation();
  const isAr = (i18n.language || "en").toLowerCase().startsWith("ar");
  const [deferred, setDeferred] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = React.useState(true);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "true") return;
    } catch {
      /* ignore */
    }
    setDismissed(false);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (dismissed || !deferred) return null;

  const handleInstall = async () => {
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") {
        setDeferred(null);
        setDismissed(true);
      }
    } catch {
      /* ignore */
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "true");
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="fixed bottom-4 end-4 z-50 flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-xl max-w-sm">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Download className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-foreground">
          {isAr ? "تثبيت تطبيق Rgeeb Doork" : "Install Rgeeb Doork"}
        </p>
        <p className="text-[11px] text-muted-foreground truncate">
          {isAr ? "وصول أسرع من سطح المكتب أو الجوال" : "Quick access from your desktop or home screen"}
        </p>
      </div>
      <Button size="sm" className="h-8 text-xs px-3" onClick={() => void handleInstall()}>
        {isAr ? "تثبيت" : "Install"}
      </Button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss"
        className="text-muted-foreground hover:text-foreground p-1 rounded-md"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
