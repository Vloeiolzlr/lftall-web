import { ClansReviewBoard } from "@/components/admin/ClansReviewBoard";
import { getAdminClanApplications } from "@/lib/api";

export const metadata = { title: "클랜 심사 · 관리자 · LFTALL" };

export default async function AdminClansPage() {
  const items = await getAdminClanApplications(null);
  return <ClansReviewBoard initial={items} />;
}
