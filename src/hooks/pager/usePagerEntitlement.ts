"use client";

import { useCan } from "@ahmedashrafgaber2018/ui";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Doork console permissions (§3.1): `pager.read`, `pager.operate`, `pager.manage`.
 * The backend enforces them too; UI uses them to hide unavailable controls.
 */
export function usePagerEntitlement() {
  const { user, isLoading } = useAuth();
  const read = useCan("pager.read");
  const operate = useCan("pager.operate");
  const manage = useCan("pager.manage");
  const owned = Boolean(user) && (read || operate || manage);

  return {
    loading: isLoading,
    isLoading,
    owned,
    hasAccess: owned,
    read,
    operate,
    manage,
    canRead: read,
    canOperate: operate,
    canManage: manage,
  };
}
