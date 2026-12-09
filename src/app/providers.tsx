"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createI18n, DEFAULT_QUERY_OPTIONS, RgeebProvider } from "@ahmedashrafgaber2018/ui";
import * as React from "react";
import { AuthProvider } from "@/contexts/AuthContext";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import { DynamicPageSeo } from "@/components/DynamicPageSeo";
import ar from "@/i18n/locales/ar.json";
import en from "@/i18n/locales/en.json";

const i18n = createI18n({
  resources: { en, ar },
  storageKey: "doork.language",
});

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: DEFAULT_QUERY_OPTIONS,
    },
  });
}

let browserQueryClient: QueryClient | undefined;

function getQueryClient() {
  if (typeof window === "undefined") return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  React.useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <RgeebProvider i18n={i18n} product="doork" themeStorageKey="doork.theme">
        <AuthProvider>
          <DynamicPageSeo />
          {children}
          <PwaInstallBanner />
        </AuthProvider>
      </RgeebProvider>
    </QueryClientProvider>
  );
}
