"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, changeMemberRole, getMembers, suspendMember, unsuspendMember, USE_MOCK, warnMember, withdrawMember } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import {
  alertsOf,
  HistTone,
  isExpiring,
  matchFilter,
  Member,
  MEMBER_REASONS,
  memberMessage,
  MemberFilter,
  MEMBER_LIMIT,
  MemberHistory,
  MemberRole,
  ROLE_LABEL,
  ROLE_REASON_MAX,
  SUSPEND_LENGTHS,
  SuspendLen,
  suspendUntil,
  WARN_LIMIT,
  ymd,
} from "@/lib/admin-members";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { useAdmin } from "./AdminShell";
import { AdminApplications } from "./AdminApplications";
import { MemberNotificationLogs } from "./AdminNotificationLogs";

type ModalKind = "suspend" | "warn" | "unsuspend" | "withdraw" | "role" | null;

const ROLES: ["ALL" | MemberRole, string][] = [
  ["ALL", "전체"],
  ["PLAYER", "선수"],
  ["ORG", "구단"],
  ["HOST", "주최자"],
];
const FILTERS: [MemberFilter, string][] = [
  ["ALL", "전체"],
  ["ACTIVE", "정상"],
  ["SUSPENDED", "정지"],
  ["EXPIRING", "오늘 해제 예정"],
  ["WITHDRAWING", "탈퇴 대기"],
];
const HIST: Record<HistTone, string> = {
  warn: "bg-surface-2 text-ink",
  suspend: "bg-danger-soft text-danger",
  release: "bg-accent-soft text-accent",
  neutral: "bg-surface-2 text-dim",
};

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color,color] duration-200 ease-lfall";
const dangerBtn =
  "inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter,opacity] duration-200 ease-lfall hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const pill = (on: boolean) =>
  `inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
    on ? "border-danger bg-danger-soft text-danger" : "border-hair bg-surface text-ink"
  }`;

/** 서버 에러 코드 → 문구 (lftall-api #45). 상태가 바뀐 경우는 목록을 다시 읽어요 */
const MEMBER_ERRORS: Record<string, string> = {
  NOT_SUSPENDED: "이미 정지가 풀린 회원이에요. 목록을 다시 불러왔습니다.",
  ALREADY_WITHDRAWING: "이미 탈퇴 처리 중인 회원이에요. 목록을 다시 불러왔습니다.",
  MEMBER_WITHDRAWING: "탈퇴 처리 중인 회원은 경고 · 정지할 수 없어요. 목록을 다시 불러왔습니다.",
  NOT_FOUND: "회원을 찾을 수 없어요. 목록을 다시 불러왔습니다.",
};
const initialOf = (m: Member) => (m.role === "ORG" ? m.name.replace(/\s/g, "").slice(0, 2).toUpperCase() : m.name.slice(0, 1).toUpperCase());

function statusOf(m: Member): [string, string] {
  if (m.status === "SUSPENDED") return isExpiring(m) ? ["오늘 해제", "bg-accent-soft text-accent"] : ["정지", "bg-danger-soft text-danger"];
  if (m.status === "WITHDRAWING") return ["탈퇴 대기", "bg-surface-2 text-dim"];
  return ["정상", "bg-surface-2 text-ink"];
}

