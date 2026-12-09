import type { Metadata } from "next";
import { env } from "@/lib/env";

export interface RouteSeoEntry {
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
}

export const DOORK_SITE_CONFIG = {
  name: "Rgeeb Doork | دورك من رقيب",
  siteUrl: env.appUrl || "https://doork.rgeeb.com",
  defaultTitle: "Rgeeb Doork — Digital Queue & Pager Management | دورك لإدارة الطوابير والنداء",
  defaultDescription:
    "Digital queues, live TV boards, QR tickets, and instant push pager alerts for every branch. | إدارة الطوابير الرقمية وشاشات النداء وتذاكر QR والتنبيهات الفورية لكل فرع.",
  ogImage: "/icons/icon-512x512.png",
  keywords: [
    "Rgeeb Doork",
    "Queue Management",
    "QR Pager",
    "Digital Queue",
    "Restaurant Pager",
    "دورك",
    "رقيب",
    "إدارة الطوابير",
    "نظام النداء الذكي",
    "تذاكر QR",
  ],
} as const;

export const DOORK_ROUTE_SEO: Record<string, RouteSeoEntry> = {
  "/login": {
    titleEn: "Sign In",
    titleAr: "تسجيل الدخول",
    descriptionEn: "Sign in to your Rgeeb Doork branch queue & pager console.",
    descriptionAr: "سجّل الدخول إلى لوحة تحكم دورك لإدارة الطوابير والنداء.",
  },
  "/forgot-password": {
    titleEn: "Forgot Password",
    titleAr: "نسيت كلمة المرور",
    descriptionEn: "Reset your Rgeeb Doork account password.",
    descriptionAr: "إعادة تعيين كلمة المرور لحساب دورك.",
  },
  "/dashboard": {
    titleEn: "Live Queue & Pager",
    titleAr: "الطابور المباشر والنداء",
    descriptionEn: "Issue tickets, call customers, and monitor branch queue status in real time.",
    descriptionAr: "إصدار التذاكر ومناداة العملاء ومتابعة حالة الطابور لحظيًا.",
  },
  "/dashboard/counters": {
    titleEn: "Counters",
    titleAr: "الكاونترات",
    descriptionEn: "Open, pause, close counters and call the next waiting ticket.",
    descriptionAr: "فتح وإيقاف وإغلاق الكاونترات ومناداة التذكرة التالية.",
  },
  "/dashboard/setup": {
    titleEn: "Queues & Setup",
    titleAr: "الطوابير والإعداد",
    descriptionEn: "Configure branch queues, counters, and industry templates.",
    descriptionAr: "إعداد الطوابير والكاونترات وتطبيق قوالب النشاط.",
  },
  "/dashboard/settings": {
    titleEn: "Branch Settings & QR",
    titleAr: "إعدادات الفرع ورمز QR",
    descriptionEn: "Customize display names, theme color, alerts, and printable branch QR codes.",
    descriptionAr: "تخصيص اسم الفرع والألوان والتنبيهات وطباعة رمز QR.",
  },
  "/dashboard/reports": {
    titleEn: "Reports & Analytics",
    titleAr: "التقارير والتحليلات",
    descriptionEn: "Track served tickets, wait times, no-shows, and hourly throughput.",
    descriptionAr: "متابعة التذاكر المخدومة ومتوسط أوقات الانتظار والتقارير اليومية.",
  },
  "/dashboard/plan": {
    titleEn: "Plan & Usage",
    titleAr: "الباقة والاستخدام",
    descriptionEn: "Review your Doork subscription plan and monthly ticket usage.",
    descriptionAr: "استعراض باقة دورك واستهلاك التذاكر الشهري.",
  },
  "/p": {
    titleEn: "Join Queue / Find Order",
    titleAr: "انضم للطابور / تتبع طلبك",
    descriptionEn: "Join the digital queue or look up your order status on your phone.",
    descriptionAr: "انضم إلى الطابور الرقمي أو تابع حالة طلبك من جوالك.",
  },
  "/t": {
    titleEn: "Live Ticket Status",
    titleAr: "حالة التذكرة المباشرة",
    descriptionEn: "Track your live queue position and receive instant ready notifications.",
    descriptionAr: "تابع دورك المباشر في الطابور واستلم تنبيه فوري عند الجاهزية.",
  },
  "/board": {
    titleEn: "Live Queue Board",
    titleAr: "شاشة النداء المباشرة",
    descriptionEn: "Real-time TV display board showing preparing and ready order numbers.",
    descriptionAr: "شاشة عرض مباشرة لأرقام الطلبات قيد التحضير والجاهزة للاستلام.",
  },
};

export function resolveDoorkRouteSeo(pathname: string): RouteSeoEntry {
  if (DOORK_ROUTE_SEO[pathname]) return DOORK_ROUTE_SEO[pathname];
  if (pathname.startsWith("/p/")) return DOORK_ROUTE_SEO["/p"];
  if (pathname.startsWith("/t/")) return DOORK_ROUTE_SEO["/t"];
  if (pathname.startsWith("/board/")) return DOORK_ROUTE_SEO["/board"];
  return DOORK_ROUTE_SEO["/dashboard"];
}

export function buildDoorkRootMetadata(): Metadata {
  const siteUrl = DOORK_SITE_CONFIG.siteUrl;
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: DOORK_SITE_CONFIG.defaultTitle,
      template: "%s | Rgeeb Doork",
    },
    description: DOORK_SITE_CONFIG.defaultDescription,
    keywords: [...DOORK_SITE_CONFIG.keywords],
    authors: [{ name: "Rgeeb", url: siteUrl }],
    creator: "Rgeeb",
    publisher: "Rgeeb",
    applicationName: "Rgeeb Doork",
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Rgeeb Doork",
    },
    other: {
      google: "notranslate",
    },
    alternates: {
      canonical: siteUrl,
      languages: {
        "en-US": `${siteUrl}?lang=en`,
        "ar-SA": `${siteUrl}?lang=ar`,
        "x-default": siteUrl,
      },
    },
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: "/favicon.svg",
      apple: "/icons/apple-touch-icon.png",
    },
    openGraph: {
      type: "website",
      siteName: DOORK_SITE_CONFIG.name,
      title: DOORK_SITE_CONFIG.defaultTitle,
      description: DOORK_SITE_CONFIG.defaultDescription,
      url: siteUrl,
      locale: "en_US",
      alternateLocale: ["ar_SA"],
      images: [
        {
          url: DOORK_SITE_CONFIG.ogImage,
          width: 512,
          height: 512,
          alt: "Rgeeb Doork — Digital Queue & Pager Management",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: DOORK_SITE_CONFIG.defaultTitle,
      description: DOORK_SITE_CONFIG.defaultDescription,
      images: [DOORK_SITE_CONFIG.ogImage],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}
