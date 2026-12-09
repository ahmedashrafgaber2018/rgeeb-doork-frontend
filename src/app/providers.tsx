"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createI18n, RgeebProvider } from "@ahmedashrafgaber2018/ui";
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

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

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
