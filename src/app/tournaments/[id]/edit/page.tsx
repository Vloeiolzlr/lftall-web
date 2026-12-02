import { notFound, redirect } from "next/navigation";
import { ApiError, auth, tournaments, USE_MOCK } from "@/lib/api";
import { TournamentFormView } from "@/components/tournaments/TournamentFormView";

export const metadata = { title: "대회 글 수정 · LFTALL", robots: { index: false } };

// 등록자만 — 남의 글이면 404 (서버도 404)
export default async function TournamentEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!USE_MOCK) {
    await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect(`/login?next=${encodeURIComponent(`/tournaments/${id}/edit`)}`);
      throw e;
    });
  }
  const t = await tournaments.get(id).catch((e: unknown) => {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  });
  if (!t || !t.mine) notFound();
  return <TournamentFormView initial={t} />;
}
