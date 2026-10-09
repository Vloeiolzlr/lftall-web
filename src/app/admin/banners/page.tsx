import { BannersBoard } from "@/components/admin/BannersBoard";
import { getAdminBanners } from "@/lib/api";

export const metadata = { title: "배너 관리 · 관리자 · LFTALL" };

export default async function AdminBannersPage() {
  const banners = await getAdminBanners(null);
  return <BannersBoard initial={banners} />;
}
