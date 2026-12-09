"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { resolveDoorkRouteSeo } from "@/lib/seo";

/** Keeps `<title>` and `<meta name="description">` synced with the active route and AR/EN language. */
export function DynamicPageSeo() {
  const pathname = usePathname() || "/";
  const { i18n } = useTranslation();
  const isAr = (i18n.resolvedLanguage ?? i18n.language ?? "en").toLowerCase().startsWith("ar");

  React.useEffect(() => {
    const seo = resolveDoorkRouteSeo(pathname);
    const title = isAr ? `${seo.titleAr} | دورك` : `${seo.titleEn} | Rgeeb Doork`;
    const desc = isAr ? seo.descriptionAr : seo.descriptionEn;
    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", desc);
  }, [pathname, isAr]);

  return null;
}
