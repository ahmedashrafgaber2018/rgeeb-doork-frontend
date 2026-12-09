import type { Metadata, Viewport } from "next";
import { getLanguageInitScript, getThemeInitScript } from "@ahmedashrafgaber2018/ui/server";
import { Cairo, Inter } from "next/font/google";
import { Providers } from "./providers";
import { buildDoorkRootMetadata } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});
const cairo = Cairo({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-cairo",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#263450" },
    { media: "(prefers-color-scheme: dark)", color: "#1c2d45" },
  ],
};

export const metadata: Metadata = buildDoorkRootMetadata();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-product="doork"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${inter.variable} ${cairo.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: getThemeInitScript({ storageKey: "doork.theme", defaultTheme: "light" }) }} />
        <script dangerouslySetInnerHTML={{ __html: getLanguageInitScript({ storageKey: "doork.language", fallback: "en" }) }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
