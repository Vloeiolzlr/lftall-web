import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ApiError, tournaments } from "@/lib/api";
import { joinDot, pageMeta, snippet } from "@/lib/seo";
import { gameNameOf, imagesOf, TournamentDetail } from "@/lib/tournaments";
import { TournamentDetailView } from "@/components/tournaments/TournamentDetailView";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { labelOf } from "@/i18n/labels";

/** 서버 모드는 로그인 쿠키를 같이 보내서, 승인 전 · 반려 · 숨김 글도 등록자 · 관리자에게는 보여요 (그 외 404) */
async function load(id: string): Promise<TournamentDetail | null> {
  try {
    return await tournaments.get(id);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

/** 검색 · 공유 미리보기 — 제목 · 게임 · 주최 · 상금 · 본문 앞부분. 승인 전 글은 검색에서 빼요 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = await load(id).catch(() => null);
  // 문구는 messages/*.json 의 "tournament" (L-2b 영어 버전, #137)
  const tr = await getTranslations("tournament");
  const locale = (await getLocale()) as Locale;
  if (!t) return { title: tr("metaFallback") };
  const game = labelOf(gameNameOf(t), locale);
  return pageMeta({
    title: tr("metaTitle", { title: t.title, game }),
    description: joinDot(game, t.hostName, snippet(t.prize, 60), snippet(t.conditions, 60), snippet(t.body, 100)),
    path: `/tournaments/${t.id}`,
    image: imagesOf(t)[0],
    noindex: (!!t.status && t.status !== "APPROVED") || !!t.hidden,
    locale,
  });
}

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await load(id);
  if (!t) notFound();
  return <TournamentDetailView initial={t} />;
}
