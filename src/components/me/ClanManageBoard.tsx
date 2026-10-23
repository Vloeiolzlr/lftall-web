"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  USE_MOCK,
  addClanDivision,
  clanBotInviteUrl,
  decideClanJoinRequest,
  disbandClan,
  getClanDiscordStatus,
  kickClanMember,
  setClanMemberRole,
  transferClanLeader,
  updateClanSettings,
} from "@/lib/api";
import {
  agoLabel,
  CLAN_ROLE_LABEL,
  CLAN_SERVERS,
  CLAN_START_RATING,
  ClanDiscordStatus,
  ClanDivision,
  ClanManageRole,
  ClanMember,
  ClanProfile,
  ClanRole,
  ClanServer,
  ClanSettings,
  DivisionRecruit,
  divisionsOf,
  isClanTag,
  ManageJoinRequest,
  monthLabel,
  settingsOf,
} from "@/lib/clans";
import { GAME_CONFIG, GAME_LIST, tierAtLeast } from "@/lib/games";
import { GameTitle } from "@/lib/types";
import { gameLogoOf } from "@/components/EntityAvatar";
import { ClanLogoPicker } from "@/components/clans/ClanLogoPicker";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { RecruitPostsPanel } from "./RecruitPostsPanel";
import { MyRecruitRow } from "@/lib/clan-recruit";

