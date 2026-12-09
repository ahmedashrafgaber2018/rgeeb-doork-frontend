import type { Metadata } from "next";
import { cache } from "react";
import { fetchPublicTicket } from "@/services/publicPagerService";
import type { PublicTicket } from "@/types/pager";
import { safeThemeColor } from "@/views/public/pager/ticketHelpers";
import { TicketView } from "@/views/public/pager/TicketView";

export const dynamic = "force-dynamic";

const SERVER_FETCH_TIMEOUT_MS = 2_500;
const load = cache(async (code: string): Promise<PublicTicket | null> => {
  try {
    return await Promise.race([
      fetchPublicTicket(code),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SERVER_FETCH_TIMEOUT_MS)),
    ]);
  } catch {
    return null;
  }
});

export async function generateMetadata(props: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await props.params;
  const t = await load(code);
  const name = t?.branch.name_ar || t?.branch.name_en;
  return {
    title: name ? `#${t?.order_no ?? code} — ${name}` : `Ticket #${code}`,
    robots: { index: false, follow: false },
    other: t?.branch.theme_color ? { "theme-color": safeThemeColor(t.branch.theme_color) } : undefined,
  };
}

export default async function PublicTicketPage(props: { params: Promise<{ code: string }> }) {
  const { code } = await props.params;
  const initial = await load(code);
  return <TicketView code={code} initialTicket={initial} />;
}