export function MembersBoard({ initial, initialFilter = "ALL" }: { initial: Member[]; initialFilter?: MemberFilter }) {
  const { me, isSuper } = useAdmin();
  const actor = `${isSuper ? "최고관리자" : "운영자"} ${me.name}`;

  const [items, setItems] = useState(initial);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<"ALL" | MemberRole>("ALL");
  const [filter, setFilter] = useState<MemberFilter>(initialFilter);
  const [selId, setSelId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [wide, setWide] = useState(true);

  const [modal, setModal] = useState<ModalKind>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [days, setDays] = useState<SuspendLen>("7");
  const [msg, setMsg] = useState<string | null>(null);
  const [memo, setMemo] = useState("");
  const [confirm, setConfirm] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [busy, setBusy] = useState(false);
  // 역할 변경 (#144) — 바꿀 역할 · 사유 · 서버가 막은 이유(활동 있음)
  const [newRole, setNewRole] = useState<MemberRole | null>(null);
  const [roleReason, setRoleReason] = useState("");
  const [roleError, setRoleError] = useState<string | null>(null);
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
    toastT.current = setTimeout(() => setToast(null), 2000);
  };

  // 서버 모드: 검색어 · 가입 유형은 서버에서 거르고 (최근 가입순 MEMBER_LIMIT 명), 상태 칩은 받은 목록에서 나눕니다 (칩마다 건수 표시)
  const q = query.trim().toLowerCase();
  const fetchArgs = useRef<{ q: string; role: "ALL" | MemberRole }>({ q: "", role: "ALL" });
  fetchArgs.current = { q: query.trim(), role };
  const reload = () => {
    const a = fetchArgs.current;
    return getMembers(null, { q: a.q || undefined, role: a.role === "ALL" ? undefined : a.role });
  };
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (USE_MOCK) return;
    let alive = true;
    const t = setTimeout(() => {
      reload().then(
        (xs) => alive && setItems(xs),
        () => alive && say("목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요")
      );
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, role]);
  const base = useMemo(
    () => items.filter((m) => (role === "ALL" || m.role === role) && (!q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))),
    [items, role, q]
  );
  const list = useMemo(() => base.filter((m) => matchFilter(m, filter)), [base, filter]);
  const sel = list.find((m) => m.memberId === selId) ?? list[0];

  const refocus = () => {
    setSelId(null);
    setTick((t) => t + 1);
  };
  const open = (k: Exclude<ModalKind, null>) => {
    setReason(null);
    setDays("7");
    setMsg(null);
    setMemo("");
    setConfirm("");
    setReasonError(false);
    setNewRole(null);
    setRoleReason("");
    setRoleError(null);
    setModal(k);
  };
  const message = msg ?? (sel && (modal === "warn" || modal === "suspend") ? memberMessage(modal, sel.name, reason, days) : "");
  const permBlocked = days === "PERM" && !isSuper;
  const note = (b: string) => b + (memo.trim() ? ` · ${memo.trim()}` : "");

  // 같은 회원에 머무르며 상세만 갱신합니다. 서버 모드는 목록을 다시 받아 처리자 · 시각 · 해제 시각을 서버 값으로 맞춥니다
  const settle = async (id: string, patch: Partial<Member>, hist: Omit<MemberHistory, "at" | "by">, text: string) => {
    const local = (xs: Member[]) =>
      xs.map((m) => (m.memberId === id ? { ...m, ...patch, history: [{ ...hist, at: new Date().toISOString(), by: actor }, ...m.history] } : m));
    if (USE_MOCK) setItems(local);
    else await reload().then(setItems, () => setItems(local));
    setSelId(id);
    setTick((t) => t + 1);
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
      say(MEMBER_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
      if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        await reload().then(setItems, () => {});
        setModal(null);
        setTick((t) => t + 1);
      }
    } finally {
      setBusy(false);
    }
  };

  const onSuspend = () =>
    sel &&
    !permBlocked &&
    (reason
      ? run(async () => {
          await suspendMember(null, sel.memberId, { days, reason, message, memo: memo.trim() });
          const label = days === "PERM" ? "영구 정지" : `정지 ${days}일`;
          await settle(
            sel.memberId,
            { status: "SUSPENDED", suspend: { days, until: days === "PERM" ? undefined : suspendUntil(Number(days)), reason, by: actor } },
            { action: label, tone: "suspend", note: note(reason) },
            `${sel.name} 계정을 ${label} 처리했습니다`
          );
        })
      : setReasonError(true));

  const onWarn = () =>
    sel &&
    (reason
      ? run(async () => {
          await warnMember(null, sel.memberId, { reason, message, memo: memo.trim() });
          const warns = sel.warns + 1;
          const auto = warns >= WARN_LIMIT;
          await settle(
            sel.memberId,
            auto
              ? { warns, status: "SUSPENDED", suspend: { days: "7", until: suspendUntil(7), reason: `경고 ${WARN_LIMIT}회 누적`, by: "자동" } }
              : { warns },
            { action: auto ? "경고 · 자동 정지 7일" : "경고", tone: auto ? "suspend" : "warn", note: note(reason) },
            auto ? `경고 ${WARN_LIMIT}회 누적으로 ${sel.name} 계정이 7일 정지됐습니다` : `${sel.name}에게 경고를 보냈습니다`
          );
        })
      : setReasonError(true));

  const onUnsuspend = () =>
    sel &&
    run(async () => {
      await unsuspendMember(null, sel.memberId, memo.trim());
      await settle(sel.memberId, { status: "ACTIVE", suspend: undefined }, { action: "정지 해제", tone: "release", note: note("수동 해제") }, `${sel.name} 정지를 해제했습니다`);
    });

  const onWithdraw = () =>
    sel &&
    isSuper &&
    confirm === sel.name &&
    run(async () => {
      await withdrawMember(null, sel.memberId, memo.trim());
      await settle(
        sel.memberId,
        { status: "WITHDRAWING", suspend: undefined, withdrawRequestedAt: new Date().toISOString() },
        { action: "탈퇴 처리", tone: "neutral", note: note("관리자 처리") },
        `${sel.name} 계정을 탈퇴 대기로 바꿨습니다`
      );
    });

  // 역할 변경 — 활동이 있으면 서버가 409 ROLE_HAS_ACTIVITY 로 막고 무엇이 있는지 알려 줘요. 창은 열어 둔 채 이유를 보여 줌
  const onRole = async () => {
    if (!sel || !newRole || busy) return;
    if (!roleReason.trim()) return setRoleError("사유를 적어 주세요.");
    setBusy(true);
    setRoleError(null);
    try {
      await changeMemberRole(null, sel.memberId, { role: newRole, reason: roleReason.trim() });
      const from = ROLE_LABEL[sel.role];
      await settle(
        sel.memberId,
        { role: newRole, profileId: undefined, verified: undefined },
        { action: "역할 변경", tone: "neutral", note: `${from} → ${ROLE_LABEL[newRole]} · ${roleReason.trim()}` },
        `${sel.name} 역할을 ${ROLE_LABEL[newRole]}(으)로 바꿨습니다. 다시 로그인해야 해요`
      );
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      if (code === "ROLE_HAS_ACTIVITY" || code === "SAME_ROLE" || code === "VALIDATION_FAILED") {
        setRoleError(e instanceof ApiError ? e.message : "바꿀 수 없어요.");
      } else {
        setModal(null);
        say(MEMBER_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
        if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
          await reload().then(setItems, () => {});
          setTick((t) => t + 1);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const roleIdx = ROLES.findIndex((r) => r[0] === role);
  const st = sel ? statusOf(sel) : null;
  const isOrg = sel?.role === "ORG";

  const ReasonChips = (
    <>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {MEMBER_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={reason === r}
            onClick={() => {
              setReason(r);
              setReasonError(false);
            }}
            className={pill(reason === r)}
          >
            {r}
          </button>
        ))}
      </div>
      {reasonError && <p className="mt-2 text-[13px] font-semibold text-danger">사유를 골라 주세요.</p>}
    </>
  );
  const MsgBox = (
    <label className="mt-4 block">
      <span className="mb-1.5 block text-[13px] font-semibold text-dim">회원에게 보낼 안내</span>
      <textarea value={message} onChange={(e) => setMsg(e.target.value.slice(0, 500))} rows={4} maxLength={500} className={`${field} block resize-y py-3 leading-relaxed`} />
    </label>
  );
  const MemoBox = (ph: string) => (
    <label className="mt-3 block">
      <span className="mb-1.5 block text-[13px] font-semibold text-dim">내부 메모 (선택 · 처리 기록에만 남음)</span>
      <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder={ph} className={`${field} h-11`} />
    </label>
  );
  const Cancel = (
    <button type="button" onClick={() => setModal(null)} className={`${ghost} hover:border-accent-fill hover:bg-surface-2`}>
      취소
    </button>
  );

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative block max-w-[420px] flex-[1_1_280px]">
            <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-dim">
              ⌕
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setTick((t) => t + 1);
              }}
              placeholder="닉네임 · 이메일로 찾기"
              className={`${field} h-10 !bg-bg pl-[34px]`}
            />
          </label>
          <div className="relative grid grid-cols-[repeat(4,minmax(64px,1fr))] rounded-control border border-hair bg-bg p-1">
            <span
              aria-hidden
              className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/4)] rounded-control bg-accent-soft transition-transform duration-[280ms] ease-lfall"
              style={{ transform: `translateX(${roleIdx * 100}%)` }}
            />
            {ROLES.map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={role === v}
                onClick={() => {
                  if (v !== role) {
                    setRole(v);
                    refocus();
                  }
                }}
                className={`relative inline-flex h-[30px] items-center justify-center whitespace-nowrap px-2.5 text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                  role === v ? "text-accent" : "text-dim"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map(([v, label]) => {
            const on = filter === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (!on) {
                    setFilter(v);
                    refocus();
                  }
                }}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{base.filter((m) => matchFilter(m, v)).length}</span>
              </button>
            );
          })}
          <span className="tabular ml-auto text-[13px] text-dim">
            {list.length}명{items.length >= MEMBER_LIMIT ? ` · 최근 가입 ${MEMBER_LIMIT}명까지 보여요, 더 찾으려면 검색하세요` : ""}
          </span>
        </div>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[300px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`gap-2 ${wide ? "sticky top-[88px] grid grid-cols-1 pb-0.5" : "flex overflow-x-auto overflow-y-hidden pb-3 [scrollbar-width:thin]"}`}>
          {list.map((m) => {
            const on = sel?.memberId === m.memberId;
            const s2 = statusOf(m);
            const org = m.role === "ORG";
            const badge =
              m.status === "ACTIVE" ? (m.warns ? [`경고 ${m.warns}`, "bg-surface-2 text-ink"] : ["정상", "bg-transparent text-dim"]) : s2;
            return (
              <button
                key={m.memberId}
                type="button"
                onClick={() => {
                  setSelId(m.memberId);
                  setTick((t) => t + 1);
                }}
                className={`flex flex-none items-center gap-3 rounded-card border bg-bg px-3.5 py-3 text-left transition-[border-color,box-shadow] duration-200 ease-lfall ${
                  wide ? "w-full" : "w-[min(280px,82vw)]"
                } ${on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"}`}
              >
                <span className={`flex h-[38px] w-[38px] flex-none items-center justify-center bg-accent-soft text-[13px] font-extrabold text-accent ${org ? "rounded-control" : "rounded-full"}`}>
                  {initialOf(m)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="min-w-0 truncate text-[15px] font-bold text-ink">{m.name}</span>
                    <span className="flex-none rounded-badge border border-hair px-1.5 text-[13px] font-semibold text-dim">{ROLE_LABEL[m.role]}</span>
                  </span>
                  <span className="tabular mt-0.5 block truncate text-[13px] text-dim">{m.email}</span>
                </span>
                <span className={`tabular flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${badge[1]}`}>{badge[0]}</span>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">조건에 맞는 회원이 없어요</div>
              <p className="mt-1.5 text-[13px] text-dim">검색어나 필터를 바꿔 보세요.</p>
            </div>
          )}
        </div>

        {sel && st && (
          <article
            key={`${sel.memberId}-${tick}`}
            className="grid overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="flex flex-wrap items-start gap-3.5 border-b border-hair px-4 py-5 sm:px-6 sm:py-[22px]">
              <span className={`flex h-12 w-12 flex-none sm:h-14 sm:w-14 items-center justify-center bg-accent-soft text-[17px] font-extrabold text-accent ${isOrg ? "rounded-control" : "rounded-full"}`}>
                {initialOf(sel)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-0 text-[22px] font-extrabold tracking-[-0.03em] text-ink [overflow-wrap:anywhere] sm:text-[26px]">{sel.name}</h2>
                  <span className="rounded-badge bg-accent-soft px-[9px] py-[3px] text-[13px] font-bold text-accent">{ROLE_LABEL[sel.role]}</span>
                  <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
                </div>
                <div className="tabular mt-1.5 text-[15px] text-dim [overflow-wrap:anywhere]">{sel.email}</div>
              </div>
              {sel.profileId && sel.role !== "HOST" && (
              <Link
                href={isOrg ? `/orgs/${sel.profileId}` : `/players/${sel.profileId}`}
                target="_blank"
                className="inline-flex h-9 flex-none items-center justify-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill max-sm:w-full"
              >
                {isOrg ? "구단 페이지" : "공개 프로필"} ↗
              </Link>
              )}
              {/* 주최자는 선수 · 구단 프로필이 없어요 */}
              {sel.status !== "WITHDRAWING" && sel.role !== "HOST" && (
              <Link
                href={`/admin/members/${sel.memberId}/profile`}
                className="inline-flex h-9 flex-none items-center justify-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill max-sm:w-full"
              >
                {isOrg ? "구단 정보 수정 · 숨기기" : "프로필 수정"}
              </Link>
              )}
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              {sel.status === "SUSPENDED" && sel.suspend && (
                <div className="grid gap-1 rounded-control border border-danger bg-danger-soft px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[15px] font-extrabold text-danger">{sel.suspend.days === "PERM" ? "영구 정지" : `${sel.suspend.days}일 정지 중`}</strong>
                    <span className="tabular text-[13px] text-danger">
                      {sel.suspend.days === "PERM" ? "해제 전까지" : `${adminTime(sel.suspend.until, true)} 자동 해제${sel.suspend.expiresToday ? " · 오늘" : ""}`}
                    </span>
                  </div>
                  <span className="text-[13px] text-ink">
                    {sel.suspend.reason} · {sel.suspend.by}
                  </span>
                </div>
              )}
              {sel.status === "WITHDRAWING" && (
                <div className="flex flex-wrap items-center gap-2 rounded-control border border-hair bg-surface-2 px-3.5 py-3 text-[13px] text-ink">
                  <strong className="font-extrabold">탈퇴 대기</strong>
                  <span className="tabular text-dim">{ymd(sel.withdrawRequestedAt)} 요청 · 30일 뒤 개인정보 삭제</span>
                </div>
              )}

              <section>
                <h3 className={`${h3} mb-2.5`}>기본 정보</h3>
                <dl className="grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
                  {[
                    ["가입", ymd(sel.joinedAt)],
                    ["마지막 접속", adminTime(sel.lastSeenAt, true)],
                    ["가입 방식", sel.loginMethod],
                    ["디스코드", sel.discord],
                    ["회원 ID", sel.memberId.toUpperCase()],
                    ...(isOrg ? [["구단 인증", sel.verified ? "인증 구단" : "미인증"]] : []),
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-3 border-b border-hair py-[11px]">
                      <dt className="w-[84px] flex-none text-[13px] text-dim">{k}</dt>
                      <dd className="tabular min-w-0 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>알림 설정</h3>
                  <span className="text-[13px] text-dim">
                    {sel.discord === "미연결" ? "디스코드 미연결 — DM 은 켜져 있어도 안 가요" : "사이트 알림은 항상 가요"}
                  </span>
                </div>
                <div className="grid border-t border-hair">
                  {alertsOf(sel).map((a) => (
                    <div key={a.id} className="flex items-center gap-3 border-b border-hair py-[11px]">
                      <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink">{a.label}</span>
                      <span className={`text-[13px] ${a.email ? "font-bold text-ink" : "text-dim"}`}>이메일 {a.email ? "켜짐" : "꺼짐"}</span>
                      <span className={`text-[13px] ${a.dm && sel.discord !== "미연결" ? "font-bold text-ink" : "text-dim"}`}>DM {a.dm ? "켜짐" : "꺼짐"}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h3 className={`${h3} mb-2.5`}>활동</h3>
                <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]">
                  {(
                    [
                      [isOrg ? "올린 공고" : "작성 공고", `${sel.postings}건`, false],
                      ["지원", `${sel.applies}건`, false],
                      ["받은 신고", `${sel.reportsReceived}건`, sel.reportsReceived >= 3],
                      ["경고", `${sel.warns} / ${WARN_LIMIT}`, sel.warns >= WARN_LIMIT - 1],
                    ] as const
                  ).map(([k, v, hot]) => (
                    <div key={k} className="rounded-control border border-hair bg-surface px-3.5 py-3">
                      <div className="text-[13px] text-dim">{k}</div>
                      <div className={`tabular mt-1 text-[17px] font-extrabold ${hot ? "text-danger" : "text-ink"}`}>{v}</div>
                    </div>
                  ))}
                </div>
              </section>

              {sel.role === "PLAYER" && <AdminApplications by="member" id={sel.memberId} />}

              <MemberNotificationLogs memberId={sel.memberId} />

              <section>
                <div className="mb-2.5 flex items-baseline gap-2">
                  <h3 className={h3}>제재 · 처리 이력</h3>
                  <span className="tabular text-[13px] text-dim">{sel.history.length}건</span>
                </div>
                {sel.history.length ? (
                  <div className="grid border-t border-hair">
                    {sel.history.map((h, i) => (
                      <div key={i} className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3 border-b border-hair py-3">
                        <span className="tabular text-[13px] text-dim">{adminTime(h.at)}</span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${HIST[h.tone]}`}>{h.action}</span>
                            <span className="text-[15px] text-ink">{h.note}</span>
                          </div>
                          <div className="mt-[3px] text-[13px] text-dim">{h.by}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-dim">받은 제재가 없습니다.</p>
                )}
              </section>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
              {isSuper && sel.status !== "WITHDRAWING" && (
                <button type="button" onClick={() => open("withdraw")} className="inline-flex h-9 items-center px-1 text-[13px] font-bold text-dim transition-colors duration-200 ease-lfall hover:text-danger">
                  탈퇴 처리
                </button>
              )}
              {/* 잘못 가입한 회원 역할 바꾸기 (#144) — 운영자 · 최고관리자 */}
              {sel.status !== "WITHDRAWING" && (
                <button type="button" onClick={() => open("role")} className="inline-flex h-9 items-center px-1 text-[13px] font-bold text-dim transition-colors duration-200 ease-lfall hover:text-ink">
                  역할 변경
                </button>
              )}
              <span className="flex-1" />
              {sel.status === "ACTIVE" && (
                <div className="flex flex-wrap gap-2.5">
                  <button type="button" onClick={() => open("warn")} className={`${ghost} hover:border-danger hover:text-danger`}>
                    경고
                  </button>
                  <button type="button" onClick={() => open("suspend")} className={dangerBtn}>
                    정지
                  </button>
                </div>
              )}
              {sel.status === "SUSPENDED" && (
                <button type="button" onClick={() => open("unsuspend")} className={primary} style={primaryShadow}>
                  정지 해제
                </button>
              )}
            </div>
          </article>
        )}
      </div>

      {modal === "suspend" && sel && (
        <Dialog onClose={() => setModal(null)} label="회원 정지">
          <h2 className={h3}>{sel.name} 정지</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">정지 기간 동안 로그인·지원·공고 등록이 막히고, 공개 프로필과 공고가 숨겨집니다.</p>
          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">정지 기간</span>
          <div className="flex flex-wrap gap-1.5">
            {SUSPEND_LENGTHS.map(([v, label]) => (
              <button key={v} type="button" aria-pressed={days === v} onClick={() => setDays(v)} className={`${pill(days === v)} px-3.5`}>
                {label}
              </button>
            ))}
          </div>
          {days === "PERM" && <p className="mt-2 text-[13px] font-semibold text-danger">영구 정지는 최고관리자만 할 수 있고, 해제 전까지 같은 이메일로 다시 가입할 수 없습니다.</p>}
          <span className="mt-4 block text-[13px] font-semibold text-dim">사유</span>
          {ReasonChips}
          {MsgBox}
          {MemoBox("예) 신고 r1 처리 연장 · 반복 스팸")}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={permBlocked || busy} onClick={onSuspend} className={dangerBtn}>
              {busy ? "처리 중…" : days === "PERM" ? "영구 정지" : `${days}일 정지`}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      {modal === "warn" && sel && (
        <Dialog onClose={() => setModal(null)} label="경고">
          <h2 className={h3}>{sel.name}에게 경고</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">
            지금 경고 <strong className="tabular text-ink">{sel.warns}회</strong>. {WARN_LIMIT}회가 되면 자동으로 7일 정지됩니다.
          </p>
          <div className="mt-3.5">{ReasonChips}</div>
          {MsgBox}
          {MemoBox("예) 공고 본문에 외부 연락처 기재")}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onWarn} className={dangerBtn}>
              {busy ? "처리 중…" : "경고 보내기"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      {modal === "unsuspend" && sel && (
        <Dialog onClose={() => setModal(null)} label="정지 해제">
          <h2 className={h3}>{sel.name} 정지를 해제할까요?</h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            바로 로그인할 수 있게 되고, 숨겨졌던 프로필·공고가 다시 공개됩니다. 회원에게 해제 알림이 갑니다.
          </p>
          {MemoBox("예) 이의 신청 확인 — 오인 신고")}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onUnsuspend} className={primary} style={primaryShadow}>
              {busy ? "처리 중…" : "정지 해제"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      {modal === "withdraw" && sel && (
        <Dialog onClose={() => setModal(null)} label="탈퇴 처리">
          <h2 className={h3}>{sel.name} 탈퇴 처리</h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            계정이 <strong className="text-ink">탈퇴 대기</strong>로 바뀌고 30일 뒤 개인정보가 삭제됩니다. 작성한 공고·지원 내역은 즉시 비공개 처리되며, 30일 안에는 최고관리자가 되돌릴 수 있습니다.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">
              확인을 위해 닉네임 <strong className="tabular text-ink">{sel.name}</strong>을 입력하세요
            </span>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className={`${field} h-11 focus:!border-danger focus:!shadow-[0_0_0_3px_var(--danger-soft)]`} />
          </label>
          {MemoBox("예) 본인 요청 (문의 #1042)")}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={confirm !== sel.name || busy} onClick={onWithdraw} className={dangerBtn}>
              {busy ? "처리 중…" : "탈퇴 처리"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      {modal === "role" && sel && (
        <Dialog onClose={() => setModal(null)} label="역할 변경">
          <h2 className={h3}>{sel.name} 역할 변경</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">
            지금 <strong className="text-ink">{ROLE_LABEL[sel.role]}</strong>. 그 역할로 쌓인 활동(프로필 저장 · 지원 · 클랜 · 공고 · 대회 글 등)이 없을 때만 바꿀 수 있어요.
          </p>
          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">바꿀 역할</span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ROLE_LABEL) as MemberRole[])
              .filter((r) => r !== sel.role)
              .map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={newRole === r}
                  onClick={() => {
                    setNewRole(r);
                    setRoleError(null);
                  }}
                  className={`${pill(newRole === r)} px-3.5`}
                >
                  {ROLE_LABEL[r]}
                </button>
              ))}
          </div>
          <label className="mt-4 block">
            <span className="mb-1.5 flex items-baseline justify-between text-[13px] font-semibold text-dim">
              <span>사유 (회원 알림 · 처리 기록에 남아요)</span>
              <span className="tabular">
                {roleReason.length}/{ROLE_REASON_MAX}
              </span>
            </span>
            <textarea
              value={roleReason}
              maxLength={ROLE_REASON_MAX}
              rows={3}
              onChange={(e) => {
                setRoleReason(e.target.value);
                setRoleError(null);
              }}
              placeholder="예) 주최자로 가입하려다 선수로 잘못 가입 (문의 메일 12/02)"
              className={`${field} resize-y py-2.5 leading-relaxed`}
            />
          </label>
          <p className="mt-2 text-[13px] leading-relaxed text-dim">
            바꾸면 그 회원은 로그아웃되고 다시 로그인하면 새 역할로 들어가요. 예전 빈 프로필 · 구단 정보는 지워져요.
          </p>
          {roleError && <p className="mt-2 text-[13px] font-semibold text-danger">{roleError}</p>}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={!newRole || busy} onClick={onRole} className={`${primary} disabled:cursor-not-allowed disabled:opacity-45`} style={primaryShadow}>
              {busy ? "처리 중…" : newRole ? `${ROLE_LABEL[newRole]}(으)로 바꾸기` : "역할을 고르세요"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </main>
  );
}
