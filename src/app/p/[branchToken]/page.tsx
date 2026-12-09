import type { Metadata } from "next";
import { EntryView } from "@/views/public/pager/EntryView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تابع طلبك | Track Your Order",
  description: "متابعة حالة وتجهيز طلبك مباشرة على هاتفك المحمول",
  robots: { index: false, follow: false },
};

// Public (no login): the branch token in the URL is the secret. `?o=27` -> auto-find.
export default async function PublicBranchPage(props: {
  params: Promise<{ branchToken: string }>;
  searchParams: Promise<{ o?: string | string[]; remote?: string | string[] }>;
}) {
  const [{ branchToken }, sp] = await Promise.all([props.params, props.searchParams]);
  const o = Array.isArray(sp.o) ? sp.o[0] : sp.o;
  const r = Array.isArray(sp.remote) ? sp.remote[0] : sp.remote;
  return <EntryView token={branchToken} initialOrder={o ?? null} remote={r === "1"} />;
}
