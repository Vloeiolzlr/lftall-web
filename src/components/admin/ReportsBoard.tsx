"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, dismissReport, getReports, resolveReport, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { dayLabel } from "@/lib/clans";
import {
  ACTION_LABEL,
  ownerTemplate,
  REPORT_ACTIONS,
  ReportAction,
  ReportCase,
  reportOrder,
  ReportStatus,
  SUSPEND_OPTIONS,
  SuspendDays,
} from "@/lib/admin-reports";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { useAdmin } from "./AdminShell";
import { setCount } from "@/lib/counts";

type Act = Exclude<ReportAction, "DISMISS">;
const TABS: [ReportStatus, string][] = [
  ["OPEN", "미처리"],
  ["CLOSED", "처리 완료"],
];
const KINDS = [
  ["ALL", "전체"],
  ["공고", "공고"],
  ["프로필", "프로필"],
  ["구단", "구단"],
  ["모집", "클랜원 모집"],
] as const;

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const danger =
  "inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter,opacity] duration-200 ease-lfall hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100";
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

/** 서버 에러 코드 → 문구 (lftall-api #41) */
const REPORT_ERRORS: Record<string, string> = {
  ALREADY_DECIDED: "다른 관리자가 이미 처리한 신고예요. 목록을 다시 불러왔습니다.",
  NOT_FOUND: "신고 대상을 찾을 수 없어요 (삭제됐을 수 있어요). 목록을 다시 불러왔습니다.",
  SUPER_ONLY: "영구 정지는 최고관리자만 할 수 있어요.",
  // 대신 올린 공고 · 대신 만든 구단은 주인 회원이 없어요 (lftall-api #110)
  NO_MEMBER_TO_SANCTION: "운영자가 대신 올린 공고 · 구단이라 경고 · 정지할 회원이 없어요. 숨김이나 기각으로 처리해 주세요.",
};

function statusOf(r: ReportCase): [string, string] {
  if (r.status === "OPEN") return ["미처리", "bg-surface-2 text-ink"];
  if (r.action === "DISMISS") return ["기각", "bg-surface-2 text-dim"];
  return [`${ACTION_LABEL[r.action ?? "HIDE"]} 처리`, "bg-danger-soft text-danger"];
}

