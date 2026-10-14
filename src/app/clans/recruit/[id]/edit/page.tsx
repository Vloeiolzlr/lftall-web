import { notFound, redirect } from "next/navigation";
import { RecruitForm } from "@/components/clans/RecruitForm";
import { ApiError, getRecruit, getRecruitClan } from "@/lib/api";
import { RecruitClose, RecruitFormValues } from "@/lib/clan-recruit";

export const metadata = { title: "클랜원 모집 글 수정 · LFTALL" };

/** 남은 일수에 가장 가까운 마감 선택지 (상시면 ALWAYS) */
function closeOf(closesAt: string | null): RecruitClose {
  if (!closesAt) return "ALWAYS";
  const [y, m, d] = closesAt.split("-").map(Number);
  const t = new Date();
  const left = Math.round((+new Date(y, m - 1, d) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  return left <= 7 ? "7" : left <= 14 ? "14" : "30";
}

// 클랜장 · 운영진만 — 다른 사람이 주소로 들어오면 404 (서버도 403)
export default async function RecruitEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [recruit, clan] = await Promise.all([
    getRecruit(null, id, true),
    // 로그인이 풀렸으면 /login, 관리하는 클랜이 없으면(404) 남의 글이라 404
    getRecruitClan(null).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect(`/login?next=${encodeURIComponent(`/clans/recruit/${id}/edit`)}`);
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
  ]);
  if (!recruit || !recruit.owner) notFound();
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
  return <RecruitForm clan={clan} initial={initial} recruitId={id} />;
}
