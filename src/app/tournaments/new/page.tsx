import { redirect } from "next/navigation";
import { ApiError, auth, USE_MOCK } from "@/lib/api";
import { TournamentFormView } from "@/components/tournaments/TournamentFormView";

export const metadata = { title: "대회 올리기 · LFTALL", robots: { index: false } };

// 로그인한 회원 누구나 (선수 · 구단 · 주최자 · 관리자). 로그인이 안 됐으면 /login 으로 갔다가 돌아와요
export default async function TournamentNewPage() {
  if (!USE_MOCK) {
    await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect("/login?next=/tournaments/new");
      throw e;
    });
  }
  return <TournamentFormView />;
}
