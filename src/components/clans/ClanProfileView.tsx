"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, USE_MOCK, cancelClanJoinRequest, decideClanJoinRequest, discordConnectUrl, leaveClan, linkDiscord, sendClanJoinRequest } from "@/lib/api";
import { agoLabel, CLAN_ROLE_LABEL, dayLabel, inviteHref, ClanDivision, ClanMember, ClanProfile, ClanRole, ClanViewer, DivisionRecruit, divisionsOf, JoinRequest } from "@/lib/clans";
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

  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2400);
  };

  const tierAtLeast = (t: string, g: GameTitle = joinGame, min = jrec.minTier) => GAME_CONFIG[g].tiers.indexOf(t) >= GAME_CONFIG[g].tiers.indexOf(min);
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
      say(errText(e, "처리하지 못했어요. 잠시 후 다시 시도해 주세요"));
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
      say(ok ? `${r.nickname}님을 클랜원으로 받았어요 · 디스코드 초대 링크를 보냈어요` : `${r.nickname}님의 신청을 거절했어요`);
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
      say("디스코드를 연결하지 못했어요. 다시 시도해 주세요");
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
      say("가입 신청을 보냈어요 · 클랜장이 확인하면 알려드릴게요");
    } catch (e) {
      // 409 ALREADY_IN_CLAN_GAME · JOIN_REQUEST_PENDING · TEAM_NOT_RECRUITING · DISCORD_NOT_LINKED 등
      say(errText(e, "신청을 보내지 못했어요. 이미 다른 클랜에 있거나 대기 중인 신청이 있는지 확인해 주세요"));
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    try {
      await cancelClanJoinRequest(null, clan.clanId);
    } catch (e) {
      say(errText(e, "신청을 취소하지 못했어요. 잠시 후 다시 시도해 주세요"));
      return;
    }
    setPending(false);
    say("가입 신청을 취소했어요");
  };

  const leave = async () => {
    setBusy(true);
    try {
      await leaveClan(null, clan.clanId);
    } catch (e) {
      setBusy(false);
      setLeaveOpen(false);
      say(errText(e, "탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요"));
      return;
    }
    setLeaveOpen(false);
    say(`[${clan.tag}] ${clan.name}에서 탈퇴했어요`);
    // 보는 사람 · 상단 메뉴가 바뀌므로 새로 읽습니다 (목업은 그대로)
    if (!USE_MOCK) setTimeout(() => window.location.assign(`/clans/${clan.clanId}`), 900);
    else setBusy(false);
  };

  const ctaNote =
    viewer === "guest"
      ? "선수 프로필이 있어야 신청할 수 있어요"
      : viewer === "org"
        ? "선수 계정만 클랜에 가입할 수 있어요"
      : isLeader
        ? myRole === "STAFF" ? "운영진" : "클랜장"
        : isMember
          ? "디스코드 · 내전 일정은 클랜 관리에서"
          : pending
            ? "클랜장이 확인하면 알림으로 알려드려요"
            : anyOpen
              ? `모집 중 팀 ${divisions.filter((d) => recOf(d).open).length}개 · 팀을 골라 신청해요`
              : "클랜이 모집을 열면 신청할 수 있어요";

  const pickTab = (v: Tab) => {
    if (v === tab) return;
    setTab(v);
    setTick((t) => t + 1);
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
          <nav aria-label="경로" className="flex gap-1.5 text-[13px] text-dim">
            <span>클랜</span>
            <span aria-hidden>›</span>
            <span>
              {div ? `${div.game} · ${div.server}` : `종합 · 게임 ${divisions.length}개`}
            </span>
          </nav>
          <div className="mt-4 flex flex-wrap items-start gap-4 sm:gap-5">
            <Avatar game={(div ?? divisions[0]).game} logo={clan.logoUrl} className="h-16 w-16 rounded-card bg-[length:70%] sm:h-24 sm:w-24 shadow-card dark:shadow-card-dark" />
            <div className="min-w-[200px] flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="tabular text-[17px] font-extrabold tracking-[.04em] text-dim">[{clan.tag}]</span>
                <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{clan.name}</h1>
                {clan.verified && <span className="rounded-badge bg-accent-soft px-[9px] py-[3px] text-[13px] font-bold text-accent">인증 클랜</span>}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-semibold text-ink">클랜</span>
                {divisions.map((d) => (
                  <span key={d.game} className="tabular inline-flex items-center gap-[5px] rounded-badge border border-hair py-px pl-[3px] pr-2 text-[13px] font-semibold text-dim">
                    <Avatar game={d.game} className="h-4 w-4 rounded bg-[length:78%]" />
                    {d.game} · {d.server}
                  </span>
                ))}
                <span className="tabular rounded-badge border border-hair px-2 py-px text-[13px] font-semibold text-dim">{clan.foundedYear}년 창단</span>
              </div>
              <p className="mt-3 max-w-[640px] text-[15px] leading-[1.65] text-ink [text-wrap:pretty]">
                <LinkText text={clan.intro} />
              </p>
            </div>

            <div className="grid w-full flex-none justify-items-start gap-2 sm:w-auto sm:min-w-[220px] sm:justify-items-end">
              {viewer === "guest" && (
                <Link href={`/login?next=${encodeURIComponent(`/clans/${clan.clanId}`)}`} className={primary} style={primaryShadow}>
                  로그인하고 가입 신청
                </Link>
              )}
              {viewer === "player" && !pending && !anyOpen && (
                <span className="inline-flex h-[46px] items-center rounded-control border border-hair px-4 text-[15px] font-extrabold text-dim">지금은 모집하지 않아요</span>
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
                  가입 신청
                </button>
              )}
              {viewer === "player" && pending && (
                <div className="flex items-center gap-2.5" style={{ animation: `lf-in-a .3s ${EASE} both` }}>
                  <span className="inline-flex h-[46px] items-center gap-2 rounded-control border border-accent-fill bg-accent-soft px-4 text-[15px] font-extrabold text-accent">
                    <span className="h-2 w-2 rounded-full bg-accent-fill" />
                    가입 신청 대기 중
                  </span>
                  <button type="button" onClick={cancel} className="text-[13px] font-bold text-dim transition-colors duration-200 hover:text-danger">
                    신청 취소
                  </button>
                </div>
              )}
              {viewer === "member" && (
                <span className="inline-flex h-[46px] items-center rounded-control border border-hair px-4 text-[15px] font-extrabold text-ink">클랜원</span>
              )}
              {isLeader && (
                <Link href="/me/clan" className={`${primary} gap-2`}>
                  클랜 관리
                  {requests.length > 0 && (
                    <span className="tabular rounded-full bg-accent-fill-ink px-[7px] py-px text-[13px] font-extrabold text-accent-fill">{requests.length}</span>
                  )}
                </Link>
              )}
              {canLeave && (
                <button type="button" onClick={() => setLeaveOpen(true)} className="text-[13px] font-bold text-dim transition-colors duration-200 hover:text-danger">
                  클랜 탈퇴
                </button>
              )}
              {viewer === "player" && !pending && !discord && (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                  <DiscordIcon size={16} />
                  디스코드 연결이 필요해요
                </span>
              )}
              <span className="text-[13px] text-dim">{ctaNote}</span>
            </div>
          </div>

          {/* 팀 — 고르면 통계 · 클랜원 · 대전 기록 · 모집 카드가 그 팀으로 바뀝니다 */}
          <div className="mt-6 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-dim">팀</span>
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
                    setTick((t) => t + 1);
                  }}
                  className={`inline-flex h-10 items-center gap-2 rounded-control border text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                    k === "ALL" ? "px-3.5" : "pl-1.5 pr-3"
                  } ${on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair text-ink"}`}
                  style={on ? undefined : statBg}
                >
                  {d && <Avatar game={d.game} className="h-7 w-7 rounded-md bg-[length:78%]" />}
                  {k === "ALL" ? "전체" : k}
                  {d && recOf(d).open && <span aria-label="모집 중" className="h-[7px] w-[7px] rounded-full bg-accent-fill" />}
                </button>
              );
            })}
          </div>

          <div key={`stats-${team}`} className="tabular mt-3 grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]" style={{ animation: anim }}>
            {(div
              ? [
                  { k: "레이팅", v: div.rating.toLocaleString("ko-KR"), badge: div.league ?? undefined },
                  { k: `${div.server} 순위`, v: div.rank ? String(div.rank.value) : "—", sub: div.rank ? ` / ${div.rank.of}` : "" },
                  { k: "클랜대전", v: `${div.record?.w ?? 0}승 ${div.record?.l ?? 0}패` },
                  { k: "팀 클랜원", v: `${teamMembers.length}명` },
                ]
              : [
                  { k: "게임 팀", v: `${divisions.length}개` },
                  { k: "클랜원", v: `${members.length}명` },
                  { k: "클랜대전", v: `${divisions.reduce((a, d) => a + (d.record?.w ?? 0), 0)}승 ${divisions.reduce((a, d) => a + (d.record?.l ?? 0), 0)}패`, sub: " 전 팀" },
                  { k: "창단", v: `${clan.foundedYear}년` },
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
                      setTick((t) => t + 1);
                    }}
                    className="grid gap-2.5 rounded-card border border-hair bg-bg px-4 py-3.5 text-left transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill"
                  >
                    <span className="flex items-center gap-2.5">
                      <Avatar game={d.game} className="h-10 w-10 rounded-control bg-[length:78%]" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px] font-extrabold text-ink">{d.game} 팀</span>
                        <span className="tabular block text-[13px] text-dim">
                          {d.server} 서버 · 팀장 {members.find((m) => m.playerId === d.leadId)?.nickname ?? "—"}
                        </span>
                      </span>
                      <span className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-bold ${r.open ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>{r.open ? "모집 중" : "모집 안 함"}</span>
                    </span>
                    <span className="tabular flex flex-wrap items-baseline gap-x-3.5 gap-y-1.5 text-[13px] text-dim">
                      <span>
                        레이팅 <strong className="text-[15px] font-extrabold text-ink">{d.rating.toLocaleString("ko-KR")}</strong>
                      </span>
                      <span className="rounded-badge bg-surface-2 px-1.5 font-bold text-ink">{d.league}</span>
                      <span>
                        {d.record?.w ?? 0}승 {d.record?.l ?? 0}패
                      </span>
                      <span>클랜원 {members.filter((m) => gamesOf(m).includes(d.game)).length}명</span>
                      <span className="ml-auto font-bold text-accent">보기 →</span>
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
                ["members", "클랜원", teamMembers.length],
                ["matches", "대전 기록", div ? (div.record?.w ?? 0) + (div.record?.l ?? 0) : clan.record.w + clan.record.l],
                ["about", "소개", null],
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
                      <h2 className="text-[17px] font-extrabold text-ink">가입 신청</h2>
                      <span className="tabular text-[13px] font-bold text-accent">{requests.length}건 대기</span>
                      <span className="ml-auto text-[13px] text-dim">클랜장·운영진에게만 보여요 · 승인하면 디스코드 초대 링크가 DM으로 가요</span>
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
                                <span className="rounded-badge border border-hair px-[7px] py-px text-[13px] font-semibold text-dim">{rg} 팀</span>
                                <span className="rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-semibold text-ink">{r.position}</span>
                                <span className={`tabular rounded-badge px-[7px] py-px text-[13px] font-bold ${ok ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}>{r.tier}</span>
                                <span className="tabular text-[13px] text-dim">{agoLabel(r.when)}</span>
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
                                거절
                              </button>
                              <button
                                type="button"
                                disabled={!!leaving}
                                onClick={() => decide(r, true)}
                                className="inline-flex h-[34px] items-center rounded-control bg-accent-fill px-3.5 text-[13px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                              >
                                승인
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
                            setTick((t) => t + 1);
                          }
                        }}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(on)}`}
                      >
                        {v === "ALL" ? "전체" : v}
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
                        <h3 className="text-[15px] font-extrabold text-ink">{CLAN_ROLE_LABEL[role]}</h3>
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
                              <span className="tabular mt-0.5 block text-[13px] text-dim">{div ? ptOf(m, div.game).join(" · ") : gamesOf(m).join(" · ")}</span>
                            </span>
                            <span className="tabular flex-none text-[13px] text-dim">{m.matches}전</span>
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
                <div className="text-[17px] font-extrabold text-ink">아직 대전 기록이 없어요</div>
                <p className="mt-1.5 text-[15px] text-dim">{div ? `${div.game} 팀은 ` : ""}첫 클랜대전을 치르면 기록이 쌓여요.</p>
              </div>
            )}
            {tab === "matches" && shownMatches.length > 0 && (
              <>
                <div className="overflow-hidden rounded-card border border-hair bg-surface">
                  {shownMatches.map((x, i) => {
                    const w = x.result === "W";
                    // 전체 보기에서 팀이 여럿이면 어느 팀 경기인지 같이 보여 줌
                    const sub = [dayLabel(x.date), !div && divisions.length > 1 ? x.game ?? clan.game : null, x.note].filter(Boolean).join(" · ");
                    return (
                      <div
                        key={x.matchId}
                        className={`grid grid-cols-[44px_minmax(0,1fr)_auto_auto] items-center gap-2.5 px-3 py-3.5 sm:gap-3.5 sm:px-4 ${i ? "border-t border-hair" : ""}`}
                        style={{ animation: `lf-in-a .3s ${EASE} both`, animationDelay: `${i * 40}ms` }}
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-control text-[15px] font-extrabold ${w ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}
                        >
                          {w ? "승" : "패"}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[13px] text-dim">vs</span>
                            <span className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{x.opponent.tag}]</span>
                            <span className="text-[15px] font-bold text-ink">{x.opponent.name}</span>
                            <span className="rounded-badge border border-hair px-1.5 text-[13px] font-semibold text-dim">{x.kind}</span>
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
                <p className="text-[13px] text-dim">양쪽 클랜장이 입력한 결과가 같을 때만 기록돼요. 레이팅은 상대 레이팅에 따라 오르내립니다(Elo).</p>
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
                      ["정기 활동", clan.schedule, false],
                      ["음성 채널", clan.voice, false],
                      ["클랜장", clan.leaderName, false],
                      ["디스코드", isMember ? clan.discordInvite || "클랜장이 아직 초대 링크를 등록하지 않았어요" : "가입하면 보여요", isMember && !!clan.discordInvite],
                    ] as const
                  ).map(([k, v, hl]) => (
                    <div key={k} className="flex gap-3 border-b border-hair py-3">
                      <dt className="w-[84px] flex-none text-[13px] text-dim">{k}</dt>
                      <dd className={`min-w-0 break-all text-[15px] font-semibold ${hl ? "text-accent" : k === "디스코드" ? "text-dim" : "text-ink"}`}>
                        {k === "디스코드" && hl ? (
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
              <h2 className="text-[17px] font-extrabold text-ink">{asideDiv.game} 팀 모집</h2>
              <span className={`ml-auto rounded-badge px-2 py-0.5 text-[13px] font-bold ${asideRec.open ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>
                {asideRec.open ? "모집 중" : "모집 안 함"}
              </span>
            </div>
            <dl className="grid gap-2.5">
              <div className="grid gap-1.5">
                <dt className="text-[13px] text-dim">찾는 포지션</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {asideRec.want.map((p) => (
                    <span key={p} className="rounded-badge bg-surface-2 px-[9px] py-0.5 text-[13px] font-bold text-ink">
                      {p}
                    </span>
                  ))}
                </dd>
              </div>
              {(
                [
                  ["최소 티어", asideRec.minTier],
                  ["가입 방식", "신청 → 클랜장 승인"],
                  ["응답", clan.recruiting.response],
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
                클랜원 모집 글 보기
              </Link>
            )}
          </section>
          <p className="px-1 text-[13px] leading-relaxed text-dim">
            게임마다 클랜 한 곳에만 들어갈 수 있어요. 같은 클랜이라면 여러 팀에 함께 들어갈 수 있어요.
          </p>
        </aside>
      </main>

      {joinOpen && (
        <Dialog onClose={() => setJoinOpen(false)} maxWidth={520} label="가입 신청">
          <h2 className="text-[17px] font-extrabold text-ink">
            [{clan.tag}] {clan.name} 가입 신청
          </h2>
          <p className="mt-1.5 text-[13px] text-dim">내 프로필의 {joinGame} 정보로 채웠어요. 이번 신청에서만 바꿀 수 있어요.</p>

          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">들어갈 팀</span>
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
                    <span className="block text-[15px] font-bold text-ink">{d.game} 팀</span>
                    <span className="tabular block text-[13px] text-dim">{r.open ? `모집 중 · ${r.want.join(" · ")} · ${r.minTier} 이상` : "지금은 모집하지 않아요"}</span>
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
                  <strong className="block text-[15px] font-extrabold text-ink">디스코드를 연결해야 신청할 수 있어요</strong>
                  <span className="mt-1 block text-[13px] leading-relaxed text-ink">
                    클랜 내전·스크림은 디스코드 서버에서 해요. 연결해 두면 승인되는 순간 서버 초대와 클랜원 역할이 자동으로 들어가요.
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
                  디스코드 연결
                </button>
                <span className="text-[13px] text-dim">새 창에서 승인하면 이 창으로 돌아와요 · 이름·아이디만 받아요</span>
              </div>
            </div>
          )}
          {dcLinking && (
            <div className="mt-4 flex items-center gap-3 rounded-card border border-hair bg-surface p-4">
              <span aria-hidden className="block h-5 w-5 flex-none animate-spin rounded-full border-2 border-hair border-t-[#5865F2]" />
              <span className="text-[15px] font-semibold text-ink">디스코드 연결을 기다리는 중…</span>
            </div>
          )}
          {discord && (
            <div
              className="mt-4 flex items-center gap-2.5 rounded-control bg-surface-2 px-3.5 py-2.5"
              style={dcJustLinked ? { animation: `lf-in-a .3s ${EASE} both` } : undefined}
            >
              <DiscordIcon size={24} />
              <span className="tabular min-w-0 flex-1 truncate text-[13px] text-ink">
                <strong className="font-extrabold">{discord}</strong> 으로 초대를 받아요
              </span>
              {dcJustLinked && <span className="flex-none text-[13px] font-extrabold text-accent">연결됨 ✓</span>}
            </div>
          )}

          {/* 디스코드를 연결하기 전에는 입력을 잠가 둡니다 */}
          <div aria-disabled={!discord} className={`transition-opacity duration-[250ms] ease-lfall ${discord ? "" : "pointer-events-none opacity-40"}`}>

          <span className="mb-1.5 mt-[18px] block text-[13px] font-semibold text-dim">포지션</span>
          <div className="flex flex-wrap gap-1.5">
            {positions.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={joinPos === p}
                onClick={() => setJoinPos(p)}
                className={`inline-flex h-[38px] items-center gap-1.5 rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(joinPos === p)}`}
              >
                {p}
                {clan.recruiting.positions.includes(p) && <span className="text-[13px] font-bold text-accent">모집 중</span>}
              </button>
            ))}
          </div>

          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">현재 티어</span>
          <div className="flex flex-wrap gap-1.5">
            {tiers.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={joinTier === t}
                onClick={() => setJoinTier(t)}
                className={`inline-flex h-[34px] items-center rounded-control border px-[11px] text-[13px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(joinTier === t)}`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className={`mt-3.5 flex items-start gap-2.5 rounded-control px-3.5 py-[11px] ${tierOk && posWanted ? "bg-accent-soft" : "bg-surface-2"}`}>
            <span className={`flex-none text-[15px] font-extrabold ${tierOk && posWanted ? "text-accent" : "text-ink"}`}>{tierOk && posWanted ? "✓" : "!"}</span>
            <span className="text-[13px] leading-relaxed text-ink">
              {!tierOk
                ? `이 클랜은 ${clan.recruiting.minTier} 이상을 찾고 있어요. 신청은 보낼 수 있지만 거절될 수 있어요.`
                : !posWanted
                  ? `${joinPos}는 지금 모집 중인 포지션이 아니에요. 신청은 보낼 수 있어요.`
                  : "모집 조건(포지션 · 최소 티어)에 맞아요."}
            </span>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">클랜장에게 한마디</span>
              <span className="tabular ml-auto text-[13px] text-dim">{joinMsg.length} / 200</span>
            </span>
            <textarea
              value={joinMsg}
              onChange={(e) => setJoinMsg(e.target.value.slice(0, 200))}
              rows={4}
              maxLength={200}
              placeholder="예) 화·목 21시 내전 참여 가능해요. 메인 라인하르트, 서브 윈스턴입니다."
              className={`block w-full resize-y rounded-control border bg-surface p-3 text-[15px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)] ${
                tried && !msgOk ? "border-danger" : "border-hair"
              }`}
            />
          </label>
          {tried && !msgOk && <p className="mt-1.5 text-[13px] font-semibold text-danger">한마디를 10자 이상 남겨 주세요.</p>}

          <p className="mt-3.5 flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-[1.55] text-ink">
            <span aria-hidden className="block h-[18px] w-[18px] flex-none rounded-[5px] bg-white bg-[length:80%] bg-center bg-no-repeat" style={{ backgroundImage: "url(/brand/discord.png)" }} />
            <span>
              신청하면 <strong>내 디스코드가 클랜장·운영진에게 보여요</strong>. 승인 전에 DM으로 먼저 얘기할 수 있고, 취소하면 다시 가려져요.
            </span>
          </p>
          <div className="mt-3.5 grid gap-1 text-[13px] leading-relaxed text-dim">
            <span>· 클랜장이 승인하면 디스코드 서버 초대 링크가 DM으로 와요</span>
            <span>· 내 프로필(닉네임·포지션·티어·전적)이 클랜장에게 보여요</span>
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
              {busy ? "보내는 중…" : "신청 보내기"}
            </button>
            <button type="button" onClick={() => setJoinOpen(false)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {leaveOpen && (
        <Dialog onClose={() => !busy && setLeaveOpen(false)} maxWidth={440} label="클랜 탈퇴">
          <h2 className="text-[17px] font-extrabold text-ink">
            [{clan.tag}] {clan.name}에서 탈퇴할까요?
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink">
            모든 게임 팀 명단에서 빠지고, 디스코드 클랜원 역할도 회수돼요. 팀장이었다면 그 팀 팀장은 클랜장이 맡아요.
          </p>
          <p className="mt-1.5 text-[13px] text-dim">다시 들어오려면 가입 신청을 새로 보내야 해요.</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={leave}
              className="inline-flex h-[46px] items-center rounded-control bg-danger px-[22px] text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busy ? "처리 중…" : "탈퇴하기"}
            </button>
            <button type="button" disabled={busy} onClick={() => setLeaveOpen(false)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </>
  );
}
