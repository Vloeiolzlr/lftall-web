"use client";

import Link from "next/link";
import { useState } from "react";
import { PlayerProfile, PlayerSummary } from "@/lib/types";
import { players as playersApi } from "@/lib/api";
import { readSession } from "@/lib/session";
import { glow } from "@/lib/home";
import { PageEntrance } from "@/components/PageEntrance";
import { EMPTY_PLAYER_FILTERS, firstYoutubeThumb, playerQueryString, positionWithSubs } from "@/lib/players";
import { localDay } from "@/components/ui/DatePicker";
import { Toggle } from "@/components/ui/Toggle";
import { ReportButton } from "@/components/ReportButton";
import { EntityAvatar } from "@/components/EntityAvatar";
import { ROLE_RANKED, tierText } from "@/lib/postings";
import { RichText } from "@/components/RichText";
import { isContactLink } from "@/lib/admin-managed";

export interface PlayerMatch {
  postingId: string;
  title: string;
  meta: string;
  deadline?: string;
}

function dday(deadline?: string) {
  if (!deadline) return { label: "상시모집", tone: "neutral" as const };
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((localDay(deadline).getTime() - midnight.getTime()) / 86400000);
  if (diff <= 0) return { label: "마감", tone: "closed" as const };
  return { label: `D-${diff}`, tone: diff <= 7 ? ("urgent" as const) : ("neutral" as const) };
}

const ddayClass = {
  urgent: "bg-danger-soft text-danger",
  closed: "border border-hair bg-surface-2 text-dim",
  neutral: "border border-hair bg-surface-2 text-dim",
} as const;

type DemoView = "GUEST" | "ORG" | "SELF";
/** 서버 모드에서 page.tsx 가 정해 주는 보는 사람 — 비로그인 · 로그인(구단 · 다른 선수) · 본인 */
export type PlayerViewer = "GUEST" | "MEMBER" | "SELF";

const DEMO_VIEWS: { value: DemoView; label: string }[] = [
  { value: "GUEST", label: "비로그인" },
  { value: "ORG", label: "로그인 사용자" },
  { value: "SELF", label: "본인" },
];

