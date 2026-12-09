import type { Metadata } from "next";
import { BoardView } from "@/views/public/pager/BoardView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "شاشة عرض الطلبات | Doork Board",
  description: "شاشة عرض حالة وأرقام الطلبات الحية في الفرع",
  robots: { index: false, follow: false },
};

// Public TV display board: polls `/api/p/{token}/board?version=` every 3-5s.
export default async function PublicBoardPage(props: { params: Promise<{ branchToken: string }> }) {
  const { branchToken } = await props.params;
  return <BoardView token={branchToken} />;
}
