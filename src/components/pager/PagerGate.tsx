"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AccessDenied } from "@ahmedashrafgaber2018/ui";
import { PageLoadingSkeleton } from "@/components/dashboard/loading-skeleton";
import { usePagerEntitlement } from "@/hooks/pager/usePagerEntitlement";

export const PAGER_MARKETPLACE_HREF = "/dashboard/marketplace?highlight=qr_pager";

/**
 * Wraps the three Doork dashboard pages.
 * loading → skeleton · not owned → marketplace (highlighted card) · owned without `pager.read` → AccessDenied ·
 * `requireManage` additionally needs `pager.manage` (settings page).
 */
export function PagerGate({
  children,
  requireManage = false,
}: {
  children: React.ReactNode;
  requireManage?: boolean;
}) {
  const router = useRouter();
  const { owned, isLoading, read, manage } = usePagerEntitlement();

  React.useEffect(() => {
    if (!isLoading && !owned) router.replace(PAGER_MARKETPLACE_HREF);
  }, [isLoading, owned, router]);

  if (isLoading) return <PageLoadingSkeleton />;
  if (!owned) return null;
  if (!read || (requireManage && !manage)) return <AccessDenied />;
  return <>{children}</>;
}

export default PagerGate;
