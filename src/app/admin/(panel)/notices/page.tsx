import { NoticesBoard } from "@/components/admin/NoticesBoard";
import { getAdminNotices } from "@/lib/api";

export const metadata = { title: "서비스 공지 · 관리자 · LFTALL" };

export default async function AdminNoticesPage() {
  const notices = await getAdminNotices(null);
  return <NoticesBoard initial={notices} />;
}
