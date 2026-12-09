import type { Metadata } from "next";
import { getLanguageInitScript, getThemeInitScript } from "@ahmedashrafgaber2018/ui/server";
import { Cairo, Inter } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const cairo = Cairo({ subsets: ["arabic"], variable: "--font-cairo" });

export const metadata: Metadata = {
  title: {
    default: "Rgeeb Doork — Queue & Pager Management",
    template: "%s | Rgeeb Doork",
  },
  description: "Digital queues, live boards, QR tickets, and pager alerts for every branch.",
  icons: { icon: "/favicon.svg", apple: "/icons/icon-192x192.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-product="doork"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${inter.variable} ${cairo.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: getThemeInitScript({ storageKey: "doork.theme" }) }} />
        <script dangerouslySetInnerHTML={{ __html: getLanguageInitScript({ storageKey: "doork.language" }) }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