export function ReportsBoard({ initial, focusId }: { initial: ReportCase[]; focusId?: string }) {
  const { me, isSuper } = useAdmin();
  const actor = `${isSuper ? "최고관리자" : "운영자"} ${me.name}`;

  const [items, setItems] = useState(initial);
  // 사이드바 · 헤더 배지에 지금 대기 건수를 알립니다
  useEffect(() => setCount("admin:reports", items.filter((x) => x.status === "OPEN").length), [items]);
  const [tab, setTab] = useState<ReportStatus>("OPEN");
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("ALL");
  const [selId, setSelId] = useState<string | null>(focusId ?? null);
  const [tick, setTick] = useState(0);
  const [wide, setWide] = useState(true);

  const [actionOpen, setActionOpen] = useState(false);
  const [dismissOpen, setDismissOpen] = useState(false);
  const [act, setAct] = useState<Act>("HIDE");
  const [days, setDays] = useState<SuspendDays>("7");
  const [ownerMsg, setOwnerMsg] = useState<string | null>(null);
  const [memo, setMemo] = useState("");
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
    toastT.current = setTimeout(() => setToast(null), 2000);
  };

  const list = useMemo(
    () =>
      items
        .filter((r) => r.status === tab && (kind === "ALL" || r.kind === kind))
        .sort(tab === "OPEN" ? reportOrder : (a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? "")),
    [items, tab, kind]
  );
  const sel = list.find((r) => r.reportId === selId) ?? list[0];
  const st = sel ? statusOf(sel) : null;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    sel?.reports.forEach((x) => (c[x.reason] = (c[x.reason] ?? 0) + 1));
    return Object.entries(c);
  }, [sel]);

  const refocus = () => {
    setSelId(null);
    setTick((t) => t + 1);
  };
  const message = ownerMsg ?? (sel ? ownerTemplate(sel.kind, act, days) : "");
  const fail = async (e: unknown) => {
    const code = e instanceof ApiError ? e.code ?? "" : "";
    say(REPORT_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
    if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
      await getReports(null).then(setItems, () => {});
      setActionOpen(false);
      setDismissOpen(false);
      refocus();
    }
  };
  const permBlocked = act === "SUSPEND" && days === "PERM" && !isSuper;

  // 서버 모드는 목록을 다시 받아 처리자 · 시각 · 메모를 서버 값으로 맞춥니다
  const settle = async (id: string, patch: Partial<ReportCase>, text: string) => {
    const local = items.map((r) => (r.reportId === id ? { ...r, ...patch } : r));
    const next = USE_MOCK ? local : await getReports(null).catch(() => local);
    setItems(next);
    setSelId(next.filter((r) => r.status === "OPEN").sort(reportOrder)[0]?.reportId ?? null);
    setTick((t) => t + 1);
    setActionOpen(false);
    setDismissOpen(false);
    setAct("HIDE");
    setDays("7");
    setOwnerMsg(null);
    setMemo("");
    say(text);
  };

  const onResolve = async () => {
    if (!sel || busy || permBlocked) return;
    setBusy(true);
    try {
      await resolveReport(null, sel.reportId, {
        action: act,
        suspendDays: act === "SUSPEND" ? days : undefined,
        ownerMessage: message,
        memo: memo.trim(),
      });
      const label = act === "SUSPEND" ? (days === "PERM" ? "영구 정지" : `정지 ${days}일`) : act === "WARN" ? "경고" : "숨김";
      await settle(
        sel.reportId,
        { status: "CLOSED", action: act, decidedBy: actor, decidedAt: new Date().toISOString(), decisionNote: sel.reports[0].reason + (memo.trim() ? ` · ${memo.trim()}` : "") },
        `${sel.kind} 신고를 ${label} 처리했습니다`
      );
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  };

  const onDismiss = async () => {
    if (!sel || busy) return;
    setBusy(true);
    try {
      await dismissReport(null, sel.reportId, memo.trim());
      await settle(sel.reportId, { status: "CLOSED", action: "DISMISS", decidedBy: actor, decidedAt: new Date().toISOString(), decisionNote: memo.trim() || "운영정책 위반 확인 안 됨" }, "신고를 기각했습니다");
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  };

  const tabIdx = TABS.findIndex((t) => t[0] === tab);

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative grid grid-cols-[repeat(2,minmax(96px,1fr))] rounded-control border border-hair bg-bg p-1">
          <span
            aria-hidden
            className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/2)] rounded-control bg-accent-soft transition-transform duration-[280ms] ease-lfall"
            style={{ transform: `translateX(${tabIdx * 100}%)` }}
          />
          {TABS.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={tab === v}
              onClick={() => {
                if (v !== tab) {
                  setTab(v);
                  refocus();
                }
              }}
              className={`relative inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                tab === v ? "text-accent" : "text-dim"
              }`}
            >
              {label}
              <span className="tabular text-[13px] font-bold">{items.filter((r) => r.status === v).length}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {KINDS.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={kind === v}
              onClick={() => {
                if (v !== kind) {
                  setKind(v);
                  refocus();
                }
              }}
              className={`inline-flex h-8 items-center whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                kind === v ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[13px] text-dim">
          긴급 → 신고 많은 순<span className="max-sm:hidden"> · 같은 대상 신고는 한 건으로 묶입니다</span>
        </span>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[300px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`gap-2 ${wide ? "sticky top-[88px] grid pb-0.5" : "flex overflow-x-auto overflow-y-hidden pb-3 [scrollbar-width:thin]"}`}>
          {list.map((r) => {
            const on = sel?.reportId === r.reportId;
            const s2 = statusOf(r);
            const open = r.status === "OPEN";
            return (
              <button
                key={r.reportId}
                type="button"
                onClick={() => {
                  setSelId(r.reportId);
                  setTick((t) => t + 1);
                }}
                className={`grid flex-none gap-1.5 rounded-card border bg-bg p-3.5 text-left transition-[border-color,box-shadow] duration-200 ease-lfall ${wide ? "w-full" : "w-[min(280px,82vw)]"} ${
                  on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <span className="flex-none rounded-badge border border-hair bg-surface px-[7px] py-px text-[13px] font-bold text-ink">{r.kind}</span>
                  <span className={`min-w-0 truncate text-[13px] font-bold ${r.urgent && open ? "text-danger" : "text-ink"}`}>{r.reports[0].reason}</span>
                  <span
                    className={`tabular ml-auto flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${
                      open ? (r.urgent ? "bg-danger-soft text-danger" : "bg-surface-2 text-dim") : s2[1]
                    }`}
                  >
                    {open ? (r.urgent ? "긴급" : `신고 ${r.reports.length}`) : s2[0]}
                  </span>
                </span>
                <span className="truncate text-[15px] font-bold text-ink">{r.target}</span>
                <span className="tabular text-[13px] text-dim">
                  {open ? `신고 ${r.reports.length}명 · ${adminTime(r.firstAt)} 첫 신고` : `${r.decidedBy} · ${adminTime(r.decidedAt)}`}
                </span>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">{tab === "OPEN" ? "처리할 신고가 없어요" : "아직 처리한 신고가 없습니다"}</div>
              <p className="mt-1.5 text-[13px] text-dim">{tab === "OPEN" ? "새 신고가 오면 사이드바에 건수가 표시됩니다." : "처리한 신고가 여기에 쌓입니다."}</p>
            </div>
          )}
        </div>

        {sel && st && (
          <article
            key={`${sel.reportId}-${tick}`}
            className="grid overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="grid gap-2.5 border-b border-hair px-4 py-5 sm:px-6 sm:py-[22px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-badge border border-hair bg-surface px-[9px] py-[3px] text-[13px] font-bold text-ink">{sel.kind} 신고</span>
                {sel.urgent && <span className="rounded-badge bg-danger-soft px-[9px] py-[3px] text-[13px] font-bold text-danger">긴급</span>}
                <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
                <span className="tabular ml-auto text-[13px] text-dim">{adminTime(sel.firstAt)} 첫 신고</span>
              </div>
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink [overflow-wrap:anywhere] [text-wrap:pretty] sm:text-[26px]">{sel.target}</h2>
              <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px] text-dim">
                <span>
                  작성자 <strong className="text-ink">{sel.owner}</strong>
                </span>
                <span className="tabular">{sel.ownerMeta}</span>
                <Link href={sel.targetHref} target="_blank" className="font-bold text-accent">
                  사이트에서 보기 ↗
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>신고된 내용</h3>
                  <span className="text-[13px] text-dim">신고 시점 사본 · 작성자가 고쳐도 그대로 남습니다</span>
                </div>
                <div className="grid gap-3 rounded-card border border-hair bg-surface p-[18px]">
                  <div className="flex flex-wrap gap-1.5">
                    {sel.snapshot.tags.map((t) => (
                      <span key={t} className="rounded-badge border border-hair bg-bg px-[9px] py-[3px] text-[13px] font-semibold text-dim">{t}</span>
                    ))}
                  </div>
                  <p className="whitespace-pre-line text-[15px] leading-[1.7] text-ink [text-wrap:pretty]">{sel.snapshot.body}</p>
                  {sel.flagged.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-hair pt-3">
                      <span className="text-[13px] font-bold text-danger">자동 감지</span>
                      {sel.flagged.map((f) => (
                        <span key={f} className="tabular rounded-badge bg-danger-soft px-2 py-0.5 text-[13px] font-bold text-danger">{f}</span>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex items-baseline gap-2">
                  <h3 className={h3}>신고 내역</h3>
                  <span className="tabular text-[13px] text-dim">{sel.reports.length}명</span>
                </div>
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {counts.map(([label, n]) => (
                    <span key={label} className="inline-flex items-center gap-1.5 rounded-badge border border-hair bg-bg px-[9px] py-[3px] text-[13px] font-semibold text-ink">
                      {label}
                      <span className="tabular font-extrabold text-dim">{n}</span>
                    </span>
                  ))}
                </div>
                <div className="grid border-t border-hair">
                  {sel.reports.map((x, i) => (
                    <div key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 border-b border-hair py-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-[13px] font-extrabold text-dim">{x.by.slice(0, 1).toUpperCase()}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-[15px] font-bold text-ink">{x.by}</strong>
                          <span className="text-[13px] font-bold text-danger">{x.reason}</span>
                          <span className="tabular ml-auto text-[13px] text-dim">{adminTime(x.at)}</span>
                        </div>
                        <p className="mt-1 text-[15px] leading-relaxed text-dim [text-wrap:pretty]">{x.text || "추가 설명 없음"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h3 className={`${h3} mb-2.5`}>작성자 이력</h3>
                <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]">
                  {sel.ownerStats.map((o) => (
                    <div key={o.k} className="rounded-control border border-hair bg-surface px-3.5 py-3">
                      <div className="text-[13px] text-dim">{o.k}</div>
                      {/* 가입 · 클랜 창단은 서버가 ISO 시각으로 줘요 → 날짜로 (목업 "12일 전" 은 그대로) */}
                      <div suppressHydrationWarning className={`tabular mt-1 text-[17px] font-extrabold ${o.danger ? "text-danger" : "text-ink"}`}>
                        {dayLabel(o.v)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {sel.status === "OPEN" ? (
              <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="min-w-0 flex-1 text-[13px] text-dim max-sm:basis-full">처리하면 신고자 모두에게 결과가 안내되고, 처리 기록에 남습니다.</span>
                <button
                  type="button"
                  onClick={() => {
                    setMemo("");
                    setDismissOpen(true);
                  }}
                  className={`${ghost} justify-center max-sm:flex-1`}
                >
                  기각
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAct("HIDE");
                    setDays("7");
                    setOwnerMsg(null);
                    setMemo("");
                    setActionOpen(true);
                  }}
                  className={`${danger} justify-center max-sm:flex-1`}
                >
                  조치하기
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 border-t border-hair bg-surface px-4 py-3.5 text-[13px] text-dim sm:px-6">
                <span className={`rounded-badge px-2 py-0.5 text-[13px] font-bold ${st[1]}`}>{ACTION_LABEL[sel.action ?? "HIDE"]}</span>
                <strong className="text-ink">{sel.decidedBy}</strong>
                <span className="tabular">{adminTime(sel.decidedAt)}</span>
                <span>{sel.decisionNote}</span>
              </div>
            )}
          </article>
        )}
      </div>

      {actionOpen && sel && (
        <Dialog onClose={() => setActionOpen(false)} maxWidth={540} label="조치 선택">
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">조치 선택</h2>
          <p className="mt-1.5 truncate text-[13px] text-dim">
            {sel.kind} · {sel.target}
          </p>
          <div role="radiogroup" className="mt-4 grid gap-1.5">
            {REPORT_ACTIONS.map((o) => {
              const on = act === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setAct(o.value)}
                  className={`flex w-full items-start gap-3 rounded-control border px-3.5 py-3 text-left transition-[border-color,background-color] duration-200 ease-lfall ${
                    on ? "border-danger bg-danger-soft" : "border-hair bg-surface"
                  }`}
                >
                  <span className={`relative mt-0.5 block h-[18px] w-[18px] flex-none rounded-full border-2 transition-[border-color] duration-200 ${on ? "border-danger" : "border-hair"}`}>
                    <span className={`absolute inset-[3px] rounded-full bg-danger transition-transform duration-200 ease-lfall ${on ? "scale-100" : "scale-0"}`} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-ink">{o.label}</span>
                    <span className="mt-0.5 block text-[13px] leading-normal text-dim">{o.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {act === "SUSPEND" && (
            <div className="mt-3.5">
              <span className="mb-1.5 block text-[13px] font-semibold text-dim">정지 기간</span>
              <div className="flex flex-wrap gap-1.5">
                {SUSPEND_OPTIONS.map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={days === v}
                    onClick={() => setDays(v)}
                    className={`inline-flex h-9 items-center rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                      days === v ? "border-danger bg-danger-soft text-danger" : "border-hair bg-surface text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {days === "PERM" && (
                <p className="mt-2 text-[13px] font-semibold text-danger">영구 정지는 최고관리자만 할 수 있고, 해제 전까지 같은 이메일로 다시 가입할 수 없습니다.</p>
              )}
            </div>
          )}

          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">작성자에게 보낼 안내</span>
            <textarea value={message} onChange={(e) => setOwnerMsg(e.target.value.slice(0, 500))} rows={4} maxLength={500} className={`${field} block resize-y py-3 leading-relaxed`} />
          </label>
          <label className="mt-3 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">내부 메모 (선택 · 처리 기록에만 남음)</span>
            <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예) 오픈채팅 링크 2회 반복 · 이전 경고 1회" className={`${field} h-11`} />
          </label>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={permBlocked || busy} onClick={onResolve} className={danger}>
              {busy ? "처리 중…" : act === "HIDE" ? "숨김 처리" : act === "WARN" ? "숨기고 경고" : days === "PERM" ? "숨기고 영구 정지" : `숨기고 ${days}일 정지`}
            </button>
            <button type="button" onClick={() => setActionOpen(false)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {dismissOpen && sel && (
        <Dialog onClose={() => setDismissOpen(false)} label="신고 기각">
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">신고를 기각할까요?</h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            콘텐츠는 그대로 두고, 신고자 <strong className="tabular text-ink">{sel.reports.length}명</strong>에게 &ldquo;운영정책 위반이 확인되지 않았다&rdquo;는 결과가 안내됩니다.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">기각 사유 (처리 기록에 남음)</span>
            <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예) 정상적인 모집 조건 — 허위 정보 아님" className={`${field} h-11`} />
          </label>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={onDismiss}
              className="inline-flex h-11 items-center rounded-control bg-ink px-5 text-[15px] font-extrabold text-bg transition-[filter] duration-200 ease-lfall hover:brightness-125"
            >
              {busy ? "처리 중…" : "기각"}
            </button>
            <button type="button" onClick={() => setDismissOpen(false)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </main>
  );
}