export function PlayerProfileView({
  player,
  matches = [],
  similar = [],
  viewer,
}: {
  player: PlayerProfile;
  matches?: PlayerMatch[];
  /** 같은 게임·포지션의 다른 선수 (page.tsx 에서 pickSimilarPlayers 로 고름) */
  similar?: PlayerSummary[];
  /** 서버 모드: 보는 사람. 없으면(목업) 위에 데모 스위치를 보여 줍니다 */
  viewer?: PlayerViewer;
}) {
  // 목업은 데모 스위치로 바꿔 보고, 서버 모드는 viewer 그대로 (MEMBER = 데모의 "로그인 사용자")
  const [demoView, setDemoView] = useState<DemoView>(viewer ? (viewer === "MEMBER" ? "ORG" : viewer) : "ORG");
  const guest = demoView === "GUEST";
  // 운영자가 대신 등록한 프로필 (lftall-api #126) — 계정이 없어서 본인 화면이 없고, 디스코드 대신 운영자가 넣은 연락처 (배지 없음)
  const managed = !!player.managed;
  const selfView = demoView === "SELF" && !managed;
  const [openToOffers, setOpenToOffers] = useState(player.openToOffers);
  const [offersError, setOffersError] = useState<string | null>(null);
  // 본인 카드의 "영입 제안 받기" — 서버 모드는 PATCH /api/players/me/offers, 실패하면 되돌림
  const changeOffers = async (next: boolean) => {
    setOpenToOffers(next);
    setOffersError(null);
    if (!viewer) return;
    try {
      await playersApi.setOpenToOffers("me", next, readSession()?.accessToken ?? "");
    } catch {
      setOpenToOffers(!next);
      setOffersError("바꾸지 못했어요. 잠시 후 다시 시도해 주세요");
    }
  };
  const age = player.birthYear ? `${new Date().getFullYear() - player.birthYear}세` : "비공개";
  const picksLabel =
    player.gameTitle === "발로란트"
      ? "주요 요원"
      : player.gameTitle === "리그 오브 레전드"
        ? "주요 챔피언"
        : "주요 영웅";

  const roles = player.roles ?? ["PLAYER"];
  const isPlayer = roles.includes("PLAYER");
  const isStaff = roles.includes("STAFF");

  // 상단 칩 — 미리보기(ProfilePreviewModal)와 같은 규칙: 티어 · 주요 영웅은 선수만, 스태프는 직무 · 경력
  // (스태프만 고른 프로필은 서버가 포지션 · 티어를 빼고 내려줘서 "undefined 티어" 가 보였어요)
  const quickFacts = [
    ...(isPlayer
      ? [
          { label: ROLE_RANKED.includes(player.gameTitle) && player.position ? `${player.position} 티어` : "현재 티어", value: player.currentTier ? tierText(player.gameTitle, player.currentTier, player.tierDivision) : "미정" },
          // 다른 포지션 티어 (오버워치 · 선택 입력)
          ...(player.subTiers ?? []).map((x) => ({ label: `${x.position} 티어`, value: tierText(player.gameTitle, x.tier, x.division) })),
        ]
      : []),
    // 비워두면 노출하지 않습니다
    ...(isPlayer && player.picks?.trim() ? [{ label: picksLabel, value: player.picks }] : []),
    ...(isStaff && player.staffNote?.trim() ? [{ label: "주요 업무", value: player.staffNote }] : []),
    ...(isStaff
      ? [{ label: "스태프", value: [player.staffPosition ?? "직무 미정", player.staffCareer].filter(Boolean).join(" · ") }]
      : []),
    { label: "지역", value: player.region },
    { label: "나이", value: age },
  ];

  // 썸네일을 안 올렸으면 첫 유튜브 영상 썸네일
  const highlightThumb = player.highlightThumbUrl || firstYoutubeThumb(player.links);

  // 역할별로 필요한 줄만 — 스태프는 티어가 아니라 경력으로 평가됩니다.
  const specs = [
    { label: "게임", value: player.gameTitle },
    { label: "활동 지역", value: player.region },
    ...(isPlayer
      ? [
          // 가능 포지션까지 — "감시자 (전략가 · 척후대 가능)" (#103)
          { label: "포지션", value: positionWithSubs(player.position, player.subPositions) },
          { label: "현재 티어", value: tierText(player.gameTitle, player.currentTier, player.tierDivision) },
          ...(player.subTiers ?? []).map((x) => ({ label: `${x.position} 티어`, value: tierText(player.gameTitle, x.tier, x.division) })),
        ]
      : []),
    ...(isStaff
      ? [
          { label: "스태프 직무", value: player.staffPosition ?? "—" },
          { label: "코칭 경력", value: player.staffCareer ?? "—" },
          { label: "담당 영역", value: player.staffNote ?? "—" },
        ]
      : []),
    { label: "카테고리", value: player.level === "PRO" ? "프로" : "아마추어" },
  ];

  const kind = isPlayer ? "PLAYER" : "STAFF";
  const crumbPosition = isPlayer ? player.position : player.staffPosition ?? player.position;
  const gameHref = `/players${playerQueryString({ ...EMPTY_PLAYER_FILTERS, kind, game: player.gameTitle })}`;
  const positionHref = `/players${playerQueryString({ ...EMPTY_PLAYER_FILTERS, kind, game: player.gameTitle, position: crumbPosition })}`;

  const specsHeading = isStaff ? (isPlayer ? "선수 · 스태프 정보" : "스태프 정보") : "선수 정보";

  return (
    <>
      {/* 데모용 뷰 스위치 — 목업 모드에만 */}
      {!viewer && (
      <div className="border-b border-hair bg-surface">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <span className="text-[13px] text-dim">데모 · 보는 사람</span>
          <div className="flex gap-1 rounded-control bg-surface-2 p-1">
            {DEMO_VIEWS.filter((o) => !managed || o.value !== "SELF").map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setDemoView(o.value)}
                className={`h-[30px] whitespace-nowrap rounded-control px-3 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                  demoView === o.value ? "bg-bg text-ink" : "text-dim"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <span className="text-sm text-dim">
            {guest
              ? "비로그인 상태 — 프로필은 열리지만 디스코드는 가려집니다."
              : selfView
                ? "본인이 볼 때 — 수정과 제안 받기 설정이 노출됩니다."
                : "로그인한 구단·선수가 볼 때 — 연락 채널이 노출됩니다."}
          </span>
        </div>
      </div>
      )}

      {/* 상단 띠 · 사이드 카드가 들어올 때 차례로 등장합니다 */}
      <PageEntrance />

      {/* 상단 띠 — accent 글로우 위에 경로 · 사진 · 배지 · 닉네임 · 요약 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={glow("40% 120% at 8% 0%", "35% 100% at 92% 100%")}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-5 sm:px-6 sm:pb-9 sm:pt-6">
          <nav data-enter="0" className="mb-4 flex flex-wrap items-center gap-2 sm:mb-6 text-[13px] text-dim">
            <Link href="/players" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
              선수 찾기
            </Link>
            <span>›</span>
            <Link href={gameHref} className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
              {player.gameTitle}
            </Link>
            <span>›</span>
            <Link href={positionHref} className="text-ink transition-colors duration-200 ease-lfall hover:text-accent">
              {crumbPosition}
            </Link>
          </nav>

          <div className="flex flex-wrap items-start gap-4 sm:gap-6">
            <div data-enter-pop="1" className="h-20 w-20 flex-none sm:h-28 sm:w-28 overflow-hidden rounded-card border border-hair bg-surface-2 shadow-card dark:shadow-card-dark">
              {player.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={player.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <EntityAvatar className="flex h-full w-full items-center justify-center text-[13px] text-dim" game={player.gameTitle} fallback="프로필 사진" />
              )}
            </div>

            <div className="min-w-0 flex-[1_1_440px]">
              <div data-enter-group="1.5" className="mb-2.5 flex flex-wrap gap-1.5">
                <span
                  className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                    player.level === "PRO"
                      ? "bg-accent-fill text-accent-fill-ink"
                      : "border border-hair bg-surface-2 text-dim"
                  }`}
                >
                  {player.level === "PRO" ? "프로" : "아마추어"}
                </span>
                <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                  {player.gameTitle}
                </span>
                {roles.map((r) => (
                  <span
                    key={r}
                    className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                      r === "PLAYER"
                        ? "border border-hair bg-surface-2 text-dim"
                        : "bg-accent-soft text-accent"
                    }`}
                  >
                    {r === "PLAYER" ? `선수 · ${player.position}` : `스태프 · ${player.staffPosition ?? "직무 미정"}`}
                  </span>
                ))}
                <span
                  className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                    openToOffers ? "bg-accent-soft text-accent" : "border border-hair bg-surface-2 text-dim"
                  }`}
                >
                  {openToOffers ? "영입 제안 받는 중" : "제안 받지 않음"}
                </span>
                {/* 소속 클랜 — 누르면 클랜 프로필로 */}
                {player.clan && (
                  <Link
                    href={`/clans/${player.clan.clanId}`}
                    className="inline-flex items-center gap-1.5 rounded-badge border border-hair bg-bg px-2.5 py-1 text-[13px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  >
                    <span className="tabular font-extrabold tracking-[.04em] text-dim">[{player.clan.tag}]</span>
                    {player.clan.name}
                    <span className="text-dim">· {player.clan.role === "LEADER" ? "클랜장" : player.clan.role === "STAFF" ? "운영진" : "클랜원"}</span>
                  </Link>
                )}
              </div>

              <h1 data-enter="3" className="text-[26px] font-extrabold leading-[1.2] tracking-tighter text-ink sm:text-[32px]">{player.nickname}</h1>
              {player.bio && (
                <div data-enter="4" className="mt-2 max-w-[640px]">
                  <RichText text={player.bio} className="text-[15px] leading-[1.7] text-dim [text-wrap:pretty]" />
                </div>
              )}

              <div data-enter-group="5" className="mt-4 flex flex-wrap gap-2">
                {quickFacts.map((q) => (
                  <span
                    key={q.label}
                    className="flex items-baseline gap-1.5 rounded-control border border-hair px-3 py-[7px]"
                    style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
                  >
                    <span className="text-[13px] text-dim">{q.label}</span>
                    <span className="tabular text-[15px] font-semibold text-ink">{q.value}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-6 sm:pt-7">
        <div className="grid items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,336px)]">
          <div className="grid min-w-0 gap-5">
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="mb-4 text-[17px] font-bold tracking-tight text-ink">{specsHeading}</h2>
              <dl className="grid border-t border-hair sm:grid-cols-2">
                {specs.map((s) => (
                  <div key={s.label} className="flex items-baseline gap-3 border-b border-hair py-3">
                    <dt className="w-20 flex-none text-[13px] text-dim sm:w-24">{s.label}</dt>
                    <dd className="tabular m-0 text-[15px] font-semibold text-ink">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">소속 이력</h2>
              <p className="mb-[18px] mt-1 text-[13px] text-dim">
                최근 순 · 총 {player.teamHistory.length}팀
              </p>
              <div className="grid">
                {player.teamHistory.map((h, i) => (
                  <div key={`${h.teamName}${h.period}`} className="flex gap-3.5 pb-[18px]">
                    <div className="flex w-3 flex-none flex-col items-center">
                      <span
                        className={`mt-[5px] h-2.5 w-2.5 flex-none rounded-full ${
                          h.current ? "bg-accent-fill" : "border border-hair bg-surface-2"
                        }`}
                      />
                      <span
                        className={`mt-1 w-0.5 flex-1 ${
                          i === player.teamHistory.length - 1 ? "bg-transparent" : "bg-hair"
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <strong className="text-[15px] font-bold text-ink">{h.teamName}</strong>
                        {h.role && (
                          <span
                            className={`rounded-badge px-2 py-0.5 text-[13px] font-semibold ${
                              h.role === "선수"
                                ? "border border-hair bg-surface-2 text-dim"
                                : "bg-accent-soft text-accent"
                            }`}
                          >
                            {h.role}
                          </span>
                        )}
                        {h.current && (
                          <span className="rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-semibold text-accent">
                            현 소속
                          </span>
                        )}
                        <span className="tabular ml-auto text-[13px] text-dim">{h.period}</span>
                      </div>
                      {h.note && <div className="mt-1 text-[13px] text-dim">{h.note}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">주요 성적</h2>
              <p className="mb-[18px] mt-1 text-[13px] text-dim">대회 · 소속 · 최종 순위</p>
              <div className="grid border-t border-hair">
                {player.awards.map((a) => (
                  <div
                    key={`${a.year}${a.event}`}
                    className="flex flex-wrap items-baseline gap-2.5 border-b border-hair py-[13px]"
                  >
                    <span className="tabular w-11 flex-none text-[13px] text-dim">{a.year}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-ink">{a.event}</span>
                      <span className="mt-[3px] block text-[13px] text-dim">{a.team}</span>
                    </span>
                    <span
                      className={`inline-flex flex-none items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                        a.highlight ? "bg-accent-soft text-accent" : "border border-hair bg-surface-2 text-dim"
                      }`}
                    >
                      {a.result}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">하이라이트</h2>
              <p className="mb-4 mt-1 text-[13px] text-dim">스카우트가 가장 먼저 보는 항목입니다.</p>
              <div className="grid gap-3">
                <div className="aspect-video w-full overflow-hidden rounded-control border border-hair bg-surface-2">
                  {highlightThumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={highlightThumb} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[13px] text-dim">
                      하이라이트 썸네일
                    </span>
                  )}
                </div>
                <div className="grid gap-2">
                  {player.links.map((l) => (
                    <a
                      key={l.label}
                      href={l.url ?? "#"}
                      target={l.url ? "_blank" : undefined}
                      rel={l.url ? "noreferrer" : undefined}
                      className="flex items-center gap-2.5 rounded-control border border-hair bg-bg px-3.5 py-3 transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                    >
                      <span className="flex-none rounded-badge border border-hair bg-surface-2 px-2 py-[3px] text-[13px] font-semibold text-dim">
                        {l.kind}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                        {l.label}
                      </span>
                      <span className="flex-none text-[13px] text-dim">↗</span>
                    </a>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <aside data-enter-rise="7" className="grid min-w-0 gap-4 lg:sticky lg:top-[88px]">
            {guest && (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="text-[17px] font-bold text-ink">연락하기</h2>
                <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim">
                  연락 채널은 로그인한 사용자에게만 공개됩니다.
                </p>
                <div className="grid gap-2.5">
                  <div className="grid gap-2 rounded-control border border-hair bg-surface-2 p-3.5">
                    <div className="flex items-center gap-2">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                        className="flex-none text-dim"
                      >
                        <rect x="4" y="11" width="16" height="10" rx="2" />
                        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                      </svg>
                      <span className="text-[15px] font-bold text-ink">{managed ? "연락처 비공개" : "디스코드 비공개"}</span>
                    </div>
                    <div className="text-sm leading-snug text-dim">
                      무단 수집을 막기 위해 비로그인 상태에서는 내려주지 않습니다. 구단이든 선수든 로그인하면
                      보입니다.
                    </div>
                  </div>
                  <Link
                    href={`/login?next=/players/${player.playerId}`}
                    className="flex items-center justify-center rounded-control bg-accent-fill px-3.5 py-3 text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  >
                    로그인하고 연락처 보기
                  </Link>
                  <p className="m-0 text-[13px] leading-snug text-dim">
                    팀을 꾸리는 선수도 로그인하면 바로 연락할 수 있습니다.
                  </p>
                </div>
              </section>
            )}

            {!selfView && !guest && (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="text-[17px] font-bold text-ink">연락하기</h2>
                <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim">
                  {openToOffers
                    ? "아래 채널로 직접 연락하세요."
                    : "이 선수는 현재 제안 받기를 닫아둔 상태입니다."}
                </p>
                {openToOffers && managed ? (
                  player.contact ? (
                    isContactLink(player.contact) ? (
                      <a
                        href={player.contact}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="flex items-center gap-2.5 rounded-control bg-accent-fill px-3.5 py-3 text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                      >
                        <span className="min-w-0 flex-1 truncate text-[15px] font-bold">연락하러 가기</span>
                        <span className="flex-none text-[13px]">↗</span>
                      </a>
                    ) : (
                      <div className="rounded-control border border-hair px-3.5 py-3">
                        <div className="text-[13px] text-dim">연락처</div>
                        <div className="tabular mt-1 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{player.contact}</div>
                      </div>
                    )
                  ) : (
                    <div className="rounded-control border border-hair bg-surface-2 p-3.5 text-[13px] leading-snug text-dim">
                      등록된 연락처가 없어요. contact@lftall.com 으로 문의하면 전해 드려요.
                    </div>
                  )
                ) : openToOffers ? (
                  <div className="grid gap-2.5">
                    <a
                      href="#"
                      className="flex items-center gap-2.5 rounded-control bg-accent-fill px-3.5 py-3 text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                    >
                      <DiscordMark />
                      <span className="flex-1 text-[15px] font-bold">디스코드로 연락</span>
                    </a>
                    {player.discord && (
                      <div className="rounded-control border border-hair px-3.5 py-3">
                        <div className="text-[13px] text-dim">디스코드</div>
                        <div className="tabular mt-1 text-[15px] font-semibold text-ink">{player.discord}</div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-control border border-hair bg-surface-2 p-3.5">
                    <div className="text-[15px] font-bold text-ink">지금은 영입 제안을 받지 않습니다</div>
                    <div className="mt-1.5 text-[13px] leading-snug text-dim">
                      선수가 제안 받기를 다시 열면 연락 채널이 공개됩니다.
                    </div>
                  </div>
                )}
              </section>
            )}

            {selfView && (
              <section className="rounded-card border border-accent-fill bg-surface p-5 shadow-card dark:shadow-card-dark">
                <div className="flex items-center gap-2">
                  <span className="rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-semibold text-accent">
                    내 프로필
                  </span>
                  <span className="text-sm text-dim">
                    {openToOffers ? "영입 제안 받는 중" : "제안 받지 않음"}
                  </span>
                </div>
                <div className="mt-3.5 grid gap-2.5">
                  <Link
                    href="/me/profile"
                    className="inline-flex h-10 items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-bold text-accent-fill-ink"
                  >
                    프로필 수정
                  </Link>
                  <Toggle checked={openToOffers} onChange={(next) => void changeOffers(next)} label="영입 제안 받기" />
                </div>
                {offersError && <p className="mt-2 text-[13px] font-medium text-danger">{offersError}</p>}
                <p className="mt-3.5 text-[13px] leading-snug text-dim">
                  끄면 선수 찾기 목록에서 숨겨지고 연락 채널도 가려집니다.
                </p>
              </section>
            )}

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
              <h2 className="mb-3 text-[17px] font-bold text-ink">프로필 현황</h2>
              <div className="flex items-baseline gap-2.5 rounded-control bg-surface-2 p-3.5">
                <span className="tabular text-[26px] font-semibold text-ink">
                  {player.views.toLocaleString("ko-KR")}
                </span>
                <span className="text-sm text-dim">조회수</span>
                <span className="tabular ml-auto text-[13px] text-dim">{player.updatedAt.slice(0, 10)} 수정</span>
              </div>
              <p className="mt-3 text-[13px] leading-snug text-dim">
                {selfView
                  ? "최근 30일 누적 조회수입니다. 하이라이트가 있는 프로필이 더 많이 열립니다."
                  : "최근 30일 누적 조회수 — 활동이 활발한 선수입니다."}
              </p>
            </section>

            {matches.length > 0 && (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="mb-3 text-[17px] font-bold text-ink">맞는 공고</h2>
                <div className="grid gap-2">
                  {matches.map((m) => {
                    const d = dday(m.deadline);
                    return (
                      <Link
                        key={m.postingId}
                        href={`/postings/${m.postingId}`}
                        className="block rounded-control border border-hair bg-bg px-3.5 py-3 transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                      >
                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                            {m.title}
                          </span>
                          <span
                            className={`flex-none rounded-badge px-2 py-[3px] text-[13px] font-semibold ${ddayClass[d.tone]}`}
                          >
                            {d.label}
                          </span>
                        </div>
                        <div className="mt-1 text-[13px] text-dim">{m.meta}</div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
            {!selfView && <ReportButton kind="프로필" targetId={player.playerId} targetLabel={player.nickname} />}
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="mt-10 border-t border-hair pt-7 sm:mt-12 sm:pt-8">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div>
                <h2 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">비슷한 선수</h2>
                <p className="mt-1.5 text-[15px] text-dim">
                  {player.gameTitle} · {crumbPosition} 포지션의 다른 선수입니다.
                </p>
              </div>
              <Link href={positionHref} className="ml-auto text-[15px] font-semibold text-accent">
                더 보기 →
              </Link>
            </div>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))]">
              {similar.map((p) => {
                const pro = p.level === "PRO";
                return (
                  <Link
                    key={p.playerId}
                    href={`/players/${p.playerId}`}
                    className="flex flex-col gap-3.5 rounded-card border border-hair bg-surface p-[18px] shadow-card transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill dark:shadow-card-dark"
                  >
                    <div className="flex items-center gap-3">
                      <EntityAvatar className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[15px] font-bold text-dim" src={p.avatarUrl} game={p.gameTitle} fallback={p.nickname.slice(0, 2).toUpperCase()} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <strong className="truncate text-[17px] font-bold text-ink">{p.nickname}</strong>
                          {p.openToOffers && (
                            <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                              제안 받는 중
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-[13px] text-dim">
                          {p.kind === "STAFF" ? `${p.position} · ${p.career} 경력` : `${positionWithSubs(p.position, p.subPositions)} · ${p.tier}`}
                        </div>
                      </div>
                    </div>
                    <div className="mt-auto flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                          pro ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                        }`}
                      >
                        {pro ? "프로" : "아마추어"}
                      </span>
                      <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                        {p.region}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </>
  );
}

function DiscordMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
      <path
        fill="currentColor"
        d="M20.32 4.94A19.8 19.8 0 0 0 15.43 3.4l-.24.48c-1.99-.3-3.98-.3-5.96 0L8.99 3.4a19.8 19.8 0 0 0-4.9 1.54C1 9.6-.2 14.5.36 19.4a19.9 19.9 0 0 0 6.05 3.07l.7-1.1c-.7-.26-1.36-.58-1.98-.96l.48-.37c3.9 1.83 8.14 1.83 12.02 0l.49.37c-.62.38-1.29.7-1.99.96l.7 1.1a19.9 19.9 0 0 0 6.05-3.07c.66-5.67-1.14-10.53-3.56-14.46ZM8.2 16.1c-1.18 0-2.15-1.09-2.15-2.42S7 11.25 8.2 11.25c1.2 0 2.17 1.1 2.15 2.43 0 1.33-.96 2.42-2.15 2.42Zm7.6 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.43 2.15-2.43 2.17 1.1 2.15 2.43c0 1.33-.95 2.42-2.15 2.42Z"
      />
    </svg>
  );
}
