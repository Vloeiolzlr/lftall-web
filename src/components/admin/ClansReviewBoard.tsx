"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, approveClan, getAdminClanApplications, rejectClan, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { daysSince } from "@/lib/admin-verify";
import {
  ClanApplication,
  CLAN_REJECT_REASONS,
  CLAN_REVIEW_ITEMS,
  clanRejectMessage,
  clanRisks,
  CLAN_TIER_ORDER,
  ClanReviewStatus,
  freshTeams,
  isLowActivity,
  leadGame,
  serverAge,
} from "@/lib/admin-clans";
import { gameLogoOf } from "@/components/EntityAvatar";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { useAdmin } from "./AdminShell";
import { setCount } from "@/lib/counts";

const TABS: [ClanReviewStatus, string][] = [
  ["PENDING", "대기"],
  ["REJECTED", "반려"],
  ["APPROVED", "승인"],
];
const STATE: Record<ClanReviewStatus, [string, string]> = {
  PENDING: ["심사 대기", "bg-surface-2 text-ink"],
  APPROVED: ["인증 클랜", "bg-accent-soft text-accent"],
  REJECTED: ["반려됨", "bg-danger-soft text-danger"],
};

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const lbl = "mb-1.5 block text-[13px] font-semibold text-dim";
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };

/** 서버 에러 코드 → 문구 (lftall-api #39) */
const CLAN_ERRORS: Record<string, string> = {
  ALREADY_DECIDED: "이미 다른 관리자가 처리한 신청이에요. 목록을 다시 불러왔습니다.",
  NOT_FOUND: "신청을 찾을 수 없어요. 목록을 다시 불러왔습니다.",
};

function Logo({ game, className }: { game: string; className: string }) {
  const src = gameLogoOf(game);
  return (
    <span
      aria-hidden
      className={`block flex-none border border-hair bg-white bg-center bg-no-repeat ${className}`}
      style={{ backgroundImage: src ? `url(${src})` : undefined }}
    />
  );
}

