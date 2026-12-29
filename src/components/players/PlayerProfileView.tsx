"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { formatFullDay } from "@/i18n/format";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { PlayerProfile, PlayerSummary } from "@/lib/types";
import { players as playersApi } from "@/lib/api";
import { readSession } from "@/lib/session";
import { glow } from "@/lib/home";
import { PageEntrance } from "@/components/PageEntrance";
import { EMPTY_PLAYER_FILTERS, firstYoutubeThumb, playerQueryString, positionWithSubs, rankExtras } from "@/lib/players";
import { localDay } from "@/components/ui/DatePicker";
import { Toggle } from "@/components/ui/Toggle";
import { ReportButton } from "@/components/ReportButton";
import { EntityAvatar } from "@/components/EntityAvatar";
import { ROLE_RANKED, tierText } from "@/lib/postings";
import { RichText } from "@/components/RichText";
import { isContactLink } from "@/lib/admin-managed";
import { CharacterChips, charactersOf } from "@/components/CharacterChips";
import { TranslationNote } from "@/components/TranslationNote";
import { overlay } from "@/lib/translation";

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
  player: raw,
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
  // 문구는 messages/*.json 의 "player" (L-2a 영어 버전, #135). 목업 데모 스위치 문구는 한국어 그대로
  const t = useTranslations("player");
  const L = useLabel();
  const locale = useLocale() as Locale;
  // 영어 화면이면 소개 · 스태프 업무를 AI 번역본으로 (#194). 서버 모드는 api 가 이미 바꿔서 오고, 목업은 여기서 바꿔요
  const player = locale === "en" ? overlay(raw) : raw;
  // 목업은 데모 스위치로 바꿔 보고, 서버 모드는 viewer 그대로 (MEMBER = 데모의 "로그인 사용자")
  const [demoView, setDemoView] = useState<DemoView>(viewer ? (viewer === "MEMBER" ? "ORG" : viewer) : "ORG");
  const guest = demoView === "GUEST";
  // 운영자가 대신 등록한 프로필 (lftall-api #126) — 계정이 없어서 본인 화면이 없고, 디스코드 대신 운영자가 넣은 연락처 (배지 없음)
  const managed = !!player.managed;
  const selfView = demoView === "SELF" && !managed;
  const [openToOffers, setOpenToOffers] = useState(player.openToOffers);
  const [offersError, setOffersError] = useState<string | null>(null);
  const [discordCopied, setDiscordCopied] = useState(false);
  // 누를 때마다 +1 → 빛 · 체크 · 문구의 key 로 써서 애니메이션을 처음부터 다시 재생 (0 이면 첫 화면이라 움직이지 않음)
  const [copyRun, setCopyRun] = useState(0);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 이스터에그: 10번째 뒤로는 마우스가 다가오면 버튼이 피하고, 잡아서 누르면 터짐 (새로고침하면 처음부터)
  const [dodge, setDodge] = useState({ x: 0, y: 0 });
  const [boom, setBoom] = useState<"no" | "boom" | "gone">("no");
  const touchMiss = useRef(false); // 터치: 도망간 탭은 대개 빗나간 걸로 (손가락은 버튼을 계속 잡고 있어서 클릭이 그대로 들어오므로)

  /** 디스코드 아이디 복사 — 버튼이 체크 · 「복사했습니다」로 바뀜. 2~10번째는 이스터에그 문구, 그 뒤로 잡히면 펑 (#204) */
  const copyDiscord = (e?: { clientX: number; clientY: number }) => {
    if (!player.discord || boom !== "no") return;
    if (e) lastPointer.current = { x: e.clientX, y: e.clientY };
    if (touchMiss.current) {
      touchMiss.current = false;
      return;
    }
    navigator.clipboard?.writeText(player.discord).catch(() => {});
    if (copyTimer.current) clearTimeout(copyTimer.current);
    setDodge({ x: 0, y: 0 });
    if (copyRun >= 10) {
      // 도망가던 버튼을 잡음 → 흔들리다 터지고, 0.65초 뒤 안내 문구로 바뀜 (복사는 됨)
      setBoom("boom");
      copyTimer.current = setTimeout(() => setBoom("gone"), 650);
      return;
    }
    setDiscordCopied(true);
    setCopyRun((n) => n + 1);
    // 문구는 원래대로 돌아가지 않음 — 다음에 누를 때까지 그대로
    if (copyRun === 9) setTimeout(jumpAway, 0); // 「마지막 경고입니다.」와 함께 바로 도망 — 마우스를 가만히 두고 연타해도 못 누르게
  };
  const copyLabel = !discordCopied ? t("discordCopy") : copyRun <= 1 ? t("discordCopied") : t(`discordEgg${copyRun}`);
  const lastDodge = useRef(0);
  const copyBtn = useRef<HTMLButtonElement>(null);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  /**
   * 버튼을 멀리 옮김 — 좌우 ±320px(화면 밖으로는 안 나감) · 위아래 ±160px 안에서,
   * 지금 자리에서 150px 넘게 떨어지고 포인터가 새 자리 버튼 위(여유 24px)에 놓이지 않는 곳으로
   */
  const jumpAway = () => {
    const el = copyBtn.current;
    const p = lastPointer.current;
    setDodge((cur) => {
      const r = el?.getBoundingClientRect();
      if (!r) return cur;
      const baseLeft = r.left - cur.x;
      const baseTop = r.top - cur.y;
      const minX = Math.max(-320, 8 - baseLeft);
      const maxX = Math.min(320, window.innerWidth - 8 - (baseLeft + r.width));
      const pick = (lo: number, hi: number) => Math.round(lo + Math.random() * Math.max(0, hi - lo));
      const clear = (n: { x: number; y: number }) =>
        !p ||
        p.x < baseLeft + n.x - 24 ||
        p.x > baseLeft + n.x + r.width + 24 ||
        p.y < baseTop + n.y - 24 ||
        p.y > baseTop + n.y + r.height + 24;
      let fallback = cur;
      for (let i = 0; i < 40; i++) {
        const next = { x: pick(minX, maxX), y: pick(-160, 160) };
        if (!clear(next)) continue;
        fallback = next;
        if (Math.hypot(next.x - cur.x, next.y - cur.y) > 150) return next;
      }
      // 버튼이 길어서 좌우로 못 비키면 위아래로 크게
      return fallback !== cur ? fallback : { x: cur.x, y: p && p.y > baseTop + r.height / 2 + cur.y ? -160 : 160 };
    });
  };
  const runAway = (e: ReactPointerEvent) => {
    if (copyRun < 10 || boom !== "no") return;
    lastPointer.current = { x: e.clientX, y: e.clientY };
    // 마우스는 버튼 위에서 움직여도 도망 (0.3초에 한 번 — 그 틈에 누르면 잡힘)
    if (e.pointerType === "mouse") {
      if (e.timeStamp - lastDodge.current < 300) return;
      lastDodge.current = e.timeStamp;
    }
    if (e.pointerType !== "mouse") touchMiss.current = Math.random() < 0.7; // 터치는 누르는 순간 도망, 열에 셋쯤 잡힘
    jumpAway();
  };
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);
  // 본인 카드의 "영입 제안 받기" — 서버 모드는 PATCH /api/players/me/offers, 실패하면 되돌림
  const changeOffers = async (next: boolean) => {
    setOpenToOffers(next);
    setOffersError(null);
    if (!viewer) return;
    try {
      await playersApi.setOpenToOffers("me", next, readSession()?.accessToken ?? "");
    } catch {
      setOpenToOffers(!next);
      setOffersError(t("offersError"));
    }
  };
  const age = player.birthYear ? t("age", { n: new Date().getFullYear() - player.birthYear }) : t("private");
  const picksLabel =
    player.gameTitle === "발로란트"
      ? t("picksAgents")
      : player.gameTitle === "리그 오브 레전드"
        ? t("picksChampions")
        : t("picksHeroes");
  const tier = (tierValue: string | undefined, div?: string) => L(tierText(player.gameTitle, tierValue ?? "", div));
  const posTier = (pos: string) => t("posTier", { pos: L(pos) });
  // 주 포지션 티어 뒤에 "812 RR · 한국 서버" — 값이 있을 때만 (#174)
  const rx = rankExtras(player.gameTitle, player.currentTier, player.rankPoints, player.rankServer);
  const rankTail = [rx.points, rx.server && L(rx.server)].filter(Boolean).join(" · ");
  const mainTier = () => tier(player.currentTier, player.tierDivision) + (rankTail ? ` · ${rankTail}` : "");

  const roles = player.roles ?? ["PLAYER"];
  const chars = charactersOf(player.gameTitle, player.characters, player.picks);
  const isPlayer = roles.includes("PLAYER");
  const isStaff = roles.includes("STAFF");

  // 상단 칩 — 미리보기(ProfilePreviewModal)와 같은 규칙: 티어 · 주요 영웅은 선수만, 스태프는 직무 · 경력
  // (스태프만 고른 프로필은 서버가 포지션 · 티어를 빼고 내려줘서 "undefined 티어" 가 보였어요)
  const quickFacts = [
    ...(isPlayer
      ? [
          { label: ROLE_RANKED.includes(player.gameTitle) && player.position ? posTier(player.position) : t("currentTier"), value: player.currentTier ? mainTier() : t("undecided") },
          // 다른 포지션 티어 (오버워치 · 선택 입력)
          ...(player.subTiers ?? []).map((x) => ({ label: posTier(x.position), value: tier(x.tier, x.division) })),
        ]
      : []),
    // 비워두면 노출하지 않습니다
    // 주요 캐릭터는 칩으로 (#151)
    ...(isPlayer && chars.length ? [{ label: picksLabel, value: <CharacterChips list={chars} /> }] : []),
    ...(isStaff && player.staffNote?.trim() ? [{ label: t("staffDuties"), value: player.staffNote }] : []),
    ...(isStaff
      ? [{ label: t("staff"), value: [player.staffPosition ? L(player.staffPosition) : t("roleUndecided"), L(player.staffCareer)].filter(Boolean).join(" · ") }]
      : []),
    { label: t("region"), value: L(player.region) },
    { label: t("ageLabel"), value: age },
  ];

  // 썸네일을 안 올렸으면 첫 유튜브 영상 썸네일
  const highlightThumb = player.highlightThumbUrl || firstYoutubeThumb(player.links);

  // 역할별로 필요한 줄만 — 스태프는 티어가 아니라 경력으로 평가됩니다.
  const specs = [
    { label: t("game"), value: L(player.gameTitle) },
    { label: t("activeRegion"), value: L(player.region) },
    ...(isPlayer
      ? [
          // 가능 포지션까지 — "감시자 (전략가 · 척후대 가능)" (#103)
          { label: t("position"), value: positionWithSubs(player.position, player.subPositions, L, (list) => t("subsWrap", { list })) },
          { label: t("currentTier"), value: mainTier() },
          ...(player.subTiers ?? []).map((x) => ({ label: posTier(x.position), value: tier(x.tier, x.division) })),
        ]
      : []),
    ...(isStaff
      ? [
          { label: t("staffRole"), value: player.staffPosition ? L(player.staffPosition) : "—" },
          { label: t("coachingCareer"), value: player.staffCareer ? L(player.staffCareer) : "—" },
          { label: t("staffArea"), value: player.staffNote ?? "—" },
        ]
      : []),
    { label: t("category"), value: L(player.level === "PRO" ? "프로" : "아마추어") },
  ];

  const kind = isPlayer ? "PLAYER" : "STAFF";
  const crumbPosition = isPlayer ? player.position : player.staffPosition ?? player.position;
  const gameHref = `/players${playerQueryString({ ...EMPTY_PLAYER_FILTERS, kind, game: player.gameTitle })}`;
  const positionHref = `/players${playerQueryString({ ...EMPTY_PLAYER_FILTERS, kind, game: player.gameTitle, position: crumbPosition })}`;

  const specsHeading = isStaff ? (isPlayer ? t("specsBoth") : t("specsStaff")) : t("specsPlayer");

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
              {t("crumbPlayers")}
            </Link>
            <span>›</span>
            <Link href={gameHref} className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
              {L(player.gameTitle)}
            </Link>
            <span>›</span>
            <Link href={positionHref} className="text-ink transition-colors duration-200 ease-lfall hover:text-accent">
              {L(crumbPosition)}
            </Link>
          </nav>

          <div className="flex flex-wrap items-start gap-4 sm:gap-6">
            <div data-enter-pop="1" className="h-20 w-20 flex-none sm:h-28 sm:w-28 overflow-hidden rounded-card border border-hair bg-surface-2 shadow-card dark:shadow-card-dark">
              {player.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={player.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <EntityAvatar className="flex h-full w-full items-center justify-center text-[13px] text-dim" game={player.gameTitle} fallback={t("photo")} />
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
                  {L(player.level === "PRO" ? "프로" : "아마추어")}
                </span>
                <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                  {L(player.gameTitle)}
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
                    {r === "PLAYER" ? t("badgePlayer", { pos: L(player.position) }) : t("badgeStaff", { role: player.staffPosition ? L(player.staffPosition) : t("roleUndecided") })}
                  </span>
                ))}
                <span
                  className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                    openToOffers ? "bg-accent-soft text-accent" : "border border-hair bg-surface-2 text-dim"
                  }`}
                >
                  {openToOffers ? t("offersOpen") : t("offersClosed")}
                </span>
                {/* 소속 클랜 — 누르면 클랜 프로필로 */}
                {player.clan && (
                  <Link
                    href={`/clans/${player.clan.clanId}`}
                    className="inline-flex items-center gap-1.5 rounded-badge border border-hair bg-bg px-2.5 py-1 text-[13px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  >
                    <span className="tabular font-extrabold tracking-[.04em] text-dim">[{player.clan.tag}]</span>
                    {player.clan.name}
                    <span className="text-dim">· {player.clan.role === "LEADER" ? t("clanLeader") : player.clan.role === "STAFF" ? t("clanStaff") : t("clanMember")}</span>
                  </Link>
                )}
              </div>

              <h1 data-enter="3" className="text-[26px] font-extrabold leading-[1.2] tracking-tighter text-ink sm:text-[32px]">{player.nickname}</h1>
              {player.bio && (
                <div data-enter="4" className="mt-2 max-w-[640px]">
                  <RichText text={player.bio} className="text-[15px] leading-[1.7] text-dim [text-wrap:pretty]" />
                </div>
              )}
              {/* 번역할 글(소개 · 스태프 업무)이 있을 때만 — AI translation / Korean only */}
              {(player.bio?.trim() || player.staffNote?.trim()) && <TranslationNote value={player} className="mt-2" />}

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
        {/* 열 너비를 내용과 상관없이 고정 — 오른쪽 칸 336px, 모바일은 한 칸(minmax(0,1fr)) 안에서 긴 공고 제목이 줄임표로 잘림 */}
        <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_336px]">
          <div className="grid min-w-0 grid-cols-1 gap-5">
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
              <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("historyTitle")}</h2>
              <p className="mb-[18px] mt-1 text-[13px] text-dim">
                {t("historySub", { count: player.teamHistory.length })}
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
                            {L(h.role)}
                          </span>
                        )}
                        {h.current && (
                          <span className="rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-semibold text-accent">
                            {t("current")}
                          </span>
                        )}
                        <span className="tabular ml-auto text-[13px] text-dim">{L(h.period)}</span>
                      </div>
                      {h.note && <div className="mt-1 text-[13px] text-dim">{h.note}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("awardsTitle")}</h2>
              <p className="mb-[18px] mt-1 text-[13px] text-dim">{t("awardsSub")}</p>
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
              <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("highlightTitle")}</h2>
              <p className="mb-4 mt-1 text-[13px] text-dim">{t("highlightSub")}</p>
              <div className="grid grid-cols-1 gap-3">
                <div className="aspect-video w-full overflow-hidden rounded-control border border-hair bg-surface-2">
                  {highlightThumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={highlightThumb} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[13px] text-dim">
                      {t("highlightThumb")}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {player.links.map((l) => (
                    <a
                      key={l.label}
                      href={l.url ?? "#"}
                      target={l.url ? "_blank" : undefined}
                      rel={l.url ? "noreferrer" : undefined}
                      className="flex items-center gap-2.5 rounded-control border border-hair bg-bg px-3.5 py-3 transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                    >
                      <span className="flex-none rounded-badge border border-hair bg-surface-2 px-2 py-[3px] text-[13px] font-semibold text-dim">
                        {L(l.kind)}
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

          <aside data-enter-rise="7" className="grid min-w-0 grid-cols-1 gap-4 lg:sticky lg:top-[88px]">
            {guest && (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="text-[17px] font-bold text-ink">{t("contactTitle")}</h2>
                <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim">
                  {t("contactGuest")}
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
                      <span className="text-[15px] font-bold text-ink">{managed ? t("contactHidden") : t("discordHidden")}</span>
                    </div>
                    <div className="text-sm leading-snug text-dim">
                      {t("hiddenWhy")}
                    </div>
                  </div>
                  <Link
                    href={`/login?next=${encodeURIComponent(localePath(`/players/${player.playerId}`, locale))}`}
                    rel="nofollow" // 검색 봇이 /login?next=… 주소를 모으지 않게 (#172)
                    className="flex items-center justify-center rounded-control bg-accent-fill px-3.5 py-3 text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  >
                    {t("loginToSee")}
                  </Link>
                  <p className="m-0 text-[13px] leading-snug text-dim">
                    {t("loginHint")}
                  </p>
                </div>
              </section>
            )}

            {!selfView && !guest && (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="text-[17px] font-bold text-ink">{t("contactTitle")}</h2>
                <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim">
                  {openToOffers ? t("contactOpen") : t("contactClosed")}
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
                        <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{t("goContact")}</span>
                        <span className="flex-none text-[13px]">↗</span>
                      </a>
                    ) : (
                      <div className="rounded-control border border-hair px-3.5 py-3">
                        <div className="text-[13px] text-dim">{t("contact")}</div>
                        <div className="tabular mt-1 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{player.contact}</div>
                      </div>
                    )
                  ) : (
                    <div className="rounded-control border border-hair bg-surface-2 p-3.5 text-[13px] leading-snug text-dim">
                      {t("noContact")}
                    </div>
                  )
                ) : openToOffers && player.discord ? (
                  <div className="grid gap-2.5">
                    {boom === "gone" ? (
                      <div
                        className="rounded-control border border-dashed border-hair px-3.5 py-3 text-[15px] font-bold text-dim"
                        aria-live="polite"
                        style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
                      >
                        {t("discordBoom")}
                      </div>
                    ) : (
                    <div className="relative">
                    {boom === "boom" && <BoomBits />}
                    <button
                      ref={copyBtn}
                      type="button"
                      onClick={copyDiscord}
                      onPointerEnter={(e) => e.pointerType === "mouse" && runAway(e)}
                      onPointerMove={(e) => e.pointerType === "mouse" && runAway(e)}
                      onPointerDown={(e) => e.pointerType !== "mouse" && runAway(e)}
                      className="relative flex w-full items-center gap-2.5 overflow-hidden rounded-control bg-accent-fill px-3.5 py-3 text-left text-accent-fill-ink transition-[filter,transform] duration-200 ease-lfall hover:brightness-95 active:scale-[0.97]"
                      style={
                        boom === "boom"
                          ? { animation: "lf-boom-shake .26s linear, lf-boom-blast .3s .26s cubic-bezier(0.4,0,0.2,1) both" }
                          : copyRun >= 10
                            ? { transform: `translate(${dodge.x}px, ${dodge.y}px)`, transition: "transform .18s cubic-bezier(0.34,1.56,0.64,1)", zIndex: 20 }
                            : undefined
                      }
                    >
                      {copyRun > 0 && (
                        <span
                          key={`shine-${copyRun}`}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/35"
                          style={{ animation: "lf-copy-shine .6s cubic-bezier(0.4,0,0.2,1) both" }}
                        />
                      )}
                      {discordCopied ? <CopiedMark key={`check-${copyRun}`} /> : <DiscordMark />}
                      <span
                        key={discordCopied ? `copied-${copyRun}` : "copy"}
                        className="flex-1 text-[15px] font-bold"
                        aria-live="polite"
                        style={copyRun ? { animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both" } : undefined}
                      >
                        {copyLabel}
                      </span>
                    </button>
                    </div>
                    )}
                    <div className="rounded-control border border-hair px-3.5 py-3">
                      <div className="text-[13px] text-dim">{t("discord")}</div>
                      <div className="tabular mt-1 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{player.discord}</div>
                    </div>
                  </div>
                ) : openToOffers ? (
                  <div className="rounded-control border border-hair bg-surface-2 p-3.5 text-[13px] leading-snug text-dim">
                    {t("noContact")}
                  </div>
                ) : (
                  <div className="rounded-control border border-hair bg-surface-2 p-3.5">
                    <div className="text-[15px] font-bold text-ink">{t("notTakingTitle")}</div>
                    <div className="mt-1.5 text-[13px] leading-snug text-dim">
                      {t("notTakingHint")}
                    </div>
                  </div>
                )}
              </section>
            )}

            {selfView && (
              <section className="rounded-card border border-accent-fill bg-surface p-5 shadow-card dark:shadow-card-dark">
                <div className="flex items-center gap-2">
                  <span className="rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-semibold text-accent">
                    {t("myProfile")}
                  </span>
                  <span className="text-sm text-dim">
                    {openToOffers ? t("offersOpen") : t("offersClosed")}
                  </span>
                </div>
                <div className="mt-3.5 grid gap-2.5">
                  <Link
                    href="/me/profile"
                    className="inline-flex h-10 items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-bold text-accent-fill-ink"
                  >
                    {t("editProfile")}
                  </Link>
                  <Toggle checked={openToOffers} onChange={(next) => void changeOffers(next)} label={t("offersToggle")} />
                </div>
                {offersError && <p className="mt-2 text-[13px] font-medium text-danger">{offersError}</p>}
                <p className="mt-3.5 text-[13px] leading-snug text-dim">
                  {t("offersToggleHint")}
                </p>
              </section>
            )}

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
              <h2 className="mb-3 text-[17px] font-bold text-ink">{t("statsTitle")}</h2>
              <div className="flex items-baseline gap-2.5 rounded-control bg-surface-2 p-3.5">
                <span className="tabular text-[26px] font-semibold text-ink">
                  {player.views.toLocaleString(locale === "en" ? "en-US" : "ko-KR")}
                </span>
                <span className="text-sm text-dim">{t("views")}</span>
                <span className="tabular ml-auto text-[13px] text-dim">{t("updated", { date: formatFullDay(player.updatedAt, locale) })}</span>
              </div>
              <p className="mt-3 text-[13px] leading-snug text-dim">
                {selfView
                  ? t("viewsSelf")
                  : t("viewsOther")}
              </p>
            </section>

            {matches.length > 0 && (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="mb-3 text-[17px] font-bold text-ink">{t("matchesTitle")}</h2>
                <div className="grid grid-cols-1 gap-2">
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
                            {L(d.label)}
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
                <h2 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{t("similarTitle")}</h2>
                <p className="mt-1.5 text-[15px] text-dim">
                  {t("similarSub", { game: L(player.gameTitle), pos: L(crumbPosition) })}
                </p>
              </div>
              <Link href={positionHref} className="ml-auto text-[15px] font-semibold text-accent">
                {t("more")}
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
                              {t("openBadge")}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-[13px] text-dim">
                          {p.kind === "STAFF" ? t("staffLine", { role: L(p.position), career: L(p.career) }) : `${positionWithSubs(p.position, p.subPositions, L, (list) => t("subsWrap", { list }))} · ${L(p.tier)}`}
                        </div>
                      </div>
                    </div>
                    <div className="mt-auto flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                          pro ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                        }`}
                      >
                        {L(pro ? "프로" : "아마추어")}
                      </span>
                      <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                        {L(p.region)}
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

/** 버튼이 터질 때 사방으로 튀는 조각 14개 — 버튼 가운데에서 바깥으로 (#204 이스터에그) */
function BoomBits() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const d = i % 2 ? 70 : 110;
        const style = {
          "--dx": `${Math.round(Math.cos(a) * d)}px`,
          "--dy": `${Math.round(Math.sin(a) * d * 0.6)}px`,
          animation: `lf-boom-bit .55s ${0.26 + (i % 3) * 0.02}s cubic-bezier(0.2,0.7,0.3,1) both`,
        } as CSSProperties;
        return (
          <span
            key={i}
            className={`absolute left-1/2 top-1/2 rounded-sm ${i % 3 === 0 ? "h-2 w-2 bg-ink" : "h-2.5 w-2.5 bg-accent-fill"}`}
            style={style}
          />
        );
      })}
    </span>
  );
}

/** 복사 뒤 체크 — 튀어나오며 선이 그려짐 (#204) */
function CopiedMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="flex-none"
      style={{ animation: "lf-copy-pop .38s cubic-bezier(0.34,1.56,0.64,1) both" }}
    >
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="24"
        style={{ animation: "lf-copy-check .3s .12s cubic-bezier(0.4,0,0.2,1) both" }}
      />
    </svg>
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
