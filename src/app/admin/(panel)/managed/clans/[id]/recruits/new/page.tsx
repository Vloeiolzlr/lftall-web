import { notFound } from "next/navigation";
import { RecruitForm } from "@/components/clans/RecruitForm";
import { getManagedClans } from "@/lib/api";
import { EMPTY_RECRUIT_EXTRA, managedClanBrief } from "@/lib/admin-managed";

export const metadata = { title: "모집 글 대신 올리기 · 관리자 · LFTALL" };

// 대신 올리기 · 클랜 (lftall-api #112) — 대신 만든 클랜에 모집 글을 올려요. 허락 메모 필수, 상시 모집 가능
export default async function AdminManagedRecruitNewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = (await getManagedClans(null)).find((m) => m.clan.clanId === id);
  if (!found) notFound();
  return <RecruitForm clan={managedClanBrief(found.clan)} managed={{ extra: EMPTY_RECRUIT_EXTRA }} />;
}
