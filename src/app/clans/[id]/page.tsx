import { notFound, redirect } from "next/navigation";
import { ClanProfileView } from "@/components/clans/ClanProfileView";
import { ManagedClanView } from "@/components/clans/ManagedClanView";
import { ApiError, USE_MOCK, auth, getClanProfile, players } from "@/lib/api";
import { ClanProfile, ClanRole, ClanViewer } from "@/lib/clans";
import { GAME_CONFIG } from "@/lib/games";
import { GameTitle } from "@/lib/types";
import { joinDot, pageMeta, snippet, withTail } from "@/lib/seo";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { labelOf } from "@/i18n/labels";

const VIEWERS: ClanViewer[] = ["guest", "player", "member", "leader", "org"];

/** 검색 · 공유 미리보기 — 클랜 이름 · 게임 · 서버 · 전적 · 소개 (클랜 그림은 없어서 대표 이미지) */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  // 문구는 messages/*.json 의 "clan" (L-2b 영어 버전, #137)
  const t = await getTranslations("clan");
  const locale = (await getLocale()) as Locale;
  if (id === "me") return { title: t("metaMine"), robots: { index: false } };
  const clan = await getClanProfile(null, id).catch(() => null);
  if (!clan) return { title: t("metaFallback") };
  return pageMeta({
    title: t("metaTitle", { clan: `[${clan.tag}] ${clan.name}` }),
    description: withTail(
      joinDot(labelOf(clan.game, locale), clan.server, !clan.managed && t("record", { w: clan.record.w, l: clan.record.l }), snippet(clan.intro || clan.about, 100)),
      t("metaDescTail", { clan: `[${clan.tag}] ${clan.name}` }),
    ),
    path: `/clans/${clan.clanId}`,
    locale,
  });
}

type Me = { position?: string; tier?: string; discord?: string; games?: Partial<Record<GameTitle, [string, string]>> };

/**
 * 서버 모드: 보는 사람을 세션으로 정합니다.
 * 비로그인 → guest · 구단 · 관리자 → org · 선수는 클랜원 명단에서 내 playerId 를 찾아
 * 클랜장 · 운영진 → leader(가입 신청 받기) · 클랜원 → member · 아니면 player.
 * 가입 신청 창에는 내 프로필의 대표 게임 포지션 · 티어와 연결된 디스코드를 채웁니다.
 */
async function resolveViewer(clan: ClanProfile): Promise<{ viewer: ClanViewer; myRole?: ClanRole; me?: Me }> {
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  });
  if (!who) return { viewer: "guest" };
  if (who.role !== "PLAYER") return { viewer: "org" };

  const profile = await players.get("me");
  const mine = clan.members.find((m) => m.playerId === profile.playerId);
  const viewer: ClanViewer = !mine ? "player" : mine.role === "MEMBER" ? "member" : "leader";
  // 클랜 신청 창의 포지션 · 티어 목록에 있는 값만 미리 채움 (없으면 창의 기본값)
  const g = profile.gameTitle;
  const cfg = g ? GAME_CONFIG[g] : undefined;
  const known = !!cfg && cfg.positions.includes(profile.position) && cfg.tiers.includes(profile.currentTier);
  return {
    viewer,
    myRole: mine?.role,
    me: {
      position: known ? profile.position : undefined,
      tier: known ? profile.currentTier : undefined,
      discord: who.user.discord || undefined,
      games: known ? { [g]: [profile.position, profile.currentTier] } : undefined,
    },
  };
}

/** 내 소속 클랜 주소 — 비로그인은 로그인으로, 클랜이 없으면 클랜 둘러보기로 (목업은 c1 클랜원 화면) */
async function myClanPath(): Promise<string> {
  if (USE_MOCK) return "/clans/c1?view=member";
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  });
  const locale = (await getLocale()) as Locale;
  if (!who) return localePath(`/login?next=${encodeURIComponent(localePath("/clans/me", locale))}`, locale);
  if (who.role !== "PLAYER") return localePath("/clans", locale);
  const profile = await players.get("me").catch(() => null);
  return localePath(profile?.clan ? `/clans/${profile.clan.clanId}` : "/clans", locale);
}

// 목업: /clans/c1?view=guest | player | member | leader | org  ·  &discord=linked 면 디스코드 연결된 선수
export default async function ClanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; discord?: string }>;
}) {
  const [{ id }, { view, discord }] = await Promise.all([params, searchParams]);
  // /clans/me — 상단 "클랜 ▾ › 내 클랜" 이 보내는 주소. 내 프로필의 소속 클랜으로 보냅니다
  if (id === "me") redirect(await myClanPath());
  // 서버: 심사 중 · 반려 · 해체된 클랜은 클랜장 말고 404
  const clan = await getClanProfile(null, id);
  if (!clan) notFound();
  // 운영자가 대신 만든 미가입 클랜 (lftall-api #112) — 클랜원 · 가입 신청 없이 "가입하러 가기"만
  if (clan.managed) return <ManagedClanView clan={clan} />;

  if (!USE_MOCK) {
    const { viewer, myRole, me } = await resolveViewer(clan);
    return <ClanProfileView clan={clan} viewer={viewer} myRole={myRole} me={me} />;
  }
  const viewer = VIEWERS.find((v) => v === view) ?? "player";
  return (
    <ClanProfileView clan={clan} viewer={viewer} me={{ position: "탱커", tier: "마스터", discord: discord === "linked" ? "winterbear#2041" : undefined }} />
  );
}
