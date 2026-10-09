import { DisputesBoard } from "@/components/admin/DisputesBoard";
import { getClanWarDisputes } from "@/lib/api";

export const metadata = { title: "대전 분쟁 · 관리자 · LFTALL" };

export default async function AdminDisputesPage() {
  const items = await getClanWarDisputes(null);
  return <DisputesBoard initial={items} />;
}
