"use client";

import { AppShell, PermissionProvider, type NavGroup } from "@ahmedashrafgaber2018/ui";
import { BarChart3, CreditCard, ListOrdered, MonitorCheck, Settings, Wand2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { DoorkUpgradeDialog } from "@/components/pager/DoorkUpgradeDialog";
import { useAuth } from "@/contexts/AuthContext";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useTranslation();
  const { user, logout } = useAuth();

  // Doork backend permissions (§3.1): pager.read, pager.operate, pager.manage
  const nav: NavGroup[] = [
    {
      id: "operations",
      label: t("nav.groupOperations"),
      items: [
        { id: "overview", label: t("nav.overview"), href: "/dashboard", icon: <ListOrdered />, permission: "pager.read" },
        { id: "counter", label: t("nav.counters"), href: "/dashboard/counter", icon: <MonitorCheck />, permission: "pager.read" },
        { id: "report", label: t("nav.reports"), href: "/dashboard/report", icon: <BarChart3 />, permission: "pager.read" },
      ],
    },
    {
      id: "setup",
      label: t("nav.groupSetup"),
      items: [
        { id: "setup", label: t("nav.qr"), href: "/dashboard/setup", icon: <Wand2 />, permission: "pager.manage" },
        { id: "settings", label: t("nav.settings"), href: "/dashboard/settings", icon: <Settings />, permission: "pager.manage" },
        { id: "plan", label: t("pager.plan.title", "Plan"), href: "/dashboard/plan", icon: <CreditCard />, permission: "pager.read" },
      ],
    },
  ];

  return (
    <PermissionProvider
      permissions={user?.permissions ?? ["pager.read", "pager.operate", "pager.manage"]}
      isSuperAdmin={user?.isSuperAdmin}
    >
      <AppShell
        product="doork"
        nav={nav}
        activeHref={pathname}
        user={user ? { name: user.name, email: user.email } : undefined}
        LinkComponent={Link}
        collapseStorageKey="doork.sidebar.collapsed"
        onLogout={() => {
          logout();
          router.push("/login");
        }}
      >
        {children}
        <DoorkUpgradeDialog />
      </AppShell>
    </PermissionProvider>
  );
}
