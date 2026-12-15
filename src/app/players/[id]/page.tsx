import { notFound, redirect } from "next/navigation";
import { PlayerProfileView, PlayerMatch, PlayerViewer } from "@/components/players/PlayerProfileView";
import { ApiError, USE_MOCK, players as playersApi } from "@/lib/api";
import { mockPlayer, mockPlayerMatches } from "@/lib/mock-player";
import { mockPlayers } from "@/lib/mock-players";
import { mockManagedPlayers } from "@/lib/admin-managed";
import { pickSimilarPlayers } from "@/lib/players";
import { PlayerProfile, PlayerSummary } from "@/lib/types";
import { joinDot, pageMeta, snippet, withTail } from "@/lib/seo";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { labelOf } from "@/i18n/labels";

/** 검색 · 공유 미리보기 — 닉네임 · 게임 · 포지션 · 티어 · 지역 · 소개. 실명 · 디스코드는 넣지 않아요 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  // 문구는 messages/*.json 의 "player" (L-2a 영어 버전, #135). 값(게임 · 포지션 · 티어 · 지역)은 labelOf 로 바꿔요
  const t = await getTranslations("player");
  const locale = (await getLocale()) as Locale;
  const L = (v?: string | null) => labelOf(v, locale);
  if (id === "me") return { title: t("metaMine"), robots: { index: false } };
  // 화면 본문과 같은 요청이라 Next 가 한 번만 부릅니다 (조회수도 한 번)
  const p = USE_MOCK ? mockFor(id) : await playersApi.get(id, { translate: true }).catch(() => null);
  if (!p) return { title: t("metaFallback") };
  const isPlayer = (p.roles ?? ["PLAYER"]).includes("PLAYER");
  const role = isPlayer ? joinDot(L(p.position), p.currentTier && L(`${p.currentTier}${p.tierDivision ? ` ${p.tierDivision}` : ""}`)) : L(p.staffPosition);
  // 덜 채운 프로필(선수 찾기에 안 나오는 상태)은 검색에서 뺍니다 — 서버의 목록 노출 규칙과 같은 필수 항목
  const incomplete = !p.gameTitle || !p.region || (isPlayer ? !p.position || !p.currentTier : !p.staffPosition);
  return pageMeta({
    title: t("metaTitle", { nickname: p.nickname, what: joinDot(L(p.gameTitle), L(isPlayer ? p.position : p.staffPosition)) }),
    description: withTail(joinDot(L(p.gameTitle), role, L(p.region), snippet(p.bio, 100)), t("metaDescTail", { nickname: p.nickname })),
    path: `/players/${p.playerId}`,
    image: p.avatarUrl,
    noindex: incomplete,
    locale,
  });
}

/** 목업 — 대신 등록한 선수(/players/pl-601)면 그 프로필, 아니면 늘 같은 목업 선수 */
function mockFor(id: string): PlayerProfile {
  return mockManagedPlayers.find((m) => m.player.playerId === id)?.player ?? mockPlayer;
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let player: PlayerProfile;
  let matches: PlayerMatch[] = [];
  let all: PlayerSummary[] = mockPlayers;
  // 목업은 화면 위 데모 스위치로 보는 사람을 바꿔 봅니다 (viewer 없음)
  let viewer: PlayerViewer | undefined;

  if (USE_MOCK) {
    player = mockFor(id);
    matches = player.managed ? [] : mockPlayerMatches;
  } else {
    // 지금 보는 사람: 내 프로필을 읽어 보고 판단 (401 = 비로그인, 404 = 선수 프로필 없는 계정 · 구단 등)
    const me = await playersApi.get("me").catch((e: unknown) => {
      if (e instanceof ApiError && (e.status === 401 || e.status === 404)) return e.status;
      throw e;
    });
    // 메뉴의 "공개 프로필 보기" 는 /players/me 로 옵니다 → 내 진짜 주소로 보냄
    if (id === "me") {
      const locale = (await getLocale()) as Locale;
      if (me === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/players/me", locale))}`, locale));
      if (me === 404) notFound();
      redirect(localePath(`/players/${me.playerId}`, locale));
    }

    try {
      // 보는 화면이라 영어 화면이면 AI 번역본 (#194)
      player = await playersApi.get(id, { translate: true });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
    viewer = me === 401 ? "GUEST" : typeof me === "object" && me.playerId === player.playerId ? "SELF" : "MEMBER";

    // 매칭 공고 · 비슷한 선수는 실패해도 프로필은 보여줍니다.
    try {
      const found = await playersApi.matches(id);
      const locale = (await getLocale()) as Locale;
      matches = found.map((p) => ({
        postingId: p.postingId,
        title: p.title,
        meta: `${p.org.name} · ${labelOf(p.employmentType, locale)} · ${labelOf(p.region, locale)}`,
        deadline: p.deadline,
      }));
    } catch {
      matches = [];
    }
    all = await playersApi.list().catch(() => []);
  }

  // 비슷한 선수 — 선수 역할이 있으면 선수 축, 스태프만이면 스태프 축으로 찾습니다. 서버 모드도 목록(GET /api/players)에서 고릅니다.
  const isPlayer = (player.roles ?? ["PLAYER"]).includes("PLAYER");
  const similar = pickSimilarPlayers(all, {
    playerId: player.playerId,
    gameTitle: player.gameTitle,
    position: isPlayer ? player.position : player.staffPosition ?? player.position,
    kind: isPlayer ? "PLAYER" : "STAFF",
  });

  return (
    <>
      <PlayerProfileView player={player} matches={matches} similar={similar} viewer={viewer} />
    </>
  );
}
