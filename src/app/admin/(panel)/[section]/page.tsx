import { notFound } from "next/navigation";
import { AdminPlaceholder } from "@/components/admin/AdminShell";
import { ADMIN_ITEMS, findAdminItem } from "@/lib/admin";

// 아직 만들지 않은 관리 화면 자리 — 하나씩 실제 화면으로 바꿔 갑니다 (예: app/admin/verify/page.tsx 를 만들면 그쪽이 우선)
export function generateStaticParams() {
  return ADMIN_ITEMS.filter((i) => i.slug).map((i) => ({ section: i.slug }));
}

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = findAdminItem(section);
  if (!item || !item.slug) notFound();
  return <AdminPlaceholder title={item.label} desc={item.desc} />;
}
