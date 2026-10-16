"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  USE_MOCK,
  cancelAdminInvite,
  changeAdminLevel,
  getAdminAccounts,
  getAuditLog,
  inviteAdmin,
  resendAdminInvite,
  resetAdminTwoFactor,
  setAdminActive,
} from "@/lib/api";
import { AdminLevel, AuditTone, adminTime } from "@/lib/admin";
import { AdminAccount, ADMIN_ACCOUNT_ERRORS, LEVEL_OPTIONS, levelLabel, PERMISSIONS } from "@/lib/admin-admins";
import { AuditEntry } from "@/lib/admin-audit";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { useAdmin } from "./AdminShell";
import { EntityAvatar } from "@/components/EntityAvatar";

type Tab = "ALL" | AdminLevel | "INVITED";
type ModalKind = "invite" | "level" | "toggle" | null;

const TABS: [Tab, string][] = [
  ["ALL", "전체"],
  ["SUPER", "최고관리자"],
  ["OPERATOR", "운영자"],
  ["INVITED", "초대 대기"],
];
const TONE: Record<AuditTone, string> = {
  approve: "bg-accent-soft text-accent",
  reject: "bg-danger-soft text-danger",
  suspend: "bg-danger-soft text-danger",
  hide: "bg-surface-2 text-ink",
  banner: "bg-surface-2 text-ink",
};

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const lbl = "mb-1.5 block text-[13px] font-semibold text-dim";
const field =
  "h-11 w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-default disabled:opacity-45 disabled:hover:brightness-100";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const quiet = "inline-flex h-9 items-center px-1 text-[13px] font-bold text-dim transition-colors duration-200 ease-lfall";

// 목업 모드에서 화면만 바꿀 때 쓰는 시각 (서버 모드는 처리 뒤 목록을 다시 읽어 서버 값을 씀)
const nowIso = () => new Date().toISOString();
const plus72h = () => new Date(Date.now() + 72 * 3600 * 1000).toISOString();
const avatarCls = (l: AdminLevel) => (l === "SUPER" ? "bg-ink text-bg" : "bg-accent-soft text-accent");
const levelCls = (l: AdminLevel) => (l === "SUPER" ? "bg-ink text-bg" : "bg-surface-2 text-ink");
const stateOf = (a: AdminAccount): [string, string] =>
  a.status === "INVITED" ? ["초대 대기", "bg-accent-soft text-accent"] : a.status === "DISABLED" ? ["비활성", "bg-surface-2 text-dim"] : ["활성", "bg-accent-soft text-accent"];

