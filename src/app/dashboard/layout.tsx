"use client";

import { AppShell, PermissionProvider, type NavGroup } from "@ahmedashrafgaber2018/ui";
import { BarChart3, Layers, ListOrdered, MonitorCheck, QrCode, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useTranslation();

  // Doork backend permissions (§3.1): pager.read, pager.operate, pager.manage
  const nav: NavGroup[] = [
    {
      id: "operations",
      label: t("nav.groupOperations"),
      items: [
        { id: "overview", label: t("nav.overview"), href: "/dashboard", icon: <ListOrdered />, permission: "pager.read" },
        { id: "counters", label: t("nav.counters"), href: "/dashboard/counters", icon: <MonitorCheck />, permission: "pager.read" },
        { id: "reports", label: t("nav.reports"), href: "/dashboard/reports", icon: <BarChart3 />, permission: "pager.read" },
      ],
    },
    {
      id: "setup",
      label: t("nav.groupSetup"),
      items: [
        { id: "queues", label: t("nav.queues"), href: "/dashboard/queues", icon: <Layers />, permission: "pager.read" },
        { id: "qr", label: t("nav.qr"), href: "/dashboard/qr", icon: <QrCode />, permission: "pager.read" },
        { id: "settings", label: t("nav.settings"), href: "/dashboard/settings", icon: <Settings />, permission: "pager.manage" },
      ],
    },
  ];

  return (
    <PermissionProvider permissions={["pager.read", "pager.operate", "pager.manage"]}>
      <AppShell
        product="doork"
        nav={nav}
        activeHref={pathname}
        LinkComponent={Link}
        collapseStorageKey="doork.sidebar.collapsed"
        onLogout={() => router.push("/login")}
      >
        {children}
      </AppShell>
    </PermissionProvider>
  );
}
