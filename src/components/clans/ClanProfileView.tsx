"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { formatAgo } from "@/i18n/format";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { ApiError, USE_MOCK, cancelClanJoinRequest, decideClanJoinRequest, discordConnectUrl, leaveClan, linkDiscord, sendClanJoinRequest } from "@/lib/api";
import { agoLabel, dayLabel, inviteHref, ClanDivision, ClanMember, ClanProfile, ClanRole, ClanViewer, DivisionRecruit, divisionsOf, JoinRequest } from "@/lib/clans";
import { GAME_CONFIG } from "@/lib/games";
import { GameTitle } from "@/lib/types";
import { gameLogoOf } from "@/components/EntityAvatar";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { LinkText } from "@/components/LinkText";

type Tab = "members" | "matches" | "about";
const EASE = "cubic-bezier(0.4,0,0.2,1)";
const chip = (on: boolean) => (on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill");
const primary =
  "inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const ghost =
  "inline-flex h-[46px] items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const statCard = "rounded-card border border-hair px-4 py-3.5";
const statBg = { background: "color-mix(in srgb, var(--surface) 80%, transparent)" };

/** 디스코드 원형 로고 — 원본 PNG 모서리가 흰색이라 원으로 잘라 씁니다 */
function DiscordIcon({ size, ring = false }: { size: number; ring?: boolean }) {
  return (
    <span
      aria-hidden
      className="block flex-none rounded-full bg-[#5865F2] bg-cover bg-center bg-no-repeat"
      style={{ width: size, height: size, backgroundImage: "url(/brand/discord.png)", boxShadow: ring ? "0 0 0 2px rgba(255,255,255,.35)" : undefined }}
    />
  );
}

/** 클랜 로고(logo, lftall-api #118)가 있으면 꽉 채워서, 없으면 게임 로고 */
function Avatar({ game, logo, className }: { game: string; logo?: string; className: string }) {
  const src = logo || gameLogoOf(game);
  return (
    <span
      aria-hidden
      className={`block flex-none border border-hair bg-white bg-center bg-no-repeat ${className} ${logo ? "!bg-cover" : ""}`}
      style={{ backgroundImage: src ? `url(${src})` : undefined }}
    />
  );
}

export function ClanProfileView({
  clan,
  viewer,
  myRole,
  me,
}: {
  clan: ClanProfile;
  viewer: ClanViewer;
  /** 내 역할 — viewer "leader" 는 클랜장 · 운영진을 함께 뜻해서, 운영진 탈퇴 버튼 · 문구에 씁니다 */
  myRole?: ClanRole;
  /** 가입 신청 창을 채울 내 프로필 값 · 연결된 디스코드 아이디(없으면 미연결) */
  /** 내 프로필 — games 에 게임별 [포지션, 티어] 가 있으면 가입 신청에 미리 채웁니다 */
  me?: { position?: string; tier?: string; discord?: string; games?: Partial<Record<GameTitle, [string, string]>> };
}) {
  // 문구는 messages/*.json 의 "clan" (L-2b 영어 버전, #137). 게임 · 포지션 · 티어는 labels.ts
  const t = useTranslations("clan");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const num = (n: number) => n.toLocaleString(locale === "en" ? "en-US" : "ko-KR");
  const wl = (w: number, l: number) => t("record", { w, l });
  // ── 게임 팀 ── "ALL" 이면 클랜 전체
  const divisions = divisionsOf(clan);
  const recOf = (d: ClanDivision): DivisionRecruit =>
    d.recruit ??
    (d.game === clan.game
      ? { open: clan.recruiting.open, want: clan.recruiting.positions, minTier: clan.recruiting.minTier }
      : { open: false, want: [], minTier: GAME_CONFIG[d.game].defaultMinTier });
  const [team, setTeam] = useState<"ALL" | GameTitle>("ALL");
  const div = team === "ALL" ? null : divisions.find((d) => d.game === team) ?? null;
  const firstOpen = divisions.find((d) => recOf(d).open) ?? divisions[0];
  // 모집 중인 팀이 하나도 없으면 신청 버튼 대신 안내 (서버도 409 TEAM_NOT_RECRUITING)
  const anyOpen = divisions.some((d) => recOf(d).open);
  const [joinGame, setJoinGame] = useState<GameTitle>(firstOpen.game);
  const jdiv = divisions.find((d) => d.game === joinGame) ?? divisions[0];
  const jrec = recOf(jdiv);
  const positions = GAME_CONFIG[joinGame].positions;
  const tiers = GAME_CONFIG[joinGame].tiers;
  const myOf = (g: GameTitle): [string, string] =>
    me?.games?.[g] ?? (g === clan.game && me?.position && me?.tier ? [me.position, me.tier] : [GAME_CONFIG[g].positions[0], GAME_CONFIG[g].defaultMinTier]);
  const gamesOf = (m: ClanMember) => (m.games ? (Object.keys(m.games) as GameTitle[]) : [clan.game]);
  const ptOf = (m: ClanMember, g: GameTitle) => m.games?.[g] ?? [m.position, m.tier];
  // 대전 기록 — 서버는 팀마다 최근 20경기를 내려 줌, 팀을 고르면 그 팀 경기만
  const shownMatches = clan.matches.filter((m) => !div || (m.game ?? clan.game) === div.game);
  const asideDiv = div ?? firstOpen;
  const asideRec = recOf(asideDiv);
  const isLeader = viewer === "leader";
  const isMember = viewer === "member" || isLeader;
  // 클랜장은 탈퇴 대신 위임 · 해체 (서버도 409 LEADER_CANNOT_LEAVE)
  const canLeave = viewer === "member" || (isLeader && myRole === "STAFF");

  const [tab, setTab] = useState<Tab>("members");
  const [tick, setTick] = useState(0);
  const [pos, setPos] = useState<string>("ALL");
  const [members, setMembers] = useState<ClanMember[]>(clan.members);
  const [requests, setRequests] = useState<JoinRequest[]>(clan.requests ?? []);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [pending, setPending] = useState(!!clan.myRequestPending);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinPos, setJoinPos] = useState(() => myOf(firstOpen.game)[0]);
  const [joinTier, setJoinTier] = useState(() => myOf(firstOpen.game)[1]);
  const pickJoinGame = (g: GameTitle) => {
    setJoinGame(g);
    setJoinPos(myOf(g)[0]);
    setJoinTier(myOf(g)[1]);
  };
  const [joinMsg, setJoinMsg] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  // 디스코드 — 가입 신청에 필수. 창 안에서 연결하면 바로 이어서 신청합니다
  const [discord, setDiscord] = useState<string | null>(me?.discord ?? null);
  const [dcLinking, setDcLinking] = useState(false);
  const [dcJustLinked, setDcJustLinked] = useState(false);
  const [wide, setWide] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const toastT = useRef<ReturnType<typeof setTimeout>>();
  const rowT = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 1000);
    m();
    window.addEventListener("resize", m);
    return () => {
      window.removeEventListener("resize", m);
      clearTimeout(toastT.current);
      clearTimeout(rowT.current);
    };
  }, []);

  const say = (msg: string) => {
    clearTimeout(toastT.current);
    setToast(msg);
    toastT.current = setTimeout(() => setToast(null), 2400);
  };

  const tierAtLeast = (tier: string, g: GameTitle = joinGame, min = jrec.minTier) => GAME_CONFIG[g].tiers.indexOf(tier) >= GAME_CONFIG[g].tiers.indexOf(min);
  const teamMembers = useMemo(() => (div ? members.filter((m) => gamesOf(m).includes(div.game)) : members), [members, div]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => teamMembers.filter((m) => pos === "ALL" || (div && ptOf(m, div.game)[0] === pos)), [teamMembers, pos, div]); // eslint-disable-line react-hooks/exhaustive-deps
  const anim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`;
  const tierOk = tierAtLeast(joinTier);
  const posWanted = jrec.want.includes(joinPos);
  const msgOk = joinMsg.trim().length >= 10;

  const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

  const decide = async (r: JoinRequest, ok: boolean) => {
    try {
      await decideClanJoinRequest(null, clan.clanId, r.requestId, ok);
    } catch (e) {
      // 409 ALREADY_IN_CLAN_GAME · REQUEST_NOT_PENDING 등은 서버 문구 그대로
      say(errText(e, t("errDecide")));
      return;
    }
    setLeaving(r.requestId);
    clearTimeout(rowT.current);
    rowT.current = setTimeout(() => {
      setLeaving(null);
      setRequests((xs) => xs.filter((x) => x.requestId !== r.requestId));
      if (ok)
        setMembers((xs) => [
          ...xs,
          { playerId: r.playerId, nickname: r.nickname, role: "MEMBER", position: r.position, tier: r.tier, matches: 0, joinedAt: new Date().toISOString(), isNew: true, games: { [r.game ?? clan.game]: [r.position, r.tier] } },
        ]);
      say(ok ? t("toastAccepted", { name: r.nickname }) : t("toastRejected", { name: r.nickname }));
    }, 220);
  };

  // 실서비스: 새 창에서 discord.com/oauth2/authorize?scope=identify%20guilds.join → 콜백이 POST /api/me/discord
  //          창이 닫히면 GET /api/me 로 discord 를 다시 읽습니다.
  const connectDiscord = async () => {
    if (!USE_MOCK) {
      // 서버: 디스코드 승인 화면에 다녀오면 이 클랜 페이지로 돌아옵니다 (연결된 아이디는 페이지가 다시 읽음)
      window.location.assign(discordConnectUrl(`/clans/${clan.clanId}`));
      return;
    }
    setDcLinking(true);
    try {
      const { handle } = await linkDiscord(null);
      setDiscord(handle);
      setDcJustLinked(true);
    } catch {
      say(t("errDiscord"));
    } finally {
      setDcLinking(false);
    }
  };

  const send = async () => {
    if (!discord) return;
    if (!msgOk) {
      setTried(true);
      return;
    }
    setBusy(true);
    try {
      await sendClanJoinRequest(null, clan.clanId, { game: joinGame, position: joinPos, tier: joinTier, message: joinMsg.trim() });
      setJoinOpen(false);
      setPending(true);
      say(t("toastSent"));
    } catch (e) {
      // 409 ALREADY_IN_CLAN_GAME · JOIN_REQUEST_PENDING · TEAM_NOT_RECRUITING · DISCORD_NOT_LINKED 등
      say(errText(e, t("errSend")));
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    try {
      await cancelClanJoinRequest(null, clan.clanId);
    } catch (e) {
      say(errText(e, t("errCancel")));
      return;
    }
    setPending(false);
    say(t("toastCanceled"));
  };

  const leave = async () => {
    setBusy(true);
    try {
      await leaveClan(null, clan.clanId);
    } catch (e) {
      setBusy(false);
      setLeaveOpen(false);
      say(errText(e, t("errLeave")));
      return;
    }
    setLeaveOpen(false);
    say(t("toastLeft", { clan: `[${clan.tag}] ${clan.name}` }));
    // 보는 사람 · 상단 메뉴가 바뀌므로 새로 읽습니다 (목업은 그대로)
    if (!USE_MOCK) setTimeout(() => window.location.assign(localePath(`/clans/${clan.clanId}`, locale)), 900);
    else setBusy(false);
  };

  const ctaNote =
    viewer === "guest"
      ? t("noteGuest")
      : viewer === "org"
        ? t("noteOrg")
      : isLeader
        ? myRole === "STAFF" ? t("roleSTAFF") : t("roleLEADER")
        : isMember
          ? t("noteMember")
          : pending
            ? t("notePending")
            : anyOpen
              ? t("noteOpen", { n: divisions.filter((d) => recOf(d).open).length })
              : t("noteClosed");

  const pickTab = (v: Tab) => {
    if (v === tab) return;
    setTab(v);
    setTick((x) => x + 1);
  };

  return (
    <>
      {/* 머리말 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(45% 120% at 6% 0%, color-mix(in oklch, var(--accent-fill) 18%, transparent), transparent 70%), radial-gradient(35% 100% at 96% 100%, color-mix(in oklch, var(--accent-fill) 10%, transparent), transparent 70%)",
          }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-6 sm:px-6 sm:pt-8">
          <nav aria-label={t("crumbLabel")} className="flex gap-1.5 text-[13px] text-dim">
            <span>{t("crumbClan")}</span>
            <span aria-hidden>›</span>
            <span>
              {div ? `${L(div.game)} · ${div.server}` : t("crumbAll", { n: divisions.length })}
            </span>
          </nav>
          <div className="mt-4 flex flex-wrap items-start gap-4 sm:gap-5">
            <Avatar game={(div ?? divisions[0]).game} logo={clan.logoUrl} className="h-16 w-16 rounded-card bg-[length:70%] sm:h-24 sm:w-24 shadow-card dark:shadow-card-dark" />
            <div className="min-w-[200px] flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="tabular text-[17px] font-extrabold tracking-[.04em] text-dim">[{clan.tag}]</span>
                <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{clan.name}</h1>
                {clan.verified && <span className="rounded-badge bg-accent-soft px-[9px] py-[3px] text-[13px] font-bold text-accent">{t("verified")}</span>}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-semibold text-ink">{t("crumbClan")}</span>
                {divisions.map((d) => (
                  <span key={d.game} className="tabular inline-flex items-center gap-[5px] rounded-badge border border-hair py-px pl-[3px] pr-2 text-[13px] font-semibold text-dim">
                    <Avatar game={d.game} className="h-4 w-4 rounded bg-[length:78%]" />
                    {L(d.game)} · {d.server}
                  </span>
                ))}
                <span className="tabular rounded-badge border border-hair px-2 py-px text-[13px] font-semibold text-dim">{t("foundedBadge", { year: clan.foundedYear })}</span>
              </div>
              <p className="mt-3 max-w-[640px] text-[15px] leading-[1.65] text-ink [text-wrap:pretty]">
                <LinkText text={clan.intro} />
              </p>
            </div>

            <div className="grid w-full flex-none justify-items-start gap-2 sm:w-auto sm:min-w-[220px] sm:justify-items-end">
              {viewer === "guest" && (
                <Link
                  href={`/login?next=${encodeURIComponent(localePath(`/clans/${clan.clanId}`, locale))}`}
                  rel="nofollow" // 검색 봇이 /login?next=… 주소를 모으지 않게 (#172)
                  className={primary}
                  style={primaryShadow}
                >
                  {t("loginToJoin")}
                </Link>
              )}
              {viewer === "player" && !pending && !anyOpen && (
                <span className="inline-flex h-[46px] items-center rounded-control border border-hair px-4 text-[15px] font-extrabold text-dim">{t("notRecruiting")}</span>
              )}
              {viewer === "player" && !pending && anyOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setTried(false);
                    pickJoinGame((div && recOf(div).open ? div : firstOpen).game);
                    setJoinOpen(true);
                  }}
                  className={primary}
                  style={primaryShadow}
                >
                  {t("join")}
                </button>
              )}
              {viewer === "player" && pending && (
                <div className="flex items-center gap-2.5" style={{ animation: `lf-in-a .3s ${EASE} both` }}>
                  <span className="inline-flex h-[46px] items-center gap-2 rounded-control border border-accent-fill bg-accent-soft px-4 text-[15px] font-extrabold text-accent">
                    <span className="h-2 w-2 rounded-full bg-accent-fill" />
                    {t("pending")}
                  </span>
                  <button type="button" onClick={cancel} className="text-[13px] font-bold text-dim transition-colors duration-200 hover:text-danger">
                    {t("cancelRequest")}
                  </button>
                </div>
              )}
              {viewer === "member" && (
                <span className="inline-flex h-[46px] items-center rounded-control border border-hair px-4 text-[15px] font-extrabold text-ink">{t("roleMEMBER")}</span>
              )}
              {isLeader && (
                <Link href="/me/clan" className={`${primary} gap-2`}>
                  {t("manage")}
                  {requests.length > 0 && (
                    <span className="tabular rounded-full bg-accent-fill-ink px-[7px] py-px text-[13px] font-extrabold text-accent-fill">{requests.length}</span>
                  )}
                </Link>
              )}
              {canLeave && (
                <button type="button" onClick={() => setLeaveOpen(true)} className="text-[13px] font-bold text-dim transition-colors duration-200 hover:text-danger">
                  {t("leave")}
                </button>
              )}
              {viewer === "player" && !pending && !discord && (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                  <DiscordIcon size={16} />
                  {t("needDiscord")}
                </span>
              )}
              <span className="text-[13px] text-dim">{ctaNote}</span>
            </div>
          </div>

          {/* 팀 — 고르면 통계 · 클랜원 · 대전 기록 · 모집 카드가 그 팀으로 바뀝니다 */}
          <div className="mt-6 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-dim">{t("team")}</span>
            {(["ALL", ...divisions.map((d) => d.game)] as ("ALL" | GameTitle)[]).map((k) => {
              const on = team === k;
              const d = k === "ALL" ? null : divisions.find((x) => x.game === k)!;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (on) return;
                    setTeam(k);
                    setPos("ALL");
                    setTick((x) => x + 1);
                  }}
                  className={`inline-flex h-10 items-center gap-2 rounded-control border text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                    k === "ALL" ? "px-3.5" : "pl-1.5 pr-3"
                  } ${on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair text-ink"}`}
                  style={on ? undefined : statBg}
                >
                  {d && <Avatar game={d.game} className="h-7 w-7 rounded-md bg-[length:78%]" />}
                  {k === "ALL" ? t("all") : L(k)}
                  {d && recOf(d).open && <span aria-label={t("recruiting")} className="h-[7px] w-[7px] rounded-full bg-accent-fill" />}
                </button>
              );
            })}
          </div>

          <div key={`stats-${team}`} className="tabular mt-3 grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]" style={{ animation: anim }}>
            {(div
              ? [
                  { k: t("statRating"), v: num(div.rating), badge: div.league ? L(div.league) : undefined },
                  { k: t("statRank", { server: div.server }), v: div.rank ? String(div.rank.value) : "—", sub: div.rank ? ` / ${div.rank.of}` : "" },
                  { k: t("statWars"), v: wl(div.record?.w ?? 0, div.record?.l ?? 0) },
                  { k: t("statTeamMembers"), v: t("people", { n: teamMembers.length }) },
                ]
              : [
                  { k: t("statTeams"), v: String(divisions.length) },
                  { k: t("statMembers"), v: t("people", { n: members.length }) },
                  { k: t("statWars"), v: wl(divisions.reduce((a, d) => a + (d.record?.w ?? 0), 0), divisions.reduce((a, d) => a + (d.record?.l ?? 0), 0)), sub: ` ${t("allTeams")}` },
                  { k: t("statFounded"), v: String(clan.foundedYear) },
                ]
            ).map((x: { k: string; v: string; sub?: string; badge?: string }) => (
              <div key={x.k} className={statCard} style={statBg}>
                <div className="text-[13px] text-dim">{x.k}</div>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-[22px] font-extrabold tracking-[-0.02em] text-ink sm:text-[26px]">{x.v}</span>
                  {x.sub && <span className="text-[15px] font-semibold text-dim">{x.sub}</span>}
                  {x.badge && <span className="rounded-badge bg-accent-soft px-[7px] py-px text-[13px] font-extrabold text-accent">{x.badge}</span>}
                </div>
              </div>
            ))}
          </div>

          {!div && (
            <div className="mt-3 grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]" style={{ animation: anim }}>
              {divisions.map((d) => {
                const r = recOf(d);
                return (
                  <button
                    key={d.game}
                    type="button"
                    onClick={() => {
                      setTeam(d.game);
                      setPos("ALL");
                      setTick((x) => x + 1);
                    }}
                    className="grid gap-2.5 rounded-card border border-hair bg-bg px-4 py-3.5 text-left transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill"
                  >
                    <span className="flex items-center gap-2.5">
                      <Avatar game={d.game} className="h-10 w-10 rounded-control bg-[length:78%]" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px] font-extrabold text-ink">{t("teamName", { game: L(d.game) })}</span>
                        <span className="tabular block text-[13px] text-dim">
                          {t("teamSub", { server: d.server, lead: members.find((m) => m.playerId === d.leadId)?.nickname ?? "—" })}
                        </span>
                      </span>
                      <span className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-bold ${r.open ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>{r.open ? t("recruiting") : t("notRecruitingShort")}</span>
                    </span>
                    <span className="tabular flex flex-wrap items-baseline gap-x-3.5 gap-y-1.5 text-[13px] text-dim">
                      <span>
                        {t.rich("ratingRich", { rating: num(d.rating), b: (chunks) => <strong className="text-[15px] font-extrabold text-ink">{chunks}</strong> })}
                      </span>
                      <span className="rounded-badge bg-surface-2 px-1.5 font-bold text-ink">{L(d.league)}</span>
                      <span>
                        {wl(d.record?.w ?? 0, d.record?.l ?? 0)}
                      </span>
                      <span>{t("membersLine", { n: members.filter((m) => gamesOf(m).includes(d.game)).length })}</span>
                      <span className="ml-auto font-bold text-accent">{t("view")}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <main className={`mx-auto grid w-full max-w-[1280px] items-start gap-6 px-4 pb-24 pt-6 sm:px-6 ${wide ? "grid-cols-[minmax(0,1fr)_320px]" : "grid-cols-1"}`}>
        <div className="grid min-w-0 gap-4">
          <div role="tablist" className="relative flex gap-5 border-b border-hair sm:gap-6">
            {(
              [
                ["members", t("tabMembers"), teamMembers.length],
                ["matches", t("tabMatches"), div ? (div.record?.w ?? 0) + (div.record?.l ?? 0) : clan.record.w + clan.record.l],
                ["about", t("tabAbout"), null],
              ] as const
            ).map(([v, label, count]) => {
              const on = tab === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => pickTab(v)}
                  className={`relative inline-flex items-center gap-2 pb-3 text-[17px] tracking-[-0.01em] transition-colors duration-200 ease-lfall ${
                    on ? "font-bold text-ink" : "font-medium text-dim hover:text-ink"
                  }`}
                >
                  {label}
                  {count !== null && (
                    <span className={`tabular rounded-badge px-[7px] py-0.5 text-[13px] font-semibold ${on ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>{count}</span>
                  )}
                  <span
                    aria-hidden
                    className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-accent-fill transition-transform duration-[280ms] ease-lfall"
                    style={{ transform: on ? "scaleX(1)" : "scaleX(0)" }}
                  />
                </button>
              );
            })}
          </div>

          <div key={`${tab}-${tick}`} className="grid gap-4" style={{ animation: anim }}>
            {tab === "members" && (
              <>
                {isLeader && requests.length > 0 && (
                  <section
                    className="rounded-card border border-accent-fill p-4 sm:p-[18px] shadow-[0_0_0_3px_var(--accent-soft)]"
                    style={{ background: "color-mix(in srgb, var(--accent-fill) 4%, var(--bg))" }}
                  >
                    <div className="mb-3 flex flex-wrap items-baseline gap-2">
                      <h2 className="text-[17px] font-extrabold text-ink">{t("requestsTitle")}</h2>
                      <span className="tabular text-[13px] font-bold text-accent">{t("requestsWaiting", { n: requests.length })}</span>
                      <span className="ml-auto text-[13px] text-dim">{t("requestsHint")}</span>
                    </div>
                    <div className="grid gap-2">
                      {requests.map((r) => {
                        const rg = r.game ?? clan.game;
                        const rd = divisions.find((d) => d.game === rg) ?? divisions[0];
                        const ok = tierAtLeast(r.tier, rg, recOf(rd).minTier);
                        return (
                          <div
                            key={r.requestId}
                            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-control border border-hair bg-bg px-3.5 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
                            style={{ animation: leaving === r.requestId ? `lf-row-out .22s ${EASE} forwards` : `lf-in-a .3s ${EASE} both` }}
                          >
                            <Avatar game={rg} className="h-10 w-10 rounded-full bg-[length:72%]" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link href={`/players/${r.playerId}`} className="text-[15px] font-bold text-ink hover:text-accent">
                                  {r.nickname}
                                </Link>
                                <span className="rounded-badge border border-hair px-[7px] py-px text-[13px] font-semibold text-dim">{t("teamName", { game: L(rg) })}</span>
                                <span className="rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-semibold text-ink">{L(r.position)}</span>
                                <span className={`tabular rounded-badge px-[7px] py-px text-[13px] font-bold ${ok ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}>{L(r.tier)}</span>
                                <span className="tabular text-[13px] text-dim">{locale === "ko" ? agoLabel(r.when) : formatAgo(r.when, locale)}</span>
                              </div>
                              <p className="mt-1 truncate text-[13px] text-ink">&ldquo;{r.message}&rdquo;</p>
                            </div>
                            <div className="col-span-2 flex justify-end gap-1.5 sm:col-span-1">
                              <button
                                type="button"
                                disabled={!!leaving}
                                onClick={() => decide(r, false)}
                                className="inline-flex h-[34px] items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-danger hover:text-danger"
                              >
                                {t("reject")}
                              </button>
                              <button
                                type="button"
                                disabled={!!leaving}
                                onClick={() => decide(r, true)}
                                className="inline-flex h-[34px] items-center rounded-control bg-accent-fill px-3.5 text-[13px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                              >
                                {t("approve")}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {div && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {["ALL", ...GAME_CONFIG[div.game].positions].map((v) => {
                    const on = pos === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          if (!on) {
                            setPos(v);
                            setTick((x) => x + 1);
                          }
                        }}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(on)}`}
                      >
                        {v === "ALL" ? t("all") : L(v)}
                        <span className="tabular font-bold opacity-80">{teamMembers.filter((m) => v === "ALL" || ptOf(m, div.game)[0] === v).length}</span>
                      </button>
                    );
                  })}
                </div>
                )}

                {(["LEADER", "STAFF", "MEMBER"] as ClanRole[]).map((role) => {
                  const list = filtered.filter((m) => m.role === role);
                  if (!list.length) return null;
                  return (
                    <section key={role} className="grid gap-2">
                      <div className="flex items-baseline gap-2">
                        <h3 className="text-[15px] font-extrabold text-ink">{t(`role${role}`)}</h3>
                        <span className="tabular text-[13px] text-dim">{list.length}</span>
                      </div>
                      <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))]">
                        {list.map((m, i) => (
                          <Link
                            key={m.playerId}
                            href={`/players/${m.playerId}`}
                            className="flex min-w-0 items-center gap-3 rounded-card border border-hair bg-surface px-3.5 py-3 transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill"
                            style={{ animation: anim, animationDelay: `${Math.min(i, 8) * 30}ms` }}
                          >
                            <Avatar game={div?.game ?? gamesOf(m)[0]} className="h-10 w-10 rounded-full bg-[length:72%]" />
                            <span className="min-w-0 flex-1">
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="min-w-0 truncate text-[15px] font-bold text-ink">{m.nickname}</span>
                                {m.isNew && <span className="flex-none rounded-badge bg-accent-fill px-1.5 text-[13px] font-extrabold text-accent-fill-ink">NEW</span>}
                              </span>
                              <span className="tabular mt-0.5 block text-[13px] text-dim">{div ? ptOf(m, div.game).map((x) => L(x)).join(" · ") : gamesOf(m).map((x) => L(x)).join(" · ")}</span>
                            </span>
                            <span className="tabular flex-none text-[13px] text-dim">{t("matchesCount", { n: m.matches })}</span>
                          </Link>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </>
            )}

            {tab === "matches" && shownMatches.length === 0 && (
              <div className="rounded-card border border-dashed border-hair px-4 py-9 text-center">
                <div className="text-[17px] font-extrabold text-ink">{t("noMatches")}</div>
                <p className="mt-1.5 text-[15px] text-dim">{div ? t("noMatchesHintTeam", { game: L(div.game) }) : t("noMatchesHint")}</p>
              </div>
            )}
            {tab === "matches" && shownMatches.length > 0 && (
              <>
                <div className="overflow-hidden rounded-card border border-hair bg-surface">
                  {shownMatches.map((x, i) => {
                    const w = x.result === "W";
                    // 전체 보기에서 팀이 여럿이면 어느 팀 경기인지 같이 보여 줌
                    const sub = [dayLabel(x.date), !div && divisions.length > 1 ? L(x.game ?? clan.game) : null, x.note].filter(Boolean).join(" · ");
                    return (
                      <div
                        key={x.matchId}
                        className={`grid grid-cols-[44px_minmax(0,1fr)_auto_auto] items-center gap-2.5 px-3 py-3.5 sm:gap-3.5 sm:px-4 ${i ? "border-t border-hair" : ""}`}
                        style={{ animation: `lf-in-a .3s ${EASE} both`, animationDelay: `${i * 40}ms` }}
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-control text-[15px] font-extrabold ${w ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}
                        >
                          {w ? t("win") : t("loss")}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[13px] text-dim">vs</span>
                            <span className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{x.opponent.tag}]</span>
                            <span className="text-[15px] font-bold text-ink">{x.opponent.name}</span>
                            <span className="rounded-badge border border-hair px-1.5 text-[13px] font-semibold text-dim">{L(x.kind)}</span>
                          </div>
                          <div className="tabular mt-0.5 text-[13px] text-dim">{sub}</div>
                        </div>
                        <span className="tabular text-[17px] font-extrabold text-ink">{x.score}</span>
                        <span className={`tabular min-w-[52px] text-right text-[15px] font-extrabold ${w ? "text-accent" : "text-danger"}`}>
                          {x.ratingDelta > 0 ? `+${x.ratingDelta}` : x.ratingDelta < 0 ? `−${Math.abs(x.ratingDelta)}` : "0"}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[13px] text-dim">{t("matchesNote")}</p>
              </>
            )}

            {tab === "about" && (
              <section className="grid gap-3.5 rounded-card border border-hair bg-surface p-4 sm:p-[22px]">
                <p className="whitespace-pre-line text-[17px] leading-[1.8] text-ink [text-wrap:pretty]">
                  <LinkText text={clan.about} />
                </p>
                <dl className="grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
                  {(
                    [
                      ["schedule", clan.schedule, false],
                      ["voice", clan.voice, false],
                      ["leader", clan.leaderName, false],
                      ["discord", isMember ? clan.discordInvite || t("noInvite") : t("discordAfterJoin"), isMember && !!clan.discordInvite],
                    ] as const
                  ).map(([k, v, hl]) => (
                    <div key={k} className="flex gap-3 border-b border-hair py-3">
                      <dt className="w-[84px] flex-none text-[13px] text-dim">{t(`about_${k}`)}</dt>
                      <dd className={`min-w-0 break-all text-[15px] font-semibold ${hl ? "text-accent" : k === "discord" ? "text-dim" : "text-ink"}`}>
                        {k === "discord" && hl ? (
                          <a href={inviteHref(v)} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                            {v}
                          </a>
                        ) : (
                          v
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>
        </div>

        {/* 모집 카드 */}
        <aside className={`grid gap-3 ${wide ? "sticky top-[88px]" : ""}`}>
          <section className="grid gap-3.5 rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
            <div className="flex items-center gap-2">
              <h2 className="text-[17px] font-extrabold text-ink">{t("asideTitle", { game: L(asideDiv.game) })}</h2>
              <span className={`ml-auto rounded-badge px-2 py-0.5 text-[13px] font-bold ${asideRec.open ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>
                {asideRec.open ? t("recruiting") : t("notRecruitingShort")}
              </span>
            </div>
            <dl className="grid gap-2.5">
              <div className="grid gap-1.5">
                <dt className="text-[13px] text-dim">{t("wantPositions")}</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {asideRec.want.map((p) => (
                    <span key={p} className="rounded-badge bg-surface-2 px-[9px] py-0.5 text-[13px] font-bold text-ink">
                      {L(p)}
                    </span>
                  ))}
                </dd>
              </div>
              {(
                [
                  [t("minTier"), L(asideRec.minTier)],
                  [t("joinMethod"), t("joinMethodValue")],
                  [t("response"), clan.recruiting.response],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-[72px] flex-none text-[13px] text-dim">{k}</dt>
                  <dd className="text-[15px] font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            {clan.recruiting.postingId && (
              <Link
                href={`/clans/recruit/${clan.recruiting.postingId}`}
                className="inline-flex h-10 items-center justify-center rounded-control border border-hair text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
              >
                {t("viewRecruit")}
              </Link>
            )}
          </section>
          <p className="px-1 text-[13px] leading-relaxed text-dim">
            {t("oneClanRule")}
          </p>
        </aside>
      </main>

      {joinOpen && (
        <Dialog onClose={() => setJoinOpen(false)} maxWidth={520} label={t("join")}>
          <h2 className="text-[17px] font-extrabold text-ink">
            {t("dialogTitle", { clan: `[${clan.tag}] ${clan.name}` })}
          </h2>
          <p className="mt-1.5 text-[13px] text-dim">{t("dialogSub", { game: L(joinGame) })}</p>

          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">{t("pickTeam")}</span>
          <div className="grid gap-1.5">
            {divisions.map((d) => {
              const r = recOf(d);
              const on = joinGame === d.game;
              return (
                <button
                  key={d.game}
                  type="button"
                  aria-pressed={on}
                  disabled={!r.open}
                  onClick={() => !on && pickJoinGame(d.game)}
                  className={`flex items-center gap-2.5 rounded-control border px-3 py-2.5 text-left transition-[border-color,background-color] duration-200 ease-lfall disabled:cursor-not-allowed disabled:opacity-45 ${
                    on ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface"
                  }`}
                >
                  <Avatar game={d.game} className="h-8 w-8 rounded-md bg-[length:78%]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-ink">{t("teamName", { game: L(d.game) })}</span>
                    <span className="tabular block text-[13px] text-dim">{r.open ? t("teamOpenLine", { want: r.want.map((x) => L(x)).join(" · "), tier: L(r.minTier) }) : t("notRecruiting")}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {!discord && !dcLinking && (
            <div
              className="mt-4 grid gap-3 rounded-card border border-[#5865F2] p-4"
              style={{ background: "color-mix(in srgb, #5865F2 7%, var(--bg))", animation: `lf-in-a .3s ${EASE} both` }}
            >
              <div className="flex items-start gap-3">
                <DiscordIcon size={36} />
                <div className="min-w-0">
                  <strong className="block text-[15px] font-extrabold text-ink">{t("dcNeedTitle")}</strong>
                  <span className="mt-1 block text-[13px] leading-relaxed text-ink">
                    {t("dcNeedBody")}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={connectDiscord}
                  className="inline-flex h-[42px] items-center gap-2 rounded-control bg-[#5865F2] px-[18px] text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-110"
                >
                  <DiscordIcon size={22} ring />
                  {t("dcConnect")}
                </button>
                <span className="text-[13px] text-dim">{t("dcConnectHint")}</span>
              </div>
            </div>
          )}
          {dcLinking && (
            <div className="mt-4 flex items-center gap-3 rounded-card border border-hair bg-surface p-4">
              <span aria-hidden className="block h-5 w-5 flex-none animate-spin rounded-full border-2 border-hair border-t-[#5865F2]" />
              <span className="text-[15px] font-semibold text-ink">{t("dcWaiting")}</span>
            </div>
          )}
          {discord && (
            <div
              className="mt-4 flex items-center gap-2.5 rounded-control bg-surface-2 px-3.5 py-2.5"
              style={dcJustLinked ? { animation: `lf-in-a .3s ${EASE} both` } : undefined}
            >
              <DiscordIcon size={24} />
              <span className="tabular min-w-0 flex-1 truncate text-[13px] text-ink">
                {t.rich("dcInviteTo", { id: discord, b: (chunks) => <strong className="font-extrabold">{chunks}</strong> })}
              </span>
              {dcJustLinked && <span className="flex-none text-[13px] font-extrabold text-accent">{t("dcLinked")}</span>}
            </div>
          )}

          {/* 디스코드를 연결하기 전에는 입력을 잠가 둡니다 */}
          <div aria-disabled={!discord} className={`transition-opacity duration-[250ms] ease-lfall ${discord ? "" : "pointer-events-none opacity-40"}`}>

          <span className="mb-1.5 mt-[18px] block text-[13px] font-semibold text-dim">{t("position")}</span>
          <div className="flex flex-wrap gap-1.5">
            {positions.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={joinPos === p}
                onClick={() => setJoinPos(p)}
                className={`inline-flex h-[38px] items-center gap-1.5 rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(joinPos === p)}`}
              >
                {L(p)}
                {clan.recruiting.positions.includes(p) && <span className="text-[13px] font-bold text-accent">{t("recruiting")}</span>}
              </button>
            ))}
          </div>

          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">{t("currentTier")}</span>
          <div className="flex flex-wrap gap-1.5">
            {tiers.map((tier) => (
              <button
                key={tier}
                type="button"
                aria-pressed={joinTier === tier}
                onClick={() => setJoinTier(tier)}
                className={`inline-flex h-[34px] items-center rounded-control border px-[11px] text-[13px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(joinTier === tier)}`}
              >
                {L(tier)}
              </button>
            ))}
          </div>

          <div className={`mt-3.5 flex items-start gap-2.5 rounded-control px-3.5 py-[11px] ${tierOk && posWanted ? "bg-accent-soft" : "bg-surface-2"}`}>
            <span className={`flex-none text-[15px] font-extrabold ${tierOk && posWanted ? "text-accent" : "text-ink"}`}>{tierOk && posWanted ? "✓" : "!"}</span>
            <span className="text-[13px] leading-relaxed text-ink">
              {!tierOk
                ? t("warnTier", { tier: L(clan.recruiting.minTier) })
                : !posWanted
                  ? t("warnPosition", { pos: L(joinPos) })
                  : t("fitOk")}
            </span>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">{t("message")}</span>
              <span className="tabular ml-auto text-[13px] text-dim">{joinMsg.length} / 200</span>
            </span>
            <textarea
              value={joinMsg}
              onChange={(e) => setJoinMsg(e.target.value.slice(0, 200))}
              rows={4}
              maxLength={200}
              placeholder={t("messagePlaceholder")}
              className={`block w-full resize-y rounded-control border bg-surface p-3 text-[15px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)] ${
                tried && !msgOk ? "border-danger" : "border-hair"
              }`}
            />
          </label>
          {tried && !msgOk && <p className="mt-1.5 text-[13px] font-semibold text-danger">{t("messageTooShort")}</p>}

          <p className="mt-3.5 flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-[1.55] text-ink">
            <span aria-hidden className="block h-[18px] w-[18px] flex-none rounded-[5px] bg-white bg-[length:80%] bg-center bg-no-repeat" style={{ backgroundImage: "url(/brand/discord.png)" }} />
            <span>
              {t.rich("dcVisible", { b: (chunks) => <strong>{chunks}</strong> })}
            </span>
          </p>
          <div className="mt-3.5 grid gap-1 text-[13px] leading-relaxed text-dim">
            <span>· {t("after1")}</span>
            <span>· {t("after2")}</span>
          </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy || !discord}
              onClick={send}
              className={`${primary} disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100`}
              style={primaryShadow}
            >
              {busy ? t("sending") : t("send")}
            </button>
            <button type="button" onClick={() => setJoinOpen(false)} className={ghost}>
              {t("cancel")}
            </button>
          </div>
        </Dialog>
      )}

      {leaveOpen && (
        <Dialog onClose={() => !busy && setLeaveOpen(false)} maxWidth={440} label={t("leave")}>
          <h2 className="text-[17px] font-extrabold text-ink">
            {t("leaveTitle", { clan: `[${clan.tag}] ${clan.name}` })}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink">
            {t("leaveBody")}
          </p>
          <p className="mt-1.5 text-[13px] text-dim">{t("leaveHint")}</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={leave}
              className="inline-flex h-[46px] items-center rounded-control bg-danger px-[22px] text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busy ? t("processing") : t("leaveConfirm")}
            </button>
            <button type="button" disabled={busy} onClick={() => setLeaveOpen(false)} className={ghost}>
              {t("cancel")}
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </>
  );
}