type Tab = "members" | "requests" | "recruit" | "info";
/** 봇 다시 초대에서 돌아왔을 때 (?discord=error&code=…) */
const BOT_ERROR: Record<string, string> = {
  DISCORD_WRONG_SERVER: "클랜에 등록된 디스코드 서버에 초대해 주세요",
  DISCORD_CANCELED: "봇 초대를 취소했어요",
  NOT_CLAN_STAFF: "클랜장·운영진만 봇을 초대할 수 있어요",
};
/** discord.gg/코드 · discord.com/invite/코드 (서버와 같은 규칙) */
const isDiscordInvite = (v: string) => /^(https?:\/\/)?(www\.)?(discord\.gg\/|(discord|discordapp)\.com\/invite\/)[A-Za-z0-9-]{2,32}\/?$/.test(v.trim());
type Confirm = { kind: "kick" | "promote" | "demote" | "transfer" | "disband"; member?: ClanMember } | null;
const EASE = "cubic-bezier(0.4,0,0.2,1)";
const ROLE_CLS: Record<ClanRole, string> = { LEADER: "bg-ink text-bg", STAFF: "bg-accent-soft text-accent", MEMBER: "bg-surface-2 text-ink" };
const ORDER: Record<ClanRole, number> = { LEADER: 0, STAFF: 1, MEMBER: 2 };
const chip = (on: boolean) => (on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill");
const input =
  "h-11 w-full rounded-control border border-hair bg-bg px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const card = "rounded-card border border-hair bg-surface";

function Avatar({ game, className }: { game: string; className: string }) {
  const src = gameLogoOf(game);
  return (
    <span
      aria-hidden
      className={`block flex-none border border-hair bg-white bg-center bg-no-repeat ${className}`}
      style={{ backgroundImage: src ? `url(${src})` : undefined }}
    />
  );
}

function Switch({ on, onClick, big = false, children }: { on: boolean; onClick: () => void; big?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center gap-3 text-left">
      <span className={`relative block flex-none rounded-full transition-[background-color] duration-200 ease-lfall ${big ? "h-[26px] w-[46px]" : "h-[22px] w-[38px]"} ${on ? "bg-accent-fill" : "bg-[var(--border)]"}`}>
        <span
          className={`absolute top-[3px] rounded-full bg-white transition-[left] duration-200 ease-lfall ${big ? "h-5 w-5" : "h-4 w-4"}`}
          style={{ left: on ? (big ? 23 : 19) : 3 }}
        />
      </span>
      {children}
    </button>
  );
}

export function ClanManageBoard({
  clan,
  initialRequests,
  initialRecruits,
  myRole,
  myPlayerId,
}: {
  clan: ClanProfile;
  initialRequests: ManageJoinRequest[];
  /** 모집 글 탭 — GET /api/clans/{id}/recruits?status=ALL */
  initialRecruits: MyRecruitRow[];
  myRole: ClanManageRole;
  myPlayerId: string;
}) {
  const router = useRouter();
  const isLeader = myRole === "leader";
  // ── 게임 팀 ── "ALL" 이면 클랜 전체
  const [divisions, setDivisions] = useState<ClanDivision[]>(() => divisionsOf(clan));
  const [dept, setDept] = useState<"ALL" | GameTitle>("ALL");
  const [addOpen, setAddOpen] = useState(false);
  const [addGame, setAddGame] = useState<GameTitle | null>(null);
  const [addServer, setAddServer] = useState<ClanServer>("KR");
  const div = dept === "ALL" ? null : divisions.find((d) => d.game === dept) ?? null;
  const positions = div ? GAME_CONFIG[div.game].positions : [];
  const tiers = div ? GAME_CONFIG[div.game].tiers : [];
  const gamesOf = (m: ClanMember) => (m.games ? (Object.keys(m.games) as GameTitle[]) : [clan.game]);
  const inDept = (m: ClanMember) => !div || gamesOf(m).includes(div.game);
  const posTier = (m: ClanMember, g: GameTitle) => m.games?.[g] ?? [m.position, m.tier];

  const [tab, setTab] = useState<Tab>("members");
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [roleF, setRoleF] = useState<"ALL" | "STAFF" | "MEMBER">("ALL");
  const [members, setMembers] = useState(clan.members);
  const [requests, setRequests] = useState(initialRequests);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [saved, setSaved] = useState<ClanSettings>(() => settingsOf(clan));
  const [draft, setDraft] = useState<ClanSettings>(() => settingsOf(clan));
  const [posError, setPosError] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [wide, setWide] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  // 디스코드 봇 상태 — 클랜 정보 탭을 열 때 한 번 읽음 (undefined = 아직, null = 못 읽음)
  const [bot, setBot] = useState<ClanDiscordStatus | null | undefined>(undefined);
  const [addBotMissing, setAddBotMissing] = useState(false);
  const toastT = useRef<ReturnType<typeof setTimeout>>();
  const rowT = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 760);
    m();
    window.addEventListener("resize", m);
    return () => {
      window.removeEventListener("resize", m);
      clearTimeout(toastT.current);
      clearTimeout(rowT.current);
    };
  }, []);

  // 봇 다시 초대에서 돌아옴: ?discord=invited | error&code=… — 안내 후 주소에서 지움
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get("discord");
    if (!r) return;
    if (r === "invited") say("봇을 다시 초대했어요 · 이제 팀 추가 신청도 할 수 있어요");
    else say(BOT_ERROR[sp.get("code") ?? ""] ?? "디스코드와 연결하지 못했어요. 잠시 후 다시 시도해 주세요");
    if (isLeader) setTab("info");
    router.replace("/me/clan", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab !== "info" || bot !== undefined) return;
    getClanDiscordStatus(null, clan.clanId)
      .then(setBot)
      .catch(() => setBot(null));
  }, [tab, bot, clan.clanId]);

  // 메뉴 바깥 클릭 · Esc 로 닫기
  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent) => !(e.target as HTMLElement).closest("[data-member-menu]") && setMenu(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("mousedown", down);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      window.removeEventListener("keydown", key);
    };
  }, [menu]);

  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2400);
  };

  const dirty = (Object.keys(saved) as (keyof ClanSettings)[]).some((k) => JSON.stringify(draft[k]) !== JSON.stringify(saved[k]));
  const set = (p: Partial<ClanSettings>) => setDraft((d) => ({ ...d, ...p }));
  const anim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`;
  // 서버가 최소 티어를 비워 보낼 수 있어 게임 기본값으로 채움
  const recOf = (s: ClanSettings, g: GameTitle): DivisionRecruit => {
    const r = s.recruit[g];
    return r ? { open: r.open, want: r.want ?? [], minTier: r.minTier || GAME_CONFIG[g].defaultMinTier } : { open: false, want: [], minTier: GAME_CONFIG[g].defaultMinTier };
  };
  const rec = div ? recOf(draft, div.game) : null;
  const setRec = (p: Partial<DivisionRecruit>) => div && setDraft((d) => ({ ...d, recruit: { ...d.recruit, [div.game]: { ...recOf(d, div.game), ...p } } }));
  const reqGame = (r: ManageJoinRequest) => r.game ?? clan.game;
  const deptRequests = requests.filter((r) => !div || reqGame(r) === div.game);
  const deptMembers = members.filter(inDept);
  const renamed = draft.name !== saved.name || draft.tag !== saved.tag;
  const showSaveBar = dirty && tab === "info";

  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      members
        .filter(inDept)
        .filter((m) => (roleF === "ALL" || m.role === roleF) && (!q || m.nickname.toLowerCase().includes(q)))
        .sort((a, b) => ORDER[a.role] - ORDER[b.role] || Number(!!div && div.leadId !== a.playerId) - Number(!!div && div.leadId !== b.playerId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [members, roleF, q, div]
  );

  const pickTab = (v: Tab) => {
    if (v === tab) return;
    setTab(v);
    setTick((t) => t + 1);
    setMenu(null);
  };

  const errText = (e: unknown, fallback = "처리하지 못했어요. 잠시 후 다시 시도해 주세요") => (e instanceof ApiError ? e.message : fallback);

  const decide = async (r: ManageJoinRequest, ok: boolean) => {
    try {
      await decideClanJoinRequest(null, clan.clanId, r.requestId, ok);
    } catch (e) {
      // 409 ALREADY_IN_CLAN_GAME · REQUEST_NOT_PENDING 등은 서버 문구 그대로
      say(errText(e));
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
          { playerId: r.playerId, nickname: r.nickname, role: "MEMBER", position: r.position, tier: r.tier, matches: 0, joinedAt: new Date().toISOString(), games: { [reqGame(r)]: [r.position, r.tier] } },
        ]);
      say(ok ? `${r.nickname}님을 ${reqGame(r)} 팀으로 받았어요 · 디스코드 초대와 팀 역할을 보냈어요` : `${r.nickname}님의 신청을 거절했어요`);
    }, 220);
  };

  const save = async () => {
    if (!isClanTag(draft.tag)) {
      say("태그는 영문·숫자 2~5자로 입력해 주세요");
      return;
    }
    if (draft.discordInvite.trim() && !isDiscordInvite(draft.discordInvite)) {
      say("디스코드 초대 링크(discord.gg/…)를 넣어 주세요");
      return;
    }
    // 바뀐 칸만 보냄 — 서버는 보낸 칸만 바꾸고, 이름 · 태그를 보내면 30일 제한을 셈 (운영진은 정보 칸을 보내면 403)
    const body: Partial<ClanSettings> = {};
    (Object.keys(draft) as (keyof ClanSettings)[]).forEach((k) => {
      if (JSON.stringify(draft[k]) !== JSON.stringify(saved[k])) Object.assign(body, { [k]: draft[k] });
    });
    if (body.recruit) {
      const changed = (Object.keys(draft.recruit) as GameTitle[]).filter((g) => JSON.stringify(draft.recruit[g]) !== JSON.stringify(saved.recruit[g]));
      body.recruit = Object.fromEntries(changed.map((g) => [g, draft.recruit[g]]));
    }
    if (Object.keys(body).length === 0) return;
    setBusy(true);
    try {
      await updateClanSettings(null, clan.clanId, body);
      setSaved(draft);
      setPosError(false);
      say("저장했어요");
    } catch (e) {
      // 409 NAME_CHANGE_TOO_SOON · CLAN_TAG_TAKEN 등
      say(errText(e, "저장하지 못했어요. 잠시 후 다시 시도해 주세요"));
    } finally {
      setBusy(false);
    }
  };

  // 팀별 모집 — 클랜원 탭에서 팀을 고르면 바로 저장 (운영진도 가능)
  const recDirty = !!div && JSON.stringify(recOf(draft, div.game)) !== JSON.stringify(recOf(saved, div.game));
  const saveRec = async () => {
    if (!div || busy) return;
    const g = div.game;
    const r = recOf(draft, g);
    if (r.open && r.want.length === 0) {
      setPosError(true);
      return;
    }
    setBusy(true);
    try {
      await updateClanSettings(null, clan.clanId, { recruit: { [g]: r } });
      setSaved((s) => ({ ...s, recruit: { ...s.recruit, [g]: r } }));
      setPosError(false);
      say(r.open ? `${g} 팀 모집을 열었어요 · 클랜 페이지에서 가입 신청을 받아요` : `${g} 팀 모집을 닫았어요`);
    } catch (e) {
      say(errText(e, "저장하지 못했어요. 잠시 후 다시 시도해 주세요"));
    } finally {
      setBusy(false);
    }
  };

  const CF = confirm && {
    kick: { title: `${confirm.member?.nickname}님을 내보낼까요?`, body: "클랜원 명단에서 빠지고 디스코드 서버의 클랜원 역할이 회수돼요. 다시 들어오려면 가입 신청을 새로 해야 해요.", cta: "내보내기", danger: true, word: "" },
    promote: { title: `${confirm.member?.nickname}님을 운영진으로 지정할까요?`, body: "운영진은 가입 신청 승인·거절과 클랜원 내보내기, 클랜대전 신청을 할 수 있어요. 역할 변경 · 클랜 정보 · 해체는 클랜장만 할 수 있어요.", cta: "운영진 지정", danger: false, word: "" },
    demote: { title: `${confirm.member?.nickname}님의 운영진을 해제할까요?`, body: "클랜원으로 바뀌고, 처리 권한이 바로 사라져요.", cta: "해제", danger: false, word: "" },
    transfer: { title: `${confirm.member?.nickname}님에게 클랜장을 넘길까요?`, body: "넘기면 나는 운영진이 되고, 클랜 정보 수정 · 해체 · 역할 변경을 할 수 없게 돼요. 되돌리려면 새 클랜장이 다시 넘겨야 해요.", cta: "클랜장 넘기기", danger: true, word: confirm.member?.nickname ?? "" },
    disband: { title: `${clan.name}를 해체할까요?`, body: `클랜원 ${members.length}명이 모두 탈퇴 처리되고, 순위표와 클랜 찾기에서 빠져요. 되돌릴 수 없어요.`, cta: "해체", danger: true, word: clan.tag },
  }[confirm.kind];
  const cfOk = !CF?.word || typed.trim() === CF.word;

  const ask = (kind: NonNullable<Confirm>["kind"], member?: ClanMember) => {
    setMenu(null);
    setTyped("");
    setConfirm({ kind, member });
  };

  const doConfirm = async () => {
    if (!confirm || !cfOk || busy) return;
    const m = confirm.member;
    setBusy(true);
    try {
      if (confirm.kind === "kick" && m) {
        await kickClanMember(null, clan.clanId, m.playerId);
        setMembers((xs) => xs.filter((x) => x.playerId !== m.playerId));
        say(`${m.nickname}님을 내보냈어요`);
      } else if ((confirm.kind === "promote" || confirm.kind === "demote") && m) {
        const role = confirm.kind === "promote" ? "STAFF" : "MEMBER";
        await setClanMemberRole(null, clan.clanId, m.playerId, role);
        setMembers((xs) => xs.map((x) => (x.playerId === m.playerId ? { ...x, role } : x)));
        say(confirm.kind === "promote" ? `${m.nickname}님을 운영진으로 지정했어요` : `${m.nickname}님의 운영진을 해제했어요`);
      } else if (confirm.kind === "transfer" && m) {
        await transferClanLeader(null, clan.clanId, m.playerId);
        say(`${m.nickname}님에게 클랜장을 넘겼어요`);
        router.refresh(); // 내 역할이 운영진으로 바뀌므로 다시 불러옵니다
      } else if (confirm.kind === "disband") {
        await disbandClan(null, clan.clanId);
        router.push("/");
        return;
      }
      setConfirm(null);
    } catch (e) {
      say(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const tabs = (
    [
      ["members", "클랜원", deptMembers.length, false],
      ["requests", "가입 신청", deptRequests.length, deptRequests.length > 0],
      ["recruit", "모집 글", initialRecruits.filter((r) => r.status === "OPEN").length, false],
      ["info", "클랜 정보", null, false],
    ] as const
  ).filter(([v]) => isLeader || v !== "info");
  const cols = wide ? "grid-cols-[minmax(0,1.6fr)_100px_72px_90px_40px]" : "grid-cols-[minmax(0,1fr)_80px_40px]";

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 14%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-4 px-4 pt-6 sm:px-6 sm:pt-7">
          <Avatar game={div?.game ?? divisions[0]?.game ?? clan.game} className="h-14 w-14 rounded-card bg-[length:70%]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-badge bg-ink px-2 py-0.5 text-[13px] font-extrabold text-bg">{isLeader ? "클랜장" : "운영진"}</span>
              <span className="tabular text-[15px] font-extrabold tracking-[.04em] text-dim">[{saved.tag}]</span>
            </div>
            <h1 className="mt-1 text-[26px] font-extrabold sm:text-[32px] tracking-[-0.03em] text-ink">{saved.name} 관리</h1>
          </div>
          <Link
            href={`/clans/${clan.clanId}`}
            className="inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
          >
            클랜 페이지 보기 ↗
          </Link>
          {/* 팀 — 고르면 아래 탭 내용이 그 팀으로 바뀝니다 */}
          <div className="flex w-full flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-dim">팀</span>
            {([["ALL", members.length] as const, ...divisions.map((d) => [d.game, members.filter((m) => gamesOf(m).includes(d.game)).length] as const)]).map(([k, n]) => {
              const on = dept === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (on) return;
                    setDept(k);
                    setRoleF("ALL");
                    setMenu(null);
                    setPosError(false);
                    setTick((t) => t + 1);
                  }}
                  className={`inline-flex h-10 items-center gap-2 rounded-control border py-0 pr-3 ${k === "ALL" ? "pl-3.5 pr-3.5" : "pl-1.5"} text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair text-ink"
                  }`}
                  style={on ? undefined : { background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
                >
                  {k !== "ALL" && <Avatar game={k} className="h-7 w-7 rounded-md bg-[length:78%]" />}
                  {k === "ALL" ? "전체" : k}
                  <span className="tabular text-[13px] font-bold opacity-75">{n}</span>
                </button>
              );
            })}
            {isLeader && divisions.length < GAME_LIST.length && (
              <button
                type="button"
                onClick={() => {
                  setAddGame(GAME_LIST.find((g) => !divisions.some((d) => d.game === g)) ?? null);
                  setAddServer("KR");
                  setAddBotMissing(false);
                  setAddOpen(true);
                }}
                className="inline-flex h-10 items-center rounded-control border border-dashed border-hair px-3.5 text-[15px] font-bold text-dim transition-[border-color,color] duration-200 ease-lfall hover:border-accent-fill hover:text-accent"
              >
                + 팀 추가
              </button>
            )}
            {div && (
              <span className="tabular ml-auto text-[13px] text-dim">
                {div.server} 서버 · 레이팅 {div.rating.toLocaleString("ko-KR")} · {div.league} · 팀장 {members.find((m) => m.playerId === div.leadId)?.nickname ?? "—"}
              </span>
            )}
          </div>
          <div role="tablist" className="mt-1 flex w-full flex-wrap gap-x-5 sm:gap-x-6">
            {tabs.map(([v, label, count, hot]) => {
              const on = tab === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => pickTab(v)}
                  className={`relative inline-flex items-center gap-2 pb-3 text-[17px] tracking-[-0.01em] transition-colors duration-200 ease-lfall ${on ? "font-bold text-ink" : "font-medium text-dim hover:text-ink"}`}
                >
                  {label}
                  {count !== null && (
                    <span
                      className={`tabular rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${
                        hot ? "bg-accent-fill text-accent-fill-ink" : on ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                      }`}
                    >
                      {count}
                    </span>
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
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-[120px] pt-6 sm:px-6">
        <div key={`${tab}-${tick}`} className="grid gap-4" style={{ animation: anim }}>
          {tab === "members" && (
            <>
              {div && rec && (
                <section className={`${card} grid gap-3.5 p-5`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-[220px] flex-1">
                      <Switch
                        on={rec.open}
                        onClick={() => {
                          setRec({ open: !rec.open });
                          setPosError(false);
                        }}
                      >
                        <span>
                          <span className="block text-[15px] font-extrabold text-ink">{div.game} 팀 모집</span>
                          <span className="mt-0.5 block text-[13px] text-dim">
                            {rec.open ? "클랜 페이지에서 이 팀으로 가입 신청을 받아요" : "꺼 두면 클랜 페이지에서 이 팀으로 신청할 수 없어요"}
                          </span>
                        </span>
                      </Switch>
                    </div>
                    <button
                      type="button"
                      disabled={!recDirty || busy}
                      onClick={saveRec}
                      className="inline-flex h-10 flex-none items-center rounded-control bg-accent-fill px-4 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {busy ? "저장 중…" : "모집 설정 저장"}
                    </button>
                  </div>
                  {rec.open && (
                    <div className="grid gap-3" style={{ animation: `lf-in-a .25s ${EASE} both` }}>
                      <div>
                        <span className="mb-1.5 block text-[13px] font-semibold text-dim">모집 포지션</span>
                        <div className="flex flex-wrap gap-1.5">
                          {positions.map((p) => {
                            const on = rec.want.includes(p);
                            return (
                              <button
                                key={p}
                                type="button"
                                aria-pressed={on}
                                onClick={() => {
                                  setRec({ want: on ? rec.want.filter((x) => x !== p) : [...rec.want, p] });
                                  setPosError(false);
                                }}
                                className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(on)}`}
                              >
                                {p}
                              </button>
                            );
                          })}
                        </div>
                        {posError && <p className="mt-1.5 text-[13px] font-semibold text-danger">모집할 포지션을 하나 이상 골라 주세요</p>}
                      </div>
                      <label className="block max-w-[240px]">
                        <span className="mb-1.5 block text-[13px] font-semibold text-dim">최소 티어 (미만이면 신청에 &ldquo;티어 미달&rdquo; 표시)</span>
                        <select value={rec.minTier} onChange={(e) => setRec({ minTier: e.target.value })} className={input}>
                          {tiers.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </section>
              )}
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="relative block max-w-[360px] flex-[1_1_260px]">
                  <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-dim">
                    ⌕
                  </span>
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="닉네임으로 찾기" className={`${input} h-10 bg-surface pl-[34px]`} />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["ALL", "전체"],
                      ["STAFF", "운영진"],
                      ["MEMBER", "클랜원"],
                    ] as const
                  ).map(([v, label]) => {
                    const on = roleF === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          if (!on) {
                            setRoleF(v);
                            setTick((t) => t + 1);
                          }
                        }}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(on)}`}
                      >
                        {label}
                        <span className="tabular font-bold opacity-80">{v === "ALL" ? deptMembers.length : deptMembers.filter((m) => m.role === v).length}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="tabular ml-auto text-[13px] text-dim">{div ? `${div.game} 팀 ${deptMembers.length}명 · ` : ""}클랜원 {members.length} / 50명</span>
              </div>

              <div className={card}>
                <div className={`grid ${cols} gap-2 border-b border-hair px-3 py-2.5 sm:gap-3 sm:px-4 text-[13px] font-bold text-dim`}>
                  <span>클랜원</span>
                  <span>역할</span>
                  {wide && (
                    <>
                      <span>대전</span>
                      <span>가입</span>
                    </>
                  )}
                  <span />
                </div>
                {list.map((m, i) => {
                  const isMe = m.playerId === myPlayerId;
                  const open = menu === m.playerId;
                  const actions: { label: string; danger?: boolean; run: () => void }[] = [];
                  if (isLeader && m.role === "MEMBER") actions.push({ label: "운영진으로 지정", run: () => ask("promote", m) });
                  if (isLeader && m.role === "STAFF") actions.push({ label: "운영진 해제", run: () => ask("demote", m) });
                  if (isLeader && m.role !== "LEADER") actions.push({ label: "클랜장 넘기기", run: () => ask("transfer", m) });
                  const mg = gamesOf(m);
                  // 팀장 지정 · 한 팀에서만 빼기는 서버 API 가 아직 없어 목업에서만
                  if (USE_MOCK && isLeader && div && div.leadId !== m.playerId)
                    actions.unshift({
                      label: `${div.game} 팀장으로 지정`,
                      run: () => {
                        // TODO: PATCH /api/clans/{id}/divisions/{game} { leadId }
                        setDivisions((xs) => xs.map((x) => (x.game === div.game ? { ...x, leadId: m.playerId } : x)));
                        setMenu(null);
                        say(`${m.nickname}님을 ${div.game} 팀장으로 지정했어요`);
                      },
                    });
                  if (m.role === "MEMBER" || (isLeader && m.role === "STAFF"))
                    actions.push(
                      USE_MOCK && div && mg.length > 1
                        ? {
                            label: `${div.game} 팀에서 빼기`,
                            danger: true,
                            run: () => {
                              // TODO: DELETE /api/clans/{id}/divisions/{game}/members/{playerId}
                              setMembers((xs) => xs.map((x) => { if (x.playerId !== m.playerId) return x; const g = { ...(x.games ?? {}) }; delete g[div.game]; return { ...x, games: g }; }));
                              setMenu(null);
                              say(`${m.nickname}님을 ${div.game} 팀에서 뺐어요 · 다른 팀은 그대로예요`);
                            },
                          }
                        : { label: "내보내기", danger: true, run: () => ask("kick", m) }
                    );
                  const leadOf = divisions.filter((x) => x.leadId === m.playerId).map((x) => x.game);
                  const isLead = div ? div.leadId === m.playerId : leadOf.length > 0;
                  const [pos, tier] = div ? posTier(m, div.game) : ["", ""];
                  return (
                    <div
                      key={m.playerId}
                      className={`relative grid ${cols} items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4 ${i ? "border-t border-hair" : ""}`}
                      // 행마다 등장 애니메이션이 쌓임 맥락을 만들어서, 메뉴가 열린 행을 위로 올립니다
                      style={{ animation: anim, animationDelay: `${Math.min(i, 8) * 25}ms`, zIndex: open ? 20 : undefined }}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar game={div?.game ?? mg[0] ?? clan.game} className="h-9 w-9 rounded-full bg-[length:72%]" />
                        <span className="min-w-0">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <Link href={`/players/${m.playerId}`} className="min-w-0 truncate text-[15px] font-bold text-ink hover:text-accent">
                              {m.nickname}
                            </Link>
                            {isMe && <span className="flex-none text-[13px] font-bold text-accent">나</span>}
                            {isLead && (
                              <span className="flex-none rounded-badge border border-accent-fill px-1.5 text-[13px] font-bold text-accent">
                                {div ? "팀장" : leadOf.length > 1 ? `팀장 ${leadOf.length}` : `${leadOf[0] === "오버워치 2" ? "오버워치" : leadOf[0]} 팀장`}
                              </span>
                            )}
                          </span>
                          {div ? (
                            <span className="tabular mt-0.5 block text-[13px] text-dim">
                              {pos} · {tier}
                            </span>
                          ) : (
                            <span className="mt-[3px] flex items-center gap-1">
                              {mg.map((g) => (
                                <span key={g} title={g}>
                                  <Avatar game={g} className="h-[18px] w-[18px] rounded bg-[length:78%]" />
                                </span>
                              ))}
                              <span className="ml-0.5 text-[13px] text-dim">{mg.length > 1 ? `${mg.length}개 팀` : mg[0]}</span>
                            </span>
                          )}
                        </span>
                      </div>
                      <span>
                        <span className={`inline-flex rounded-badge px-2 py-0.5 text-[13px] font-bold ${ROLE_CLS[m.role]}`}>{CLAN_ROLE_LABEL[m.role]}</span>
                      </span>
                      {wide && (
                        <>
                          <span className="tabular text-[15px] font-semibold text-ink">{m.matches}전</span>
                          <span className="tabular text-[13px] text-dim">{monthLabel(m.joinedAt)}</span>
                        </>
                      )}
                      <div data-member-menu className="relative justify-self-end">
                        {!isMe && actions.length > 0 && (
                          <button
                            type="button"
                            aria-label={`${m.nickname} 관리`}
                            aria-haspopup="menu"
                            aria-expanded={open}
                            onClick={() => setMenu(open ? null : m.playerId)}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-control border text-[17px] font-extrabold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill hover:text-ink ${
                              open ? "border-accent-fill bg-accent-soft text-ink" : "border-hair bg-bg text-dim"
                            }`}
                          >
                            ⋯
                          </button>
                        )}
                        {open && (
                          <div
                            role="menu"
                            className="absolute right-0 top-[calc(100%+6px)] z-[15] w-[220px] rounded-card border border-hair bg-bg p-1.5 shadow-[0_16px_40px_rgba(16,16,16,.16)]"
                            style={{ animation: `lf-menu .18s ${EASE} both` }}
                          >
                            {actions.map((a) => (
                              <button
                                key={a.label}
                                type="button"
                                role="menuitem"
                                onClick={a.run}
                                className={`flex h-10 w-full items-center rounded-control px-2.5 text-left text-[15px] font-semibold transition-colors duration-200 ease-lfall hover:bg-surface-2 ${
                                  a.danger ? "text-danger" : "text-ink"
                                }`}
                              >
                                {a.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {list.length === 0 && <div className="px-4 py-8 text-center text-[15px] text-dim">조건에 맞는 클랜원이 없어요</div>}
              </div>
              <p className="text-[13px] text-dim">
                {isLeader
                  ? "클랜장은 역할 변경 · 클랜장 넘기기 · 클랜 정보 수정 · 해체를 할 수 있어요."
                  : "운영진은 클랜원을 내보낼 수 있어요. 역할 변경 · 클랜 정보는 클랜장만 바꿀 수 있어요."}
              </p>
            </>
          )}

          {tab === "requests" && (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[15px] font-bold text-ink">대기 중 {deptRequests.length}건</span>
                <span className="text-[13px] text-dim">신청자가 들어갈 팀을 골라서 보내요 · 7일 동안 답이 없으면 자동으로 거절돼요 · 승인하면 디스코드 서버 초대와 그 팀 역할이 자동으로 들어가요</span>
              </div>
              {deptRequests.length ? (
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))]">
                  {deptRequests.map((r) => {
                    const g = reqGame(r);
                    const sr = recOf(saved, g);
                    const tOk = tierAtLeast(g, r.tier, sr.minTier);
                    const pOk = sr.want.includes(r.position);
                    return (
                      <article
                        key={r.requestId}
                        className={`${card} grid gap-3 p-4`}
                        style={{ animation: leaving === r.requestId ? `lf-row-out .22s ${EASE} forwards` : anim }}
                      >
                        <div className="flex items-center gap-3">
                          <Avatar game={g} className="h-11 w-11 rounded-full bg-[length:72%]" />
                          <div className="min-w-0 flex-1">
                            <Link href={`/players/${r.playerId}`} className="text-[17px] font-extrabold text-ink hover:text-accent">
                              {r.nickname}
                            </Link>
                            <div className="tabular mt-0.5 text-[13px] text-dim">
                              {agoLabel(r.when)} · 클랜대전 {r.warMatches > 0 ? `${r.warMatches}전` : "경험 없음"}
                            </div>
                          </div>
                          <span
                            className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-bold ${
                              tOk && pOk ? "bg-accent-soft text-accent" : !tOk ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"
                            }`}
                          >
                            {tOk && pOk ? "조건 맞음" : !tOk ? "티어 미달" : "모집 외 포지션"}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center gap-[5px] rounded-badge bg-surface-2 py-px pl-[3px] pr-2 text-[13px] font-bold text-ink">
                            <Avatar game={g} className="h-4 w-4 rounded bg-[length:78%]" />
                            {g} 팀
                          </span>
                          <span className={`rounded-badge px-2 py-0.5 text-[13px] font-bold ${pOk ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink"}`}>{r.position}</span>
                          <span className={`tabular rounded-badge px-2 py-0.5 text-[13px] font-bold ${tOk ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}>{r.tier}</span>
                          <span className="inline-flex items-center gap-[5px] rounded-badge border border-hair px-2 py-px text-[13px] font-semibold text-dim">
                            <span aria-hidden className="block h-3.5 w-3.5 rounded-full bg-[#5865F2] bg-cover bg-center" style={{ backgroundImage: "url(/brand/discord.png)" }} />
                            {r.discord}
                          </span>
                        </div>
                        <p className="rounded-control bg-bg px-3 py-2.5 text-[15px] leading-relaxed text-ink">&ldquo;{r.message}&rdquo;</p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={!!leaving}
                            onClick={() => decide(r, false)}
                            className="inline-flex h-10 flex-1 items-center justify-center rounded-control border border-hair text-[15px] font-bold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-danger hover:text-danger"
                          >
                            거절
                          </button>
                          <button
                            type="button"
                            disabled={!!leaving}
                            onClick={() => decide(r, true)}
                            className="inline-flex h-10 flex-1 items-center justify-center rounded-control bg-accent-fill text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                          >
                            승인
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
                  <div className="text-[17px] font-extrabold text-ink">대기 중인 신청이 없어요</div>
                  <p className="mt-1.5 text-[15px] text-dim">모집 글을 올리면 가입 신청이 여기로 와요.</p>
                </div>
              )}
            </>
          )}

          {tab === "recruit" && (
            <RecruitPostsPanel
              clanId={clan.clanId}
              initial={initialRecruits}
              onGoRequests={() => {
                setTab("requests");
                setTick((t) => t + 1);
              }}
              say={say}
            />
          )}

          {tab === "info" && isLeader && (
            <div className="grid max-w-[760px] gap-4">
              <section className={`${card} grid gap-4 p-4 sm:p-6`}>
                <h2 className="text-[17px] font-extrabold text-ink">기본 정보</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
                  <label className="block">
                    <span className="mb-1.5 block text-[15px] font-semibold text-ink">클랜 이름</span>
                    <input value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={24} className={input} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[15px] font-semibold text-ink">태그</span>
                    <input
                      value={draft.tag}
                      onChange={(e) => set({ tag: e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 5) })}
                      maxLength={5}
                      className={`${input} tabular font-extrabold tracking-[.04em]`}
                    />
                  </label>
                </div>
                <p className={`-mt-2 text-[13px] ${renamed ? "text-ink" : "text-dim"}`}>
                  {renamed ? "이름·태그는 한 달에 한 번 바꿀 수 있어요 · 저장하면 다음 변경은 한 달 뒤부터" : "이름·태그는 한 달에 한 번 바꿀 수 있어요 · 지금 바꿀 수 있어요"}
                </p>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline gap-2">
                    <span className="text-[15px] font-semibold text-ink">한 줄 소개</span>
                    <span className="tabular ml-auto text-[13px] text-dim">{draft.intro.length} / 60</span>
                  </span>
                  <input value={draft.intro} onChange={(e) => set({ intro: e.target.value.slice(0, 60) })} className={input} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold text-ink">정기 활동</span>
                  <input value={draft.schedule} onChange={(e) => set({ schedule: e.target.value })} maxLength={40} className={input} />
                </label>
                {/* 로고는 고르면 바로 올라가고, 저장해야 클랜에 반영돼요 ("" = 지움) */}
                <ClanLogoPicker
                  value={draft.logoUrl || null}
                  onChange={(url) => set({ logoUrl: url ?? "" })}
                  game={clan.game}
                  tag={saved.tag}
                  hint="정사각형 512px 이상 · PNG · JPG · WEBP 5MB 이하. 저장하면 클랜 찾기 · 클랜 페이지 · 모집 글에 보여요."
                />
              </section>

              <section className={`${card} grid gap-3 p-4 sm:p-6`}>
                <h2 className="text-[17px] font-extrabold text-ink">디스코드 서버</h2>
                <div className="flex flex-wrap items-center gap-3 rounded-card border border-hair bg-bg px-4 py-3.5">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[14px] bg-[#5865F2] text-[15px] font-extrabold text-white">
                    {(bot?.name ?? saved.name).replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "DC"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-extrabold text-ink">{bot?.name ?? (bot === undefined ? "확인하는 중…" : "디스코드 서버")}</div>
                    <div className="tabular mt-0.5 text-[13px] text-dim">
                      {bot === undefined
                        ? "봇 상태를 확인하고 있어요"
                        : bot === null
                          ? "봇 상태를 불러오지 못했어요"
                          : bot.botPresent
                            ? `봇 연결됨 · 멤버 ${bot.members ?? 0}명 · 클랜원 역할 자동 관리 중`
                            : "봇이 서버에 없어요 · 가입 승인 역할 · 대전 알림 · 팀 추가 신청이 멈춰요"}
                    </div>
                  </div>
                  {bot && bot.botPresent && <span className="flex-none rounded-badge bg-accent-soft px-2 py-0.5 text-[13px] font-bold text-accent">정상</span>}
                  {bot && !bot.botPresent && (
                    <button
                      type="button"
                      onClick={() => !USE_MOCK && window.location.assign(clanBotInviteUrl(clan.clanId))}
                      className="inline-flex h-10 flex-none items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                    >
                      봇 다시 초대
                    </button>
                  )}
                </div>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline gap-2">
                    <span className="text-[15px] font-semibold text-ink">초대 링크</span>
                    <span className="text-[13px] text-dim">클랜원에게만 보여요</span>
                  </span>
                  <input
                    value={draft.discordInvite}
                    onChange={(e) => set({ discordInvite: e.target.value })}
                    placeholder="discord.gg/…"
                    maxLength={100}
                    className={input}
                  />
                </label>
                <span className="text-[13px] text-dim">
                  디스코드 서버 설정 → 초대 → &ldquo;만료 기간 없음&rdquo;으로 만든 링크를 넣어 주세요. 비우고 저장하면 지워져요. 서버를 바꾸려면 운영팀 확인을 다시 받아야 해요.
                </span>
              </section>

              <section className="flex flex-wrap items-center gap-3 rounded-card border border-danger bg-danger-soft px-4 py-[18px] sm:px-6">
                <div className="min-w-[200px] flex-1">
                  <strong className="block text-[15px] font-extrabold text-danger">클랜 해체</strong>
                  <span className="mt-0.5 block text-[13px] text-ink">클랜원이 모두 탈퇴 처리되고 순위표에서 빠져요. 대전 기록은 상대 클랜 기록에 남아요.</span>
                </div>
                <button
                  type="button"
                  onClick={() => ask("disband")}
                  className="inline-flex h-10 items-center rounded-control border border-danger bg-bg px-3.5 text-[15px] font-bold text-danger transition-[background-color,color] duration-200 ease-lfall hover:bg-danger hover:text-white"
                >
                  해체하기
                </button>
              </section>
            </div>
          )}
        </div>
      </main>

      {showSaveBar && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hair bg-surface shadow-[0_-8px_24px_rgba(16,16,16,.08)]" style={{ animation: `lf-in-a .25s ${EASE} both` }}>
          <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-2.5 px-4 py-3 sm:px-6">
            <span className="basis-full text-[13px] font-semibold text-ink sm:flex-1 sm:basis-auto sm:text-[15px]">저장하지 않은 변경이 있어요</span>
            <button
              type="button"
              onClick={() => {
                setDraft(saved);
                setPosError(false);
              }}
              className={ghost}
            >
              변경 취소
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={save}
              className="inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            >
              {busy ? "저장 중…" : "변경사항 저장"}
            </button>
          </div>
        </div>
      )}

      {CF && (
        <Dialog onClose={() => setConfirm(null)} maxWidth={480} label={CF.title}>
          <h2 className="text-[17px] font-extrabold text-ink">{CF.title}</h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">{CF.body}</p>
          {CF.word && (
            <label className="mt-3.5 block">
              <span className="mb-1.5 block text-[13px] font-semibold text-dim">
                확인을 위해 <strong className="text-ink">{CF.word}</strong> 를 입력하세요
              </span>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} className={`${input} bg-surface focus:!border-danger focus:!shadow-[0_0_0_3px_var(--danger-soft)]`} />
            </label>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!cfOk || busy}
              onClick={doConfirm}
              className={`inline-flex h-11 items-center rounded-control px-5 text-[15px] font-extrabold transition-[filter,opacity] duration-200 ease-lfall hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100 ${
                CF.danger ? "bg-danger text-white" : "bg-accent-fill text-accent-fill-ink"
              }`}
            >
              {busy ? "처리 중…" : CF.cta}
            </button>
            <button type="button" onClick={() => setConfirm(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {addOpen && (
        <Dialog onClose={() => setAddOpen(false)} maxWidth={480} label="게임 팀 추가">
          <h2 className="text-[17px] font-extrabold text-ink">게임 팀 추가</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">
            {USE_MOCK ? "클랜 인증은 그대로 이어져요. " : "운영팀이 확인한 뒤 팀이 열려요 (보통 1~2일, 그전엔 클랜 페이지에 안 보여요). "}
            새 팀은 레이팅 {CLAN_START_RATING.toLocaleString("ko-KR")}점, 클랜장 1명으로 시작하고 모집은 꺼진 상태예요.
          </p>
          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">게임</span>
          <div className="grid gap-1.5">
            {GAME_LIST.filter((g) => !divisions.some((d) => d.game === g)).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={addGame === g}
                onClick={() => setAddGame(g)}
                className={`flex items-center gap-2.5 rounded-control border px-3 py-2.5 text-left transition-[border-color,background-color] duration-200 ease-lfall ${
                  addGame === g ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface"
                }`}
              >
                <Avatar game={g} className="h-8 w-8 rounded-md bg-[length:78%]" />
                <span className="text-[15px] font-bold text-ink">{g}</span>
              </button>
            ))}
          </div>
          <span className="mb-1.5 mt-3.5 block text-[13px] font-semibold text-dim">서버</span>
          <div className="flex gap-1.5">
            {CLAN_SERVERS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={addServer === r}
                onClick={() => setAddServer(r)}
                className={`tabular inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(addServer === r)}`}
              >
                {r}
              </button>
            ))}
          </div>
          {addBotMissing && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-card border border-danger bg-danger-soft px-4 py-3">
              <span className="min-w-[200px] flex-1 text-[13px] text-ink">봇이 클랜 디스코드 서버에 없어서 신청할 수 없어요. 봇을 다시 초대한 뒤 신청해 주세요.</span>
              <button
                type="button"
                onClick={() => window.location.assign(clanBotInviteUrl(clan.clanId))}
                className="inline-flex h-10 flex-none items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              >
                봇 다시 초대
              </button>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!addGame || busy}
              onClick={async () => {
                if (!addGame || busy) return;
                const g = addGame;
                if (!USE_MOCK) {
                  // 서버: 심사 대기로 신청만 (409 TEAM_EXISTS · CLAN_REVIEW_PENDING · ALREADY_IN_CLAN_GAME 등)
                  setBusy(true);
                  try {
                    await addClanDivision(null, clan.clanId, { game: g, server: addServer });
                    setAddOpen(false);
                    say(`${g} 팀 추가를 신청했어요 · 운영팀이 확인하면 알려드려요`);
                  } catch (e) {
                    // 봇이 서버에서 나갔으면 다시 초대 버튼을 보여 줌
                    if (e instanceof ApiError && e.code === "DISCORD_SERVER_NOT_FOUND") setAddBotMissing(true);
                    else say(errText(e));
                  } finally {
                    setBusy(false);
                  }
                  return;
                }
                const blank: DivisionRecruit = { open: false, want: [], minTier: GAME_CONFIG[g].defaultMinTier };
                setDivisions((xs) => [...xs, { game: g, server: addServer, leadId: myPlayerId, rating: CLAN_START_RATING, league: "배치 중" }]);
                setSaved((s) => ({ ...s, recruit: { ...s.recruit, [g]: blank } }));
                setDraft((d) => ({ ...d, recruit: { ...d.recruit, [g]: blank } }));
                setDept(g);
                setAddOpen(false);
                setTick((t) => t + 1);
                say(`${g} 팀을 만들었어요`);
              }}
              className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
            >
              {USE_MOCK ? "팀 만들기" : busy ? "보내는 중…" : "추가 신청"}
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              취소
            </button>
          </div>
        </Dialog>
      )}

      <div className={showSaveBar ? "[&>*]:!bottom-24" : ""}>
        <Toast text={toast} />
      </div>
    </>
  );
}