function LevelPicker({ value, onChange }: { value: AdminLevel; onChange: (v: AdminLevel) => void }) {
  return (
    <div role="radiogroup" className="grid gap-1.5">
      {LEVEL_OPTIONS.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex w-full items-start gap-3 rounded-control border px-3.5 py-3 text-left transition-[border-color,background-color] duration-200 ease-lfall ${
              on ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface"
            }`}
          >
            <span className={`relative mt-0.5 block h-[18px] w-[18px] flex-none rounded-full border-2 transition-[border-color] duration-200 ${on ? "border-accent-fill" : "border-hair"}`}>
              <span className={`absolute inset-[3px] rounded-full bg-accent-fill transition-transform duration-200 ease-lfall ${on ? "scale-100" : "scale-0"}`} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-ink">{o.label}</span>
              <span className="mt-0.5 block text-[13px] leading-normal text-dim">{o.desc}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function AdminsBoard({ initial }: { initial: AdminAccount[] }) {
  const { me, isSuper } = useAdmin();
  const actor = `${isSuper ? "최고관리자" : "운영자"} ${me.name}`;

  const [items, setItems] = useState(initial);
  const [tab, setTab] = useState<Tab>("ALL");
  const [selId, setSelId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [wide, setWide] = useState(true);
  const [modal, setModal] = useState<ModalKind>(null);
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invLevel, setInvLevel] = useState<AdminLevel>("OPERATOR");
  const [invTried, setInvTried] = useState(false);
  const [newLevel, setNewLevel] = useState<AdminLevel>("OPERATOR");
  const [busy, setBusy] = useState(false);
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

  const inTab = (a: AdminAccount, t: Tab) => t === "ALL" || (t === "INVITED" ? a.status === "INVITED" : a.level === t && a.status !== "INVITED");
  const list = useMemo(
    () =>
      items
        .filter((a) => inTab(a, tab))
        .sort((a, b) => Number(a.status === "DISABLED") - Number(b.status === "DISABLED") || (a.level === "SUPER" ? -1 : 1) - (b.level === "SUPER" ? -1 : 1)),
    [items, tab]
  );
  const sel = list.find((a) => a.adminId === selId) ?? list[0];
  const activeSupers = items.filter((a) => a.level === "SUPER" && a.status === "ACTIVE").length;
  const self = sel?.adminId === me.adminId;
  const lastSuper = !!sel && sel.level === "SUPER" && sel.status === "ACTIVE" && activeSupers <= 1;
  // 최근 처리 5건 — 처리 기록의 관리자 이름("운영자 민지")으로 찾아요. 등급 · 이름을 바꾸기 전 기록은 안 잡힐 수 있어요
  const [recent, setRecent] = useState<AuditEntry[]>([]);
  const recentActor = sel && sel.status !== "INVITED" ? `${levelLabel(sel.level)} ${sel.name}` : null;
  useEffect(() => {
    if (!recentActor) return setRecent([]);
    let live = true;
    getAuditLog(null, { range: "ALL", actor: recentActor })
      .then((xs) => live && setRecent(xs.slice(0, 5)))
      .catch(() => live && setRecent([]));
    return () => {
      live = false;
    };
  }, [recentActor]);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invEmail.trim());
  const dup = items.some((a) => a.email.toLowerCase() === invEmail.trim().toLowerCase());
  const invError = !invName.trim() ? "이름을 입력해 주세요." : !emailOk ? "이메일 형식을 확인해 주세요." : dup ? "이미 등록된 관리자 이메일입니다." : null;

  /** 서버 모드: 처리 뒤 목록을 다시 읽어요 (누가 · 언제를 서버가 정함) */
  const reload = async () => {
    setItems(await getAdminAccounts(null));
    setTick((t) => t + 1);
  };
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      say(ADMIN_ACCOUNT_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
      // 상태가 이미 바뀐 경우 등 — 최신 목록으로 맞춤
      if (!USE_MOCK && e instanceof ApiError && e.status === 409) {
        setModal(null);
        await reload().catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  };
  /** 목업: 화면에서 직접 고침 / 서버: 다시 읽기 */
  const update = async (id: string, p: Partial<AdminAccount>) => {
    if (!USE_MOCK) return reload();
    setItems((xs) => xs.map((a) => (a.adminId === id ? { ...a, ...p } : a)));
    setTick((t) => t + 1);
  };

  const onInvite = () => {
    if (invError) {
      setInvTried(true);
      return;
    }
    run(async () => {
      const { adminId } = await inviteAdmin(null, { name: invName.trim(), email: invEmail.trim(), level: invLevel });
      const na: AdminAccount = {
        adminId, name: invName.trim(), email: invEmail.trim(), level: invLevel, status: "INVITED", twoFactor: false,
        invite: { at: nowIso(), by: actor, expires: plus72h() },
      };
      if (USE_MOCK) setItems((xs) => [...xs, na]);
      else await reload();
      setTab("ALL");
      setSelId(adminId);
      setTick((t) => t + 1);
      setModal(null);
      say(`${na.email}로 초대 메일을 보냈습니다`);
    });
  };
  const onResend = () =>
    sel &&
    run(async () => {
      await resendAdminInvite(null, sel.adminId);
      await update(sel.adminId, { invite: { at: nowIso(), by: actor, expires: plus72h() } });
      say("초대 메일을 다시 보냈습니다 · 72시간 유효");
    });
  const onLevel = () =>
    sel &&
    newLevel !== sel.level &&
    run(async () => {
      await changeAdminLevel(null, sel.adminId, newLevel);
      await update(sel.adminId, { level: newLevel });
      setModal(null);
      say(`${sel.name} 등급을 ${levelLabel(newLevel)}(으)로 바꿨습니다`);
    });
  const onToggle = () =>
    sel &&
    run(async () => {
      if (sel.status === "INVITED") {
        await cancelAdminInvite(null, sel.adminId);
        if (USE_MOCK) setItems((xs) => xs.filter((a) => a.adminId !== sel.adminId));
        else await reload();
        setSelId(null);
        setTick((t) => t + 1);
        setModal(null);
        say("초대를 취소했습니다");
        return;
      }
      const off = sel.status === "ACTIVE";
      await setAdminActive(null, sel.adminId, !off);
      await update(sel.adminId, off ? { status: "DISABLED", disabled: { at: nowIso(), by: actor, reason: "" } } : { status: "ACTIVE", disabled: undefined, twoFactor: false });
      setModal(null);
      say(off ? `${sel.name} 계정을 비활성화했습니다` : `${sel.name} 계정을 다시 켰습니다`);
    });
  const onReset2fa = () =>
    sel &&
    run(async () => {
      await resetAdminTwoFactor(null, sel.adminId);
      await update(sel.adminId, { twoFactor: false });
      say(`${sel.name}의 2단계 인증을 초기화했습니다 · 다음 로그인 때 다시 설정합니다`);
    });

  const st = sel ? stateOf(sel) : null;
  const facts: [string, string, boolean?][] = !sel
    ? []
    : sel.status === "INVITED"
      ? [
          ["초대일", adminTime(sel.invite?.at)],
          ["초대한 사람", sel.invite?.by ?? ""],
          ["링크 만료", adminTime(sel.invite?.expires)],
          ["2단계 인증", "첫 로그인 때 등록"],
        ]
      : [
          ["등록일", adminTime(sel.joinedAt, true).slice(0, 10)],
          ["마지막 로그인", adminTime(sel.lastLoginAt)],
          ["접속 IP", sel.lastLocation || "-"],
          ["2단계 인증", sel.twoFactor ? "켜짐 · 인증 앱" : "꺼짐", !sel.twoFactor],
        ];
  const isSuperRow = sel?.level === "SUPER";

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
                onClick={() => {
                  if (!on) {
                    setTab(v);
                    setSelId(null);
                    setTick((t) => t + 1);
                  }
                }}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{items.filter((a) => inTab(a, v)).length}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[13px] text-dim">관리자 페이지는 /admin 주소로만 들어올 수 있고, 로그인 시 2단계 인증이 필요합니다</span>
        <button
          type="button"
          onClick={() => {
            setInvName("");
            setInvEmail("");
            setInvLevel("OPERATOR");
            setInvTried(false);
            setModal("invite");
          }}
          className="ml-auto inline-flex h-10 items-center rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
        >
          + 관리자 초대
        </button>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[340px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${wide ? "sticky top-[88px]" : ""}`}>
          {list.map((a) => {
            const on = sel?.adminId === a.adminId;
            return (
              <button
                key={a.adminId}
                type="button"
                onClick={() => {
                  if (!on) {
                    setSelId(a.adminId);
                    setTick((t) => t + 1);
                  }
                }}
                className={`flex min-w-0 items-center gap-3 rounded-card border bg-bg px-3.5 py-3 text-left transition-[border-color,box-shadow] duration-200 ease-lfall ${
                  on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"
                } ${a.status === "DISABLED" ? "opacity-65" : ""}`}
              >
                <EntityAvatar admin className={`flex h-[38px] w-[38px] flex-none items-center justify-center rounded-full border border-hair text-[13px] font-extrabold ${avatarCls(a.level)}`} fallback={a.name.slice(0, 1)} />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="min-w-0 truncate text-[15px] font-bold text-ink">{a.name}</span>
                    {a.adminId === me.adminId && <span className="flex-none text-[13px] font-bold text-accent">나</span>}
                  </span>
                  <span className="tabular mt-0.5 block truncate text-[13px] text-dim">{a.email}</span>
                </span>
                <span className="grid flex-none justify-items-end gap-1">
                  <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${levelCls(a.level)}`}>{levelLabel(a.level)}</span>
                  {a.status !== "ACTIVE" && (
                    <span className={`text-[13px] font-semibold ${a.status === "INVITED" ? "text-accent" : "text-dim"}`}>{a.status === "INVITED" ? "초대 대기" : "비활성"}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {sel && st && (
          <article
            key={`${sel.adminId}-${tick}`}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="flex flex-wrap items-start gap-3.5 border-b border-hair px-4 py-5 sm:px-6 sm:py-[22px]">
              <EntityAvatar admin className={`flex h-12 w-12 flex-none sm:h-14 sm:w-14 items-center justify-center rounded-full border border-hair text-[17px] font-extrabold ${avatarCls(sel.level)}`} fallback={sel.name.slice(0, 1)} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-0 text-[22px] font-extrabold tracking-[-0.03em] text-ink [overflow-wrap:anywhere] sm:text-[26px]">{sel.name}</h2>
                  <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${levelCls(sel.level)}`}>{levelLabel(sel.level)}</span>
                  <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
                </div>
                <div className="tabular mt-1.5 text-[15px] text-dim [overflow-wrap:anywhere]">{sel.email}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              {sel.status === "INVITED" && sel.invite && (
                <div className="flex flex-wrap items-center gap-2.5 rounded-control border border-accent-fill bg-accent-soft px-3.5 py-3">
                  <strong className="text-[15px] font-extrabold text-accent">초대 수락 대기</strong>
                  <span suppressHydrationWarning className="tabular text-[13px] text-ink">
                    {adminTime(sel.invite.at)} · {sel.invite.by} · {adminTime(sel.invite.expires)}까지 유효
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onResend}
                    className="ml-auto inline-flex h-8 items-center rounded-control border border-accent-fill bg-bg px-2.5 text-[13px] font-bold text-accent"
                  >
                    초대 메일 다시 보내기
                  </button>
                </div>
              )}
              {sel.status === "DISABLED" && sel.disabled && (
                <div className="grid gap-1 rounded-control border border-hair bg-surface-2 px-3.5 py-3">
                  <strong className="text-[15px] font-extrabold text-ink">비활성 계정</strong>
                  <span suppressHydrationWarning className="tabular text-[13px] text-dim">
                    {[adminTime(sel.disabled.at), sel.disabled.by, sel.disabled.reason].filter(Boolean).join(" · ")}
                  </span>
                </div>
              )}

              <section>
                <h3 className={`${h3} mb-2.5`}>계정</h3>
                <dl className="grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
                  {facts.map(([k, v, warn]) => (
                    <div key={k} className="flex gap-3 border-b border-hair py-[11px]">
                      <dt className="w-24 flex-none text-[13px] text-dim">{k}</dt>
                      <dd suppressHydrationWarning className={`tabular min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere] ${warn ? "text-danger" : "text-ink"}`}>{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>권한</h3>
                  <span className="text-[13px] text-dim">등급별로 고정입니다 · 강조된 칸이 이 계정의 등급</span>
                </div>
                <div className="overflow-x-auto rounded-control border border-hair">
                  <table className="w-full min-w-[420px] border-collapse text-[15px]">
                    <thead>
                      <tr className="bg-surface-2">
                        <th className="px-3.5 py-2.5 text-left text-[13px] font-bold text-dim">할 수 있는 일</th>
                        <th className={`w-24 px-2 py-2.5 text-center text-[13px] font-extrabold ${isSuperRow ? "text-accent" : "text-dim"}`}>최고관리자</th>
                        <th className={`w-24 px-2 py-2.5 text-center text-[13px] font-extrabold ${isSuperRow ? "text-dim" : "text-accent"}`}>운영자</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PERMISSIONS.map(([label, sp, op]) => (
                        <tr key={label} className="border-t border-hair">
                          <td className="px-3.5 py-2.5 text-ink">{label}</td>
                          <td className={`px-2 py-2.5 text-center font-extrabold ${sp ? "text-accent" : "text-dim"} ${isSuperRow ? "bg-accent-soft" : ""}`}>{sp ? "✓" : "—"}</td>
                          <td className={`px-2 py-2.5 text-center font-extrabold ${op ? "text-accent" : "text-dim"} ${isSuperRow ? "" : "bg-accent-soft"}`}>{op ? "✓" : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex items-baseline gap-2">
                  <h3 className={h3}>최근 처리</h3>
                  <span className="tabular text-[13px] text-dim">{recent.length}건</span>
                </div>
                {recent.length ? (
                  <div className="grid grid-cols-1 border-t border-hair">
                    {recent.map((l) => (
                      <div key={l.id} className="grid grid-cols-[80px_minmax(0,1fr)] items-center gap-2.5 border-b border-hair py-[11px] sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-3">
                        <span suppressHydrationWarning className="tabular text-[13px] text-dim">
                          {adminTime(l.at)}
                        </span>
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-bold ${TONE[l.tone]}`}>{l.action}</span>
                          <span className="min-w-0 truncate text-[15px] text-ink">{l.target}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-dim">처리 기록이 없습니다.</p>
                )}
              </section>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
              {!self && !lastSuper && (
                <button type="button" onClick={() => setModal("toggle")} className={`${quiet} hover:text-danger`}>
                  {sel.status === "INVITED" ? "초대 취소" : sel.status === "DISABLED" ? "다시 활성화" : "계정 비활성화"}
                </button>
              )}
              {sel.status === "ACTIVE" && !self && (
                <button type="button" disabled={busy} onClick={onReset2fa} className={`${quiet} hover:text-ink`}>
                  2단계 인증 초기화
                </button>
              )}
              <span className="flex-1" />
              {(self || lastSuper) && (
                <span className="text-[13px] text-dim">
                  {self ? "내 계정의 등급·상태는 다른 최고관리자가 바꿀 수 있습니다" : "마지막 최고관리자라 등급을 낮추거나 끌 수 없습니다"}
                </span>
              )}
              {sel.status !== "DISABLED" && !self && !lastSuper && (
                <button
                  type="button"
                  onClick={() => {
                    setNewLevel(sel.level);
                    setModal("level");
                  }}
                  className={ghost}
                >
                  등급 바꾸기
                </button>
              )}
            </div>
          </article>
        )}
      </div>

      {modal === "invite" && (
        <Dialog onClose={() => setModal(null)} maxWidth={500} label="관리자 초대">
          <h2 className={h3}>관리자 초대</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">초대 메일의 링크에서 비밀번호를 정하고, 첫 관리자 로그인에서 인증 앱을 등록하면 계정이 켜집니다. 링크는 72시간 동안 유효합니다.</p>
          <label className="mt-4 block">
            <span className={lbl}>이름</span>
            <input value={invName} onChange={(e) => setInvName(e.target.value)} placeholder="예) 서연" className={field} />
          </label>
          <label className="mt-3 block">
            <span className={lbl}>이메일</span>
            <input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} placeholder="name@lftall.gg" className={field} />
          </label>
          {invTried && invError && <p className="mt-2 text-[13px] font-semibold text-danger">{invError}</p>}
          <span className={`${lbl} mt-4`}>등급</span>
          <LevelPicker value={invLevel} onChange={setInvLevel} />
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onInvite} className={primary} style={primaryShadow}>
              {busy ? "보내는 중…" : "초대 메일 보내기"}
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {modal === "level" && sel && (
        <Dialog onClose={() => setModal(null)} maxWidth={500} label="등급 바꾸기">
          <h2 className={h3}>{sel.name} 등급 바꾸기</h2>
          <div className="mt-4">
            <LevelPicker value={newLevel} onChange={setNewLevel} />
          </div>
          {newLevel !== sel.level && (
            <p className="mt-2.5 text-[13px] font-semibold text-danger">
              {newLevel === "SUPER"
                ? "최고관리자는 되돌릴 수 없는 처리와 관리자 계정까지 다룰 수 있습니다."
                : "운영자로 낮추면 영구 정지·탈퇴·삭제와 시스템 메뉴를 바로 쓸 수 없게 됩니다."}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={newLevel === sel.level || busy} onClick={onLevel} className={primary} style={primaryShadow}>
              바꾸기
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {modal === "toggle" && sel && (
        <Dialog onClose={() => setModal(null)} maxWidth={500} label="계정 상태">
          <h2 className={h3}>
            {sel.status === "INVITED" ? "초대를 취소할까요?" : sel.status === "DISABLED" ? `${sel.name} 계정을 다시 켤까요?` : `${sel.name} 계정을 비활성화할까요?`}
          </h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            {sel.status === "INVITED"
              ? "보낸 초대 링크가 바로 만료됩니다."
              : sel.status === "DISABLED"
                ? "바로 로그인할 수 있게 됩니다. 2단계 인증은 다시 설정해야 합니다."
                : "로그인 중인 세션이 즉시 끊기고 더 이상 들어올 수 없습니다. 지금까지의 처리 기록은 그대로 남습니다."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={onToggle}
              className="inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90"
            >
              {sel.status === "INVITED" ? "초대 취소" : sel.status === "DISABLED" ? "다시 활성화" : "비활성화"}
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
