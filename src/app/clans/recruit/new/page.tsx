import { redirect } from "next/navigation";
import { RecruitForm } from "@/components/clans/RecruitForm";
import { ApiError, getRecruitClan } from "@/lib/api";

export const metadata = { title: "클랜원 모집 글 쓰기 · LFTALL" };

// 클랜장 · 운영진만 — 로그인이 풀렸으면 /login, 관리하는 인증 클랜이 없으면(서버 404) /me/clan 안내로
export default async function RecruitNewPage() {
  const clan = await getRecruitClan(null).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect("/login?next=/clans/recruit/new");
    if (e instanceof ApiError && e.status === 404) redirect("/me/clan");
    throw e;
  });
  return <RecruitForm clan={clan} />;
}