export function ClansReviewBoard({ initial }: { initial: ClanApplication[] }) {
  const { me, isSuper } = useAdmin();
  const actor = `${isSuper ? "최고관리자" : "운영자"} ${me.name}`;

  const [items, setItems] = useState(initial);
  // 사이드바 · 헤더 배지에 지금 대기 건수를 알립니다
  useEffect(() => setCount("admin:clans", items.filter((x) => x.status === "PENDING").length), [items]);
  const [tab, setTab] = useState<ClanReviewStatus>("PENDING");
  const [selId, setSelId] = useState<string | null>(null);
  // 클랜마다 펼친 팀 하나 (다른 클랜을 보고 와도 유지)
  const [teamOpen, setTeamOpen] = useState<Record<string, string>>({});
  const [tick, setTick] = useState(0);
  const [checked, setChecked] = useState<Record<string, Record<string, boolean>>>({});
  const [modal, setModal] = useState<"approve" | "reject" | null>(null);
  const [memo, setMemo] = useState("");
  const [reasons, setReasons] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [resubmit, setResubmit] = useState(true);
  const [reasonError, setReasonError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wide, setWide] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 1200);
    m();
    window.addEventListener("resize", m);
    return () => {
      window.removeEventListener("resize", m);
      clearTimeout(toastT.current);
    };
  }, []);

  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2400);
  };

  const list = useMemo(
    () =>
      items
        .filter((c) => c.status === tab)
        .sort((a, b) => (tab === "PENDING" ? a.submittedAt.localeCompare(b.submittedAt) : b.submittedAt.localeCompare(a.submittedAt))),
    [items, tab]
  );
  const sel = list.find((c) => c.clanId === selId) ?? list[0];
  const mine = sel ? checked[sel.clanId] ?? {} : {};
  const doneN = CLAN_REVIEW_ITEMS.filter((r) => mine[r.key]).length;
  const allChecked = !!sel && doneN === CLAN_REVIEW_ITEMS.length;
  const message = msg ?? (sel ? clanRejectMessage(sel, reasons, resubmit) : "");

  const pickTab = (v: ClanReviewStatus) => {
    if (v === tab) return;
    setTab(v);
    setSelId(null);
    setTick((t) => t + 1);
  };

  // 다음 대기 건으로 — 없으면 방금 처리한 건을 그 탭에서 보여 줍니다
  const show = (next: ClanApplication[], id?: string, status?: ClanReviewStatus) => {
    setItems(next);
    const pending = next.filter((c) => c.status === "PENDING").sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))[0];
    setSelId(pending ? pending.clanId : id ?? null);
    if (!pending && status) setTab(status);
    setTick((t) => t + 1);
  };
  // 서버 모드는 목록을 다시 받아 처리자 · 시각 · 결정 문구를 서버 값으로 맞춥니다
  const decide = async (id: string, patch: Partial<ClanApplication>, text: string) => {
    const local = () => show(items.map((c) => (c.clanId === id ? { ...c, ...patch } : c)), id, patch.status);
    if (USE_MOCK) local();
    else await getAdminClanApplications(null).then((next) => show(next, id, patch.status), local);
    setModal(null);
    say(text);
  };

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      say(CLAN_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
      if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        setModal(null);
        await getAdminClanApplications(null).then((next) => show(next), () => {});
      }
    } finally {
      setBusy(false);
    }
  };

  const onApprove = () =>
    sel &&
    run(async () => {
      await approveClan(null, sel.clanId, memo.trim());
      await decide(sel.clanId, { status: "APPROVED", decidedAt: new Date().toISOString(), decision: actor + (memo.trim() ? ` · ${memo.trim()}` : "") }, `[${sel.tag}] ${sel.name} 클랜을 승인했습니다`);
    });
  const onReject = () => {
    if (!sel) return;
    if (!reasons.length) {
      setReasonError(true);
      return;
    }
    run(async () => {
      await rejectClan(null, sel.clanId, { reasons, message, allowResubmit: resubmit });
      await decide(
        sel.clanId,
        { status: "REJECTED", decidedAt: new Date().toISOString(), decision: `${actor} · ${reasons.join(" · ")} · ${resubmit ? "재신청 가능" : "재신청 불가"}` },
        `[${sel.tag}] ${sel.name} 신청을 반려했습니다`
      );
    });
  };

  const st = sel ? STATE[sel.status] : null;
  const locked = !!sel && sel.status !== "PENDING";
  const low = !!sel && isLowActivity(sel);

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map(([v, label]) => {
            const on = tab === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => pickTab(v)}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{items.filter((c) => c.status === v).length}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[13px] text-dim">디스코드 봇 자동 확인을 통과한 신청만 올라와요 · 오래된 신청부터</span>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[300px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${wide ? "sticky top-[88px]" : ""}`}>
          {list.map((c) => {
            const on = sel?.clanId === c.clanId;
            const d = daysSince(c.submittedAt);
            const pend = c.status === "PENDING";
            const risk = clanRisks(c);
            return (
              <button
                key={c.clanId}
                type="button"
                onClick={() => {
                  if (!on) {
                    setSelId(c.clanId);
                    setTick((t) => t + 1);
                  }
                }}
                className={`flex min-w-0 items-center gap-3 rounded-card border bg-bg px-3.5 py-3 text-left transition-[border-color,box-shadow] duration-200 ease-lfall ${
                  on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"
                }`}
              >
                <Logo game={leadGame(c)} className="h-10 w-10 rounded-control bg-[length:72%]" />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="tabular flex-none text-[13px] font-extrabold tracking-[.04em] text-dim">[{c.tag}]</span>
                    <span className="min-w-0 truncate text-[15px] font-bold text-ink">{c.name}</span>
                    {c.kind === "ADD_TEAM" && <span className="flex-none rounded-badge bg-accent-soft px-1.5 text-[13px] font-bold text-accent">팀 추가</span>}
                  </span>
                  <span className="tabular mt-0.5 block truncate text-[13px] text-dim">
                    {c.teams.map((t) => t.game).join(" · ")} · 멤버 {c.discord.members}명
                  </span>
                  {pend && risk.length > 0 && <span className="mt-0.5 block text-[13px] font-bold text-danger">{risk.join(" · ")}</span>}
                </span>
                <span
                  className={`tabular flex-none self-start rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${
                    !pend ? "bg-surface-2 text-dim" : d >= 3 ? "bg-danger-soft text-danger" : d === 0 ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                  }`}
                >
                  {pend ? (d === 0 ? "오늘" : `${d}일${d >= 3 ? " 경과" : ""}`) : adminTime(c.decidedAt).split(" ")[0]}
                </span>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">{tab === "PENDING" ? "대기 중인 클랜 신청이 없어요" : "해당하는 신청이 없어요"}</div>
              <p className="mt-1.5 text-[13px] text-dim">새 신청이 오면 사이드바에 건수가 표시돼요.</p>
            </div>
          )}
        </div>

        {sel && st && (
          <article
            key={`${sel.clanId}-${tick}`}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="flex flex-wrap items-start gap-3.5 border-b border-hair px-4 py-5 sm:px-6 sm:py-[22px]">
              <Logo game={leadGame(sel)} className="h-12 w-12 rounded-card bg-[length:70%] sm:h-16 sm:w-16" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular text-[15px] font-extrabold tracking-[.04em] text-dim">[{sel.tag}]</span>
                  <h2 className="min-w-0 text-[22px] font-extrabold sm:text-[26px] tracking-[-0.03em] text-ink [overflow-wrap:anywhere]">{sel.name}</h2>
                  <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-semibold text-ink">클랜</span>
                  {sel.kind === "ADD_TEAM" && <span className="rounded-badge bg-accent-soft px-2 py-0.5 text-[13px] font-bold text-accent">팀 추가 신청</span>}
                  {sel.teams.map((t) => (
                    <span key={t.game} className="tabular inline-flex items-center gap-[5px] rounded-badge border border-hair py-px pl-[3px] pr-2 text-[13px] font-semibold text-dim">
                      <Logo game={t.game} className="h-4 w-4 rounded border-hair bg-[length:78%]" />
                      {t.game} · {t.server}
                    </span>
                  ))}
                </div>
                <p className={`mt-2.5 text-[15px] leading-relaxed ${sel.intro ? "text-ink" : "text-dim"}`}>{sel.intro || "소개를 적지 않았어요"}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              {sel.status === "REJECTED" && (
                <div className="grid gap-1 rounded-control border border-danger bg-danger-soft px-3.5 py-3">
                  <strong className="tabular text-[15px] font-extrabold text-danger">반려됨 · {adminTime(sel.decidedAt, true)}</strong>
                  <span className="text-[13px] text-ink">{sel.decision}</span>
                </div>
              )}
              {sel.status === "APPROVED" && (
                <div className="grid gap-1 rounded-control bg-accent-soft px-3.5 py-3">
                  <strong className="tabular text-[15px] font-extrabold text-accent">인증 클랜 · {adminTime(sel.decidedAt, true)}</strong>
                  <span className="text-[13px] text-ink">{sel.decision}</span>
                </div>
              )}

              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>{sel.kind === "ADD_TEAM" ? "새로 여는 팀" : "신청한 게임 팀"}</h3>
                  <span className="text-[13px] text-dim">
                    {sel.kind === "ADD_TEAM" ? "이미 인증된 클랜이에요 · 새 팀만 확인하면 돼요" : `${sel.teams.length}개 팀 · 승인하면 모든 팀이 함께 인증돼요`}
                  </span>
                </div>
                <div className="grid overflow-hidden rounded-card border border-hair">
                  {sel.teams.map((t, i) => {
                    const st: [string, string] = t.existing
                      ? ["운영 중", "bg-surface-2 text-dim"]
                      : sel.status === "APPROVED"
                        ? ["인증", "bg-accent-soft text-accent"]
                        : sel.status === "REJECTED"
                          ? ["반려", "bg-danger-soft text-danger"]
                          : ["신규", "bg-accent-soft text-accent"];
                    const roster = t.roster ?? [];
                    const order = CLAN_TIER_ORDER[t.game] ?? [];
                    const tn = (x: string) => x.split(" ")[0];
                    const counts = roster.reduce<Record<string, number>>((acc, [, , tier]) => ((acc[tn(tier)] = (acc[tn(tier)] || 0) + 1), acc), {});
                    const dist = Object.entries(counts).sort((x, y) => order.indexOf(y[0]) - order.indexOf(x[0]));
                    const hiFrom = Math.max(0, order.length - 3);
                    const sorted = [...roster].sort((x, y) => Number(y[0] === t.lead) - Number(x[0] === t.lead) || order.indexOf(tn(y[2])) - order.indexOf(tn(x[2])));
                    const isOpen = (teamOpen[sel.clanId] ?? "") === t.game;
                    return (
                      <div key={t.game} className={i ? "border-t border-hair" : ""}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setTeamOpen((o) => ({ ...o, [sel.clanId]: isOpen ? "" : t.game }))}
                          className={`flex w-full flex-wrap items-center gap-3 px-3 py-3 text-left sm:px-4 transition-colors duration-200 ease-lfall hover:bg-surface-2 ${isOpen || t.existing ? "bg-surface" : "bg-bg"}`}
                        >
                          <Logo game={t.game} className="h-10 w-10 rounded-control bg-[length:72%]" />
                          {/* 640px 미만: 팀 이름 · 팀원 줄이 로고 옆 한 줄을 다 쓰고, 레이팅 · 상태는 아래 줄로 */}
                          <span className="min-w-0 flex-1 max-sm:basis-[calc(100%-52px)]">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[15px] font-extrabold text-ink">{t.game} 팀</span>
                              <span className="tabular rounded-badge border border-hair px-1.5 text-[13px] font-bold text-dim">{t.server}</span>
                            </span>
                            <span className="tabular mt-0.5 block text-[13px] text-dim">
                              팀장 {t.lead} · 팀원 {roster.length || t.members}명 · {dist.slice(0, 2).map(([n, c]) => `${n} ${c}`).join(" · ") || "티어 정보 없음"}
                            </span>
                          </span>
                          <span className="tabular flex-none text-[13px] text-dim max-sm:ml-[52px]">{t.existing ? "기존 레이팅 유지" : "레이팅 1,000 · 배치 5경기"}</span>
                          <span className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
                          <span aria-hidden className={`flex-none text-[13px] text-dim transition-transform duration-[250ms] ease-lfall ${isOpen ? "rotate-180" : ""}`}>
                            ▾
                          </span>
                        </button>
                        {isOpen && (
                          <div className="grid grid-cols-1 gap-2.5 border-t border-hair bg-surface px-3 pb-3.5 pt-3 sm:px-4" style={{ animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both" }}>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="mr-0.5 text-[13px] font-bold text-dim">티어 분포</span>
                              {dist.map(([label, n]) => (
                                <span
                                  key={label}
                                  className={`tabular rounded-badge px-2 py-px text-[13px] font-bold ${order.indexOf(label) >= hiFrom ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink"}`}
                                >
                                  {label} {n}
                                </span>
                              ))}
                            </div>
                            <div className="grid gap-1.5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr))]">
                              {sorted.map(([nick, pos, tier]) => (
                                <div key={nick} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-0.5 rounded-control border border-hair bg-bg px-2.5 py-2">
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <span className="truncate text-[15px] font-bold text-ink">{nick}</span>
                                    {nick === t.lead && <span className="flex-none rounded-badge bg-accent-soft px-[5px] text-[13px] font-bold text-accent">팀장</span>}
                                  </span>
                                  <span className="tabular row-span-2 text-[15px] font-extrabold text-ink">{tier}</span>
                                  <span className="text-[13px] text-dim">{pos}</span>
                                </div>
                              ))}
                            </div>
                            <span className="text-[13px] text-dim">디스코드를 연결하고 게임 프로필을 등록한 클랜원 기준이에요 · 티어는 본인이 입력한 값이에요</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>디스코드 자동 확인</h3>
                  <span className="tabular text-[13px] text-dim">{adminTime(sel.discord.checkedAt)} 봇 확인</span>
                </div>
                <div className="mb-2.5 flex flex-wrap items-center gap-3 rounded-card border border-hair bg-surface px-4 py-3.5">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[14px] bg-[#5865F2] text-[15px] font-extrabold text-white">
                    {sel.discord.name.replace(/[^A-Za-z가-힣]/g, "").slice(0, 2).toUpperCase() || "D"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-extrabold text-ink">{sel.discord.name}</div>
                    <div className="tabular mt-0.5 text-[13px] text-dim">
                      서버 ID {sel.discord.serverId} · 초대 {sel.discord.inviter}
                    </div>
                  </div>
                </div>
                <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]">
                  {(
                    [
                      ["클랜원", `${sel.discord.members}명`, sel.discord.members < 10],
                      ["서버 생성", serverAge(sel.discord.createdAt), sel.discord.isNew],
                      ["최근 7일 활동", sel.discord.recentActivity ? "있음" : "없음", !sel.discord.recentActivity],
                      ["클랜장 권한", sel.discord.inviter.includes("주인") ? "서버 주인" : "관리자", false],
                    ] as const
                  ).map(([k, v, warn]) => (
                    <div key={k} className="grid gap-1 rounded-control border border-hair bg-surface px-3.5 py-3">
                      <span className="flex items-center gap-1.5 text-[13px] text-dim">
                        <span
                          className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[13px] font-extrabold ${
                            warn ? "bg-surface-2 text-ink" : "bg-accent-soft text-accent"
                          }`}
                        >
                          {warn ? "!" : "✓"}
                        </span>
                        {k}
                      </span>
                      <span className="tabular text-[17px] font-extrabold text-ink">{v}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>운영팀 확인</h3>
                  <span className="text-[13px] text-dim">모두 체크해야 승인할 수 있어요</span>
                </div>
                <div className="grid overflow-hidden rounded-card border border-hair">
                  {CLAN_REVIEW_ITEMS.map((r, i) => {
                    const on = locked ? sel.status === "APPROVED" : !!mine[r.key];
                    const note =
                      r.key === "impersonate"
                        ? sel.similar.length
                          ? `비슷한 이름: ${sel.similar.join(", ")}`
                          : "비슷한 이름의 구단·클랜이 없어요"
                        : r.key === "activity"
                          ? `생성 ${serverAge(sel.discord.createdAt)} · 최근 7일 활동 ${sel.discord.recentActivity ? "있음" : "없음"}${low ? " — 활동이 적어요" : ""}`
                          : r.note;
                    const warn = (r.key === "impersonate" && sel.similar.length > 0) || (r.key === "activity" && low);
                    return (
                      <button
                        key={r.key}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        disabled={locked}
                        onClick={() => setChecked((c) => ({ ...c, [sel.clanId]: { ...(c[sel.clanId] ?? {}), [r.key]: !on } }))}
                        className={`flex w-full items-start gap-3 px-4 py-[13px] text-left transition-[background-color] duration-200 ease-lfall disabled:cursor-default ${
                          i ? "border-t border-hair" : ""
                        }`}
                        style={{ background: on && !locked ? "color-mix(in srgb, var(--accent-fill) 5%, var(--bg))" : "var(--bg)" }}
                      >
                        <span
                          className={`flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[13px] font-extrabold text-accent-fill-ink transition-[background-color,border-color] duration-200 ease-lfall ${
                            on ? "border-accent-fill bg-accent-fill" : "border-hair bg-bg"
                          }`}
                        >
                          {on ? "✓" : ""}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold text-ink">{r.label}</span>
                          {note && <span className={`mt-0.5 block text-[13px] leading-[1.55] ${warn ? "text-danger" : "text-dim"}`}>{note}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 className={`${h3} mb-2.5`}>신청 정보</h3>
                <dl className="grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
                  {(
                    [
                      ["클랜장", sel.applicant],
                      ["신청일", adminTime(sel.submittedAt, true)],
                      ["신청 종류", sel.kind === "ADD_TEAM" ? "팀 추가 (인증 클랜)" : "새 클랜"],
                      ["시작 위치", "새 팀마다 레이팅 1,000 · 배치 5경기"],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="flex gap-3 border-b border-hair py-[11px]">
                      <dt className="w-[84px] flex-none text-[13px] text-dim">{k}</dt>
                      <dd className="tabular min-w-0 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>

            {sel.status === "PENDING" && (
              <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
                <span className={`tabular flex-1 max-sm:basis-full sm:min-w-[200px] text-[13px] font-semibold ${allChecked ? "text-accent" : "text-dim"}`}>
                  {allChecked ? "확인 완료 — 승인할 수 있어요" : `운영팀 확인 ${doneN} / ${CLAN_REVIEW_ITEMS.length}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReasons([]);
                    setMsg(null);
                    setResubmit(true);
                    setReasonError(false);
                    setModal("reject");
                  }}
                  className={`${ghost} justify-center hover:!border-danger hover:!bg-transparent hover:text-danger max-sm:flex-1`}
                >
                  반려
                </button>
                <button
                  type="button"
                  aria-disabled={!allChecked}
                  onClick={() => {
                    if (!allChecked) return;
                    setMemo("");
                    setModal("approve");
                  }}
                  className={`${primary} justify-center max-sm:flex-1 ${allChecked ? "" : "cursor-not-allowed opacity-45"}`}
                  style={primaryShadow}
                >
                  승인
                </button>
              </div>
            )}
          </article>
        )}
      </div>

      {modal === "approve" && sel && (
        <Dialog onClose={() => setModal(null)} maxWidth={500} label="클랜 승인">
          <h2 className={h3}>
            [{sel.tag}] {sel.name} 클랜을 승인할까요?
          </h2>
          <div className="mt-3.5 grid gap-1.5 rounded-control bg-surface-2 px-3.5 py-3 text-[15px] leading-[1.55] text-ink">
            <span>· &ldquo;인증 클랜&rdquo; 배지가 붙고 클랜 찾기에 공개돼요</span>
            <span>
              · {freshTeams(sel)
                .map((t) => `${t.game} ${t.server}`)
                .join(" · ")}{" "}
              클랜대전과 순위표가 열려요 (팀마다 레이팅 1,000 · 배치 5경기)
            </span>
            <span>· 클랜장에게 이메일과 디스코드 DM으로 알려요</span>
          </div>
          <label className="mt-3.5 block">
            <span className={lbl}>내부 메모 (선택 · 처리 기록에만 남음)</span>
            <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예) 서버 활동 꾸준함 · 부산 지역 대회 참가 이력" className={`${field} h-11`} />
          </label>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onApprove} className={primary} style={primaryShadow}>
              {busy ? "처리 중…" : "승인"}
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {modal === "reject" && sel && (
        <Dialog onClose={() => setModal(null)} maxWidth={540} label="클랜 신청 반려">
          <h2 className={h3}>클랜 신청 반려</h2>
          <p className="mt-1.5 text-[13px] text-dim">
            [{sel.tag}] {sel.name} · {sel.applicant}
          </p>
          <span className={`${lbl} mt-4`}>사유 (여러 개 선택 가능)</span>
          <div className="flex flex-wrap gap-1.5">
            {CLAN_REJECT_REASONS.map((r) => {
              const on = reasons.includes(r);
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setReasons((x) => (on ? x.filter((y) => y !== r) : [...x, r]));
                    setReasonError(false);
                  }}
                  className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                    on ? "border-danger bg-danger-soft text-danger" : "border-hair bg-surface text-ink"
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
          {reasonError && <p className="mt-2 text-[13px] font-semibold text-danger">사유를 하나 이상 골라 주세요.</p>}
          <label className="mt-4 block">
            <span className={lbl}>클랜장에게 보낼 안내</span>
            <textarea value={message} onChange={(e) => setMsg(e.target.value.slice(0, 500))} rows={6} maxLength={500} className={`${field} block resize-y py-3 leading-relaxed`} />
          </label>
          <button type="button" role="switch" aria-checked={resubmit} onClick={() => setResubmit((v) => !v)} className="mt-3 flex w-full items-center gap-2.5 text-left">
            <span className={`relative block h-[22px] w-[38px] flex-none rounded-full transition-[background-color] duration-200 ease-lfall ${resubmit ? "bg-accent-fill" : "bg-[var(--border)]"}`}>
              <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white transition-[left] duration-200 ease-lfall ${resubmit ? "left-[19px]" : "left-[3px]"}`} />
            </span>
            <span className="text-[15px] text-ink">
              고친 뒤 다시 신청할 수 있게 하기 <span className="text-dim">· 끄면 같은 디스코드 서버로 재신청 불가</span>
            </span>
          </button>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={onReject}
              className="inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90"
            >
              {busy ? "처리 중…" : "반려"}
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </main>
  );
}
