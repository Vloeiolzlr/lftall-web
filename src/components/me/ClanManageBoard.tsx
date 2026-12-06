"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, useLocaleRouter } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { formatAgo } from "@/i18n/format";
import { localePath, type Locale } from "@/i18n/config";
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
/** 봇 다시 초대에서 돌아왔을 때 (?discord=error&code=…) — 문구는 messages clanManage.botError.* */
const BOT_ERROR = ["DISCORD_WRONG_SERVER", "DISCORD_CANCELED", "NOT_CLAN_STAFF"];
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
  const t = useTranslations("clanManage");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const ago = (iso: string) => (locale === "ko" ? agoLabel(iso) : formatAgo(iso, locale));
  const num = (n: number) => n.toLocaleString(locale === "en" ? "en-US" : "ko-KR");
  /** 팀장 배지용 짧은 게임 이름 */
  const shortGame = (g: GameTitle) => (g === "오버워치 2" ? (locale === "en" ? "Overwatch" : "오버워치") : L(g));
  const router = useLocaleRouter();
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
    if (r === "invited") say(t("botInvited"));
    else {
      const code = sp.get("code") ?? "";
      say(BOT_ERROR.includes(code) ? t(`botError.${code}`) : t("botError.other"));
    }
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

  const say = (msg: string) => {
    clearTimeout(toastT.current);
    setToast(msg);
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

  const errText = (e: unknown, fallback = t("err.generic")) => (e instanceof ApiError ? e.message : fallback);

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
      say(ok ? t("toast.accepted", { name: r.nickname, game: L(reqGame(r)) }) : t("toast.rejected", { name: r.nickname }));
    }, 220);
  };

  const save = async () => {
    if (!isClanTag(draft.tag)) {
      say(t("err.tag"));
      return;
    }
    if (draft.discordInvite.trim() && !isDiscordInvite(draft.discordInvite)) {
      say(t("err.invite"));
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
      say(t("toast.saved"));
    } catch (e) {
      // 409 NAME_CHANGE_TOO_SOON · CLAN_TAG_TAKEN 등
      say(errText(e, t("err.save")));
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
      say(r.open ? t("toast.recOpened", { game: L(g) }) : t("toast.recClosed", { game: L(g) }));
    } catch (e) {
      say(errText(e, t("err.save")));
    } finally {
      setBusy(false);
    }
  };

  const CF = confirm && {
    kick: { title: t("cf.kick.title", { name: confirm.member?.nickname ?? "" }), body: t("cf.kick.body"), cta: t("cf.kick.cta"), danger: true, word: "" },
    promote: { title: t("cf.promote.title", { name: confirm.member?.nickname ?? "" }), body: t("cf.promote.body"), cta: t("cf.promote.cta"), danger: false, word: "" },
    demote: { title: t("cf.demote.title", { name: confirm.member?.nickname ?? "" }), body: t("cf.demote.body"), cta: t("cf.demote.cta"), danger: false, word: "" },
    transfer: { title: t("cf.transfer.title", { name: confirm.member?.nickname ?? "" }), body: t("cf.transfer.body"), cta: t("cf.transfer.cta"), danger: true, word: confirm.member?.nickname ?? "" },
    disband: { title: t("cf.disband.title", { name: clan.name }), body: t("cf.disband.body", { n: members.length }), cta: t("cf.disband.cta"), danger: true, word: clan.tag },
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
        say(t("toast.kicked", { name: m.nickname }));
      } else if ((confirm.kind === "promote" || confirm.kind === "demote") && m) {
        const role = confirm.kind === "promote" ? "STAFF" : "MEMBER";
        await setClanMemberRole(null, clan.clanId, m.playerId, role);
        setMembers((xs) => xs.map((x) => (x.playerId === m.playerId ? { ...x, role } : x)));
        say(confirm.kind === "promote" ? t("toast.promoted", { name: m.nickname }) : t("toast.demoted", { name: m.nickname }));
      } else if (confirm.kind === "transfer" && m) {
        await transferClanLeader(null, clan.clanId, m.playerId);
        say(t("toast.transferred", { name: m.nickname }));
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
      ["members", t("tab.members"), deptMembers.length, false],
      ["requests", t("tab.requests"), deptRequests.length, deptRequests.length > 0],
      ["recruit", t("tab.recruit"), initialRecruits.filter((r) => r.status === "OPEN").length, false],
      ["info", t("tab.info"), null, false],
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
              <span className="rounded-badge bg-ink px-2 py-0.5 text-[13px] font-extrabold text-bg">{isLeader ? t("role.LEADER") : t("role.STAFF")}</span>
              <span className="tabular text-[15px] font-extrabold tracking-[.04em] text-dim">[{saved.tag}]</span>
            </div>
            <h1 className="mt-1 text-[26px] font-extrabold sm:text-[32px] tracking-[-0.03em] text-ink">{t("title", { name: saved.name })}</h1>
          </div>
          <Link
            href={`/clans/${clan.clanId}`}
            className="inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
          >
            {t("viewClan")}
          </Link>
          {/* 팀 — 고르면 아래 탭 내용이 그 팀으로 바뀝니다 */}
          <div className="flex w-full flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-dim">{t("team")}</span>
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
                  {k === "ALL" ? t("all") : L(k)}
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
                {t("addTeam")}
              </button>
            )}
            {div && (
              <span className="tabular ml-auto text-[13px] text-dim">
                {t("divMeta", { server: div.server, rating: num(div.rating), league: L(div.league), lead: members.find((m) => m.playerId === div.leadId)?.nickname ?? "—" })}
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
                          <span className="block text-[15px] font-extrabold text-ink">{t("rec.title", { game: L(div.game) })}</span>
                          <span className="mt-0.5 block text-[13px] text-dim">
                            {rec.open ? t("rec.on") : t("rec.off")}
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
                      {busy ? t("saving") : t("rec.save")}
                    </button>
                  </div>
                  {rec.open && (
                    <div className="grid gap-3" style={{ animation: `lf-in-a .25s ${EASE} both` }}>
                      <div>
                        <span className="mb-1.5 block text-[13px] font-semibold text-dim">{t("rec.positions")}</span>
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
                                {L(p)}
                              </button>
                            );
                          })}
                        </div>
                        {posError && <p className="mt-1.5 text-[13px] font-semibold text-danger">{t("rec.posError")}</p>}
                      </div>
                      <label className="block max-w-[240px]">
                        <span className="mb-1.5 block text-[13px] font-semibold text-dim">{t("rec.minTier")}</span>
                        <select value={rec.minTier} onChange={(e) => setRec({ minTier: e.target.value })} className={input}>
                          {tiers.map((tr) => (
                            <option key={tr} value={tr}>
                              {L(tr)}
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
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} className={`${input} h-10 bg-surface pl-[34px]`} />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["ALL", t("all")],
                      ["STAFF", t("role.STAFF")],
                      ["MEMBER", t("role.MEMBER")],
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
                <span className="tabular ml-auto text-[13px] text-dim">{div ? t("teamCount", { game: L(div.game), n: deptMembers.length }) : ""}{t("memberCount", { n: members.length })}</span>
              </div>

              <div className={card}>
                <div className={`grid ${cols} gap-2 border-b border-hair px-3 py-2.5 sm:gap-3 sm:px-4 text-[13px] font-bold text-dim`}>
                  <span>{t("col.member")}</span>
                  <span>{t("col.role")}</span>
                  {wide && (
                    <>
                      <span>{t("col.wars")}</span>
                      <span>{t("col.joined")}</span>
                    </>
                  )}
                  <span />
                </div>
                {list.map((m, i) => {
                  const isMe = m.playerId === myPlayerId;
                  const open = menu === m.playerId;
                  const actions: { label: string; danger?: boolean; run: () => void }[] = [];
                  if (isLeader && m.role === "MEMBER") actions.push({ label: t("act.promote"), run: () => ask("promote", m) });
                  if (isLeader && m.role === "STAFF") actions.push({ label: t("act.demote"), run: () => ask("demote", m) });
                  if (isLeader && m.role !== "LEADER") actions.push({ label: t("act.transfer"), run: () => ask("transfer", m) });
                  const mg = gamesOf(m);
                  // 팀장 지정 · 한 팀에서만 빼기는 서버 API 가 아직 없어 목업에서만
                  if (USE_MOCK && isLeader && div && div.leadId !== m.playerId)
                    actions.unshift({
                      label: t("act.makeLead", { game: L(div.game) }),
                      run: () => {
                        // TODO: PATCH /api/clans/{id}/divisions/{game} { leadId }
                        setDivisions((xs) => xs.map((x) => (x.game === div.game ? { ...x, leadId: m.playerId } : x)));
                        setMenu(null);
                        say(t("toast.madeLead", { name: m.nickname, game: L(div.game) }));
                      },
                    });
                  if (m.role === "MEMBER" || (isLeader && m.role === "STAFF"))
                    actions.push(
                      USE_MOCK && div && mg.length > 1
                        ? {
                            label: t("act.removeFrom", { game: L(div.game) }),
                            danger: true,
                            run: () => {
                              // TODO: DELETE /api/clans/{id}/divisions/{game}/members/{playerId}
                              setMembers((xs) => xs.map((x) => { if (x.playerId !== m.playerId) return x; const g = { ...(x.games ?? {}) }; delete g[div.game]; return { ...x, games: g }; }));
                              setMenu(null);
                              say(t("toast.removedFrom", { name: m.nickname, game: L(div.game) }));
                            },
                          }
                        : { label: t("act.kick"), danger: true, run: () => ask("kick", m) }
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
                            {isMe && <span className="flex-none text-[13px] font-bold text-accent">{t("me")}</span>}
                            {isLead && (
                              <span className="flex-none rounded-badge border border-accent-fill px-1.5 text-[13px] font-bold text-accent">
                                {div ? t("lead") : leadOf.length > 1 ? t("leadN", { n: leadOf.length }) : t("leadOf", { game: shortGame(leadOf[0]) })}
                              </span>
                            )}
                          </span>
                          {div ? (
                            <span className="tabular mt-0.5 block text-[13px] text-dim">
                              {L(pos)} · {L(tier)}
                            </span>
                          ) : (
                            <span className="mt-[3px] flex items-center gap-1">
                              {mg.map((g) => (
                                <span key={g} title={L(g)}>
                                  <Avatar game={g} className="h-[18px] w-[18px] rounded bg-[length:78%]" />
                                </span>
                              ))}
                              <span className="ml-0.5 text-[13px] text-dim">{mg.length > 1 ? t("nTeams", { n: mg.length }) : L(mg[0])}</span>
                            </span>
                          )}
                        </span>
                      </div>
                      <span>
                        <span className={`inline-flex rounded-badge px-2 py-0.5 text-[13px] font-bold ${ROLE_CLS[m.role]}`}>{t(`role.${m.role}`)}</span>
                      </span>
                      {wide && (
                        <>
                          <span className="tabular text-[15px] font-semibold text-ink">{t("matches", { n: m.matches })}</span>
                          <span className="tabular text-[13px] text-dim">{monthLabel(m.joinedAt)}</span>
                        </>
                      )}
                      <div data-member-menu className="relative justify-self-end">
                        {!isMe && actions.length > 0 && (
                          <button
                            type="button"
                            aria-label={t("manageOf", { name: m.nickname })}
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
                {list.length === 0 && <div className="px-4 py-8 text-center text-[15px] text-dim">{t("noMembers")}</div>}
              </div>
              <p className="text-[13px] text-dim">
                {isLeader
                  ? t("leaderNote")
                  : t("staffNote")}
              </p>
            </>
          )}

          {tab === "requests" && (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[15px] font-bold text-ink">{t("req.waiting", { n: deptRequests.length })}</span>
                <span className="text-[13px] text-dim">{t("req.note")}</span>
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
                              {ago(r.when)} · {r.warMatches > 0 ? t("req.wars", { n: r.warMatches }) : t("req.noWars")}
                            </div>
                          </div>
                          <span
                            className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-bold ${
                              tOk && pOk ? "bg-accent-soft text-accent" : !tOk ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"
                            }`}
                          >
                            {tOk && pOk ? t("req.fit") : !tOk ? t("req.belowTier") : t("req.otherPos")}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center gap-[5px] rounded-badge bg-surface-2 py-px pl-[3px] pr-2 text-[13px] font-bold text-ink">
                            <Avatar game={g} className="h-4 w-4 rounded bg-[length:78%]" />
                            {t("teamOf", { game: L(g) })}
                          </span>
                          <span className={`rounded-badge px-2 py-0.5 text-[13px] font-bold ${pOk ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink"}`}>{L(r.position)}</span>
                          <span className={`tabular rounded-badge px-2 py-0.5 text-[13px] font-bold ${tOk ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}>{L(r.tier)}</span>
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
                            {t("req.decline")}
                          </button>
                          <button
                            type="button"
                            disabled={!!leaving}
                            onClick={() => decide(r, true)}
                            className="inline-flex h-10 flex-1 items-center justify-center rounded-control bg-accent-fill text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                          >
                            {t("req.accept")}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
                  <div className="text-[17px] font-extrabold text-ink">{t("req.empty")}</div>
                  <p className="mt-1.5 text-[15px] text-dim">{t("req.emptyNote")}</p>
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
                <h2 className="text-[17px] font-extrabold text-ink">{t("info.basics")}</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
                  <label className="block">
                    <span className="mb-1.5 block text-[15px] font-semibold text-ink">{t("info.name")}</span>
                    <input value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={24} className={input} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[15px] font-semibold text-ink">{t("info.tag")}</span>
                    <input
                      value={draft.tag}
                      onChange={(e) => set({ tag: e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 5) })}
                      maxLength={5}
                      className={`${input} tabular font-extrabold tracking-[.04em]`}
                    />
                  </label>
                </div>
                <p className={`-mt-2 text-[13px] ${renamed ? "text-ink" : "text-dim"}`}>
                  {renamed ? t("info.renamed") : t("info.canRename")}
                </p>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline gap-2">
                    <span className="text-[15px] font-semibold text-ink">{t("info.intro")}</span>
                    <span className="tabular ml-auto text-[13px] text-dim">{draft.intro.length} / 60</span>
                  </span>
                  <input value={draft.intro} onChange={(e) => set({ intro: e.target.value.slice(0, 60) })} className={input} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold text-ink">{t("info.schedule")}</span>
                  <input value={draft.schedule} onChange={(e) => set({ schedule: e.target.value })} maxLength={40} className={input} />
                </label>
                {/* 로고는 고르면 바로 올라가고, 저장해야 클랜에 반영돼요 ("" = 지움) */}
                <ClanLogoPicker
                  value={draft.logoUrl || null}
                  onChange={(url) => set({ logoUrl: url ?? "" })}
                  game={clan.game}
                  tag={saved.tag}
                  hint={t("info.logoHint")}
                />
              </section>

              <section className={`${card} grid gap-3 p-4 sm:p-6`}>
                <h2 className="text-[17px] font-extrabold text-ink">{t("info.discord")}</h2>
                <div className="flex flex-wrap items-center gap-3 rounded-card border border-hair bg-bg px-4 py-3.5">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[14px] bg-[#5865F2] text-[15px] font-extrabold text-white">
                    {(bot?.name ?? saved.name).replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "DC"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-extrabold text-ink">{bot?.name ?? (bot === undefined ? t("info.checking") : t("info.discord"))}</div>
                    <div className="tabular mt-0.5 text-[13px] text-dim">
                      {bot === undefined
                        ? t("info.botChecking")
                        : bot === null
                          ? t("info.botFailed")
                          : bot.botPresent
                            ? t("info.botOk", { n: bot.members ?? 0 })
                            : t("info.botMissing")}
                    </div>
                  </div>
                  {bot && bot.botPresent && <span className="flex-none rounded-badge bg-accent-soft px-2 py-0.5 text-[13px] font-bold text-accent">{t("info.ok")}</span>}
                  {bot && !bot.botPresent && (
                    <button
                      type="button"
                      onClick={() => !USE_MOCK && window.location.assign(clanBotInviteUrl(clan.clanId, localePath("/me/clan", locale)))}
                      className="inline-flex h-10 flex-none items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                    >
                      {t("reinvite")}
                    </button>
                  )}
                </div>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline gap-2">
                    <span className="text-[15px] font-semibold text-ink">{t("info.inviteLink")}</span>
                    <span className="text-[13px] text-dim">{t("info.membersOnly")}</span>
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
                  {t("info.inviteNote")}
                </span>
              </section>

              <section className="flex flex-wrap items-center gap-3 rounded-card border border-danger bg-danger-soft px-4 py-[18px] sm:px-6">
                <div className="min-w-[200px] flex-1">
                  <strong className="block text-[15px] font-extrabold text-danger">{t("info.disband")}</strong>
                  <span className="mt-0.5 block text-[13px] text-ink">{t("info.disbandNote")}</span>
                </div>
                <button
                  type="button"
                  onClick={() => ask("disband")}
                  className="inline-flex h-10 items-center rounded-control border border-danger bg-bg px-3.5 text-[15px] font-bold text-danger transition-[background-color,color] duration-200 ease-lfall hover:bg-danger hover:text-white"
                >
                  {t("info.disbandBtn")}
                </button>
              </section>
            </div>
          )}
        </div>
      </main>

      {showSaveBar && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hair bg-surface shadow-[0_-8px_24px_rgba(16,16,16,.08)]" style={{ animation: `lf-in-a .25s ${EASE} both` }}>
          <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-2.5 px-4 py-3 sm:px-6">
            <span className="basis-full text-[13px] font-semibold text-ink sm:flex-1 sm:basis-auto sm:text-[15px]">{t("unsaved")}</span>
            <button
              type="button"
              onClick={() => {
                setDraft(saved);
                setPosError(false);
              }}
              className={ghost}
            >
              {t("discard")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={save}
              className="inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            >
              {busy ? t("saving") : t("saveChanges")}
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
                {t.rich("typeToConfirm", { word: CF.word, b: (c) => <strong className="text-ink">{c}</strong> })}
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
              {busy ? t("working") : CF.cta}
            </button>
            <button type="button" onClick={() => setConfirm(null)} className={ghost}>
              {t("cancel")}
            </button>
          </div>
        </Dialog>
      )}

      {addOpen && (
        <Dialog onClose={() => setAddOpen(false)} maxWidth={480} label={t("add.title")}>
          <h2 className="text-[17px] font-extrabold text-ink">{t("add.title")}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">
            {USE_MOCK ? t("add.mockNote") : t("add.reviewNote")}
            {t("add.startNote", { n: num(CLAN_START_RATING) })}
          </p>
          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">{t("add.game")}</span>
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
                <span className="text-[15px] font-bold text-ink">{L(g)}</span>
              </button>
            ))}
          </div>
          <span className="mb-1.5 mt-3.5 block text-[13px] font-semibold text-dim">{t("add.server")}</span>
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
              <span className="min-w-[200px] flex-1 text-[13px] text-ink">{t("add.botMissing")}</span>
              <button
                type="button"
                onClick={() => window.location.assign(clanBotInviteUrl(clan.clanId, localePath("/me/clan", locale)))}
                className="inline-flex h-10 flex-none items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              >
                {t("reinvite")}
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
                    say(t("toast.addRequested", { game: L(g) }));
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
                say(t("toast.added", { game: L(g) }));
              }}
              className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
            >
              {USE_MOCK ? t("add.create") : busy ? t("sending") : t("add.request")}
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              {t("cancel")}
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
