import { notFound } from "next/navigation";
import { RecruitForm } from "@/components/clans/RecruitForm";
import { ApiError, getManagedClans, getManagedRecruit } from "@/lib/api";
import { managedClanBrief } from "@/lib/admin-managed";
import { RecruitClose, RecruitFormValues } from "@/lib/clan-recruit";

export const metadata = { title: "대신 올린 모집 글 수정 · 관리자 · LFTALL" };

/** 남은 일수에 가장 가까운 마감 선택지 (상시면 ALWAYS) — 클랜 모집 글 수정 화면과 같은 규칙 */
function closeOf(closesAt: string | null): RecruitClose {
  if (!closesAt) return "ALWAYS";
  const [y, m, d] = closesAt.split("-").map(Number);
  const t = new Date();
  const left = Math.round((+new Date(y, m - 1, d) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  return left <= 7 ? "7" : left <= 14 ? "14" : "30";
}

// 대신 올리기 · 클랜 (lftall-api #112) — GET /api/admin/managed-recruits/{id} (일반 클랜 글 · 넘겨준 글은 404)
export default async function AdminManagedRecruitEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ recruit, permissionNote }, clans] = await Promise.all([
    getManagedRecruit(null, id).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    getManagedClans(null),
  ]);
  const found = clans.find((m) => m.clan.clanId === recruit.clanId);
  if (!found) notFound();
  const initial: RecruitFormValues = {
    title: recruit.title,
    extraGames: recruit.extraGames,
    activities: recruit.activities,
    conditions: recruit.conditions,
    body: recruit.body,
    close: closeOf(recruit.closesAt),
    imageUrl: recruit.imageUrl,
    imageWidth: recruit.imageWidth,
    imageHeight: recruit.imageHeight,
  };
  return (
    <RecruitForm
      clan={managedClanBrief(found.clan)}
      initial={initial}
      recruitId={id}
      managed={{ extra: { sourceUrl: recruit.sourceUrl ?? "", permissionNote } }}
    />
  );
}
