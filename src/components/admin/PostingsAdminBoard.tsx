"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, closeAdminPosting, deleteAdminPosting, getAdminPostings, hideAdminPosting, unhideAdminPosting, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import {
  AdminPosting,
  deadlineLabel,
  matchPosting,
  POSTING_LIMIT,
  POSTING_REASONS,
  postingMessage,
  PostingFilter,
  PostingHistory,
  PostingHistTone,
  postingOrder,
} from "@/lib/admin-postings";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { useAdmin } from "./AdminShell";
import { AdminApplications } from "./AdminApplications";

type ModalKind = "hide" | "close" | "unhide" | "delete" | null;

const LEVELS: ["ALL" | "PRO" | "AMATEUR", string][] = [
  ["ALL", "전체"],
  ["PRO", "프로"],
  ["AMATEUR", "아마추어"],
];
const FILTERS: [PostingFilter, string][] = [
  ["ALL", "전체"],
  ["OPEN", "모집 중"],
  ["REPORTED", "신고 있음"],
  ["OVERDUE", "기한 지남"],
  ["CLOSED", "마감"],
  ["HIDDEN", "숨김"],
];
const HIST: Record<PostingHistTone, string> = {
  hide: "bg-danger-soft text-danger",
  close: "bg-surface-2 text-ink",
  release: "bg-accent-soft text-accent",
};

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const dangerBtn =
  "inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter,opacity] duration-200 ease-lfall hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

const nowIso = () => new Date().toISOString();
/** 서버 에러 코드 → 문구 (lftall-api #47). 상태가 바뀐 경우는 목록을 다시 읽어요 */
const POSTING_ERRORS: Record<string, string> = {
  ALREADY_HIDDEN: "이미 숨긴 공고예요. 목록을 다시 불러왔습니다.",
  NOT_HIDDEN: "이미 다시 공개된 공고예요. 목록을 다시 불러왔습니다.",
  ALREADY_CLOSED: "이미 마감된 공고예요. 목록을 다시 불러왔습니다.",
  SUPER_ONLY: "공고 삭제는 최고관리자만 할 수 있어요.",
  NOT_FOUND: "공고를 찾을 수 없어요 (이미 삭제됐을 수 있어요). 목록을 다시 불러왔습니다.",
};

function statusOf(p: AdminPosting): [string, string] {
  if (p.status === "HIDDEN") return ["숨김", "bg-danger-soft text-danger"];
  if (p.status === "CLOSED") return ["마감", "bg-surface-2 text-dim"];
  if (p.overdue) return ["기한 지남", "bg-surface-2 text-ink"];
  return ["모집 중", "bg-accent-soft text-accent"];
}

export function PostingsAdminBoard({ initial, initialFilter = "ALL" }: { initial: AdminPosting[]; initialFilter?: PostingFilter }) {
  const { me, isSuper } = useAdmin();
  const actor = `${isSuper ? "최고관리자" : "운영자"} ${me.name}`;

  const [items, setItems] = useState(initial);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<"ALL" | "PRO" | "AMATEUR">("ALL");
  const [filter, setFilter] = useState<PostingFilter>(initialFilter);
  const [selId, setSelId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [wide, setWide] = useState(true);

  const [modal, setModal] = useState<ModalKind>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [memo, setMemo] = useState("");
  const [confirm, setConfirm] = useState("");
  const [resolveLinked, setResolveLinked] = useState(true);
  const [reasonError, setReasonError] = useState(false);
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

  // 서버 모드: 검색어 · 수준은 서버에서 거르고, 상태 칩은 받은 목록에서 나눕니다 (칩마다 건수 표시)
  const q = query.trim().toLowerCase();
  const fetchArgs = useRef<{ q: string; level: "ALL" | "PRO" | "AMATEUR" }>({ q: "", level: "ALL" });
  fetchArgs.current = { q: query.trim(), level };
  const reload = () => {
    const a = fetchArgs.current;
    return getAdminPostings(null, { q: a.q || undefined, level: a.level === "ALL" ? undefined : a.level });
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
  }, [q, level]);
  const base = useMemo(
    () => items.filter((p) => (level === "ALL" || p.level === level) && (!q || p.title.toLowerCase().includes(q) || p.org.toLowerCase().includes(q))),
    [items, level, q]
  );
  const list = useMemo(() => base.filter((p) => matchPosting(p, filter)).sort(postingOrder), [base, filter]);
  const sel = list.find((p) => p.postingId === selId) ?? list[0];
  const st = sel ? statusOf(sel) : null;

  const refocus = () => {
    setSelId(null);
    setTick((t) => t + 1);
  };
  const open = (k: Exclude<ModalKind, null>) => {
    setReason(null);
    setMsg(null);
    setMemo("");
    setConfirm("");
    setResolveLinked(true);
    setReasonError(false);
    setModal(k);
  };
  const message = msg ?? (sel && (modal === "hide" || modal === "close") ? postingMessage(modal, sel.title, reason) : "");
  const note = (b: string) => b + (memo.trim() ? ` · ${memo.trim()}` : "");

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      say(POSTING_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
      if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        await reload().then(setItems, () => {});
        setModal(null);
        setTick((t) => t + 1);
      }
    } finally {
      setBusy(false);
    }
  };
  // 서버 모드는 목록을 다시 받아 처리자 · 시각 · 신고 수를 서버 값으로 맞춥니다
  const settle = async (id: string, patch: Partial<AdminPosting>, hist: Omit<PostingHistory, "at" | "by">, text: string) => {
    const local = (xs: AdminPosting[]) =>
      xs.map((p) => (p.postingId === id ? { ...p, ...patch, history: [{ ...hist, at: nowIso(), by: actor }, ...p.history] } : p));
    if (USE_MOCK) setItems(local);
    else await reload().then(setItems, () => setItems(local));
    setSelId(id);
    setTick((t) => t + 1);
    setModal(null);
    say(text);
  };

  const onHide = () => {
    if (!sel) return;
    if (!reason) {
      setReasonError(true);
      return;
    }
    const linked = sel.openReports > 0 && resolveLinked;
    run(async () => {
      await hideAdminPosting(null, sel.postingId, { reason, message, memo: memo.trim(), resolveReports: linked });
      await settle(
        sel.postingId,
        {
          status: "HIDDEN",
          prevStatus: sel.status === "CLOSED" ? "CLOSED" : "OPEN",
          hidden: { at: nowIso(), by: actor, reason },
          openReports: linked ? 0 : sel.openReports,
        },
        { action: "숨김", tone: "hide", note: note(reason) },
        `공고를 숨겼습니다${linked ? " · 연결된 신고도 처리했어요" : ""}`
      );
    });
  };
  const onClose = () =>
    sel &&
    run(async () => {
      await closeAdminPosting(null, sel.postingId, { message, memo: memo.trim() });
      await settle(sel.postingId, { status: "CLOSED", overdue: false }, { action: "강제 마감", tone: "close", note: note(sel.overdue ? "마감 기한 지남" : "관리자 마감") }, "공고를 마감했습니다");
    });
  const onUnhide = () =>
    sel &&
    run(async () => {
      await unhideAdminPosting(null, sel.postingId, memo.trim());
      await settle(sel.postingId, { status: sel.prevStatus ?? "OPEN", hidden: undefined }, { action: "숨김 해제", tone: "release", note: note("재공개") }, "공고를 다시 공개했습니다");
    });
  const onDelete = () =>
    sel &&
    isSuper &&
    confirm.trim() === "삭제" &&
    !!memo.trim() &&
    run(async () => {
      await deleteAdminPosting(null, sel.postingId, memo.trim());
      setItems((xs) => xs.filter((p) => p.postingId !== sel.postingId));
      refocus();
      setModal(null);
      say("공고를 삭제했습니다");
    });

  const levelIdx = LEVELS.findIndex((l) => l[0] === level);
  const Sub = sel && (
    <p className="mt-1.5 truncate text-[13px] text-dim">
      {sel.org} · {sel.title}
    </p>
  );
  const MsgBox = (
    <label className="mt-4 block">
      <span className="mb-1.5 block text-[13px] font-semibold text-dim">구단에 보낼 안내</span>
      <textarea value={message} onChange={(e) => setMsg(e.target.value.slice(0, 500))} rows={4} maxLength={500} className={`${field} block resize-y py-3 leading-relaxed`} />
    </label>
  );
  const MemoBox = (ph: string, required = false) => (
    <label className="mt-3 block">
      <span className="mb-1.5 block text-[13px] font-semibold text-dim">{required ? "삭제 사유 (필수 · 처리 기록에 남음)" : "내부 메모 (선택 · 처리 기록에만 남음)"}</span>
      <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder={ph} className={`${field} h-11`} />
    </label>
  );
  const Cancel = (
    <button type="button" onClick={() => setModal(null)} className={ghost}>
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
              placeholder="공고 제목 · 구단명으로 찾기"
              className={`${field} h-10 !bg-bg pl-[34px]`}
            />
          </label>
          <div className="relative grid grid-cols-[repeat(3,minmax(72px,1fr))] rounded-control border border-hair bg-bg p-1">
            <span
              aria-hidden
              className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-control bg-accent-soft transition-transform duration-[280ms] ease-lfall"
              style={{ transform: `translateX(${levelIdx * 100}%)` }}
            />
            {LEVELS.map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={level === v}
                onClick={() => {
                  if (v !== level) {
                    setLevel(v);
                    refocus();
                  }
                }}
                className={`relative inline-flex h-[30px] items-center justify-center whitespace-nowrap px-2.5 text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                  level === v ? "text-accent" : "text-dim"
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
            const n = base.filter((p) => matchPosting(p, v)).length;
            const hot = v === "REPORTED" && n > 0;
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
                  on ? "border-accent-fill bg-accent-soft text-accent" : `border-hair bg-bg hover:border-accent-fill ${hot ? "text-danger" : "text-ink"}`
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{n}</span>
              </button>
            );
          })}
          <span className="tabular ml-auto text-[13px] text-dim">
            {list.length}건{items.length >= POSTING_LIMIT ? ` · 최근 등록 ${POSTING_LIMIT}건까지 보여요, 더 찾으려면 검색하세요` : ""}
          </span>
        </div>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[300px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`gap-2 ${wide ? "sticky top-[88px] grid pb-0.5" : "flex overflow-x-auto overflow-y-hidden pb-3 [scrollbar-width:thin]"}`}>
          {list.map((p) => {
            const on = sel?.postingId === p.postingId;
            const s2 = statusOf(p);
            return (
              <button
                key={p.postingId}
                type="button"
                onClick={() => {
                  setSelId(p.postingId);
                  setTick((t) => t + 1);
                }}
                className={`grid flex-none gap-1.5 rounded-card border bg-bg px-3.5 py-[13px] text-left transition-[border-color,box-shadow] duration-200 ease-lfall ${wide ? "w-full" : "w-[min(280px,82vw)]"} ${
                  on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <span className="min-w-0 truncate text-[13px] font-semibold text-dim">{p.org}</span>
                  {p.managed && <span className="flex-none rounded-badge border border-hair bg-surface-2 px-1.5 text-[13px] font-bold text-dim">운영자 등록</span>}
                  {p.openReports > 0 && (
                    <span className="tabular flex-none rounded-badge bg-danger-soft px-1.5 text-[13px] font-bold text-danger">신고 {p.openReports}</span>
                  )}
                  <span className={`tabular ml-auto flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${s2[1]}`}>{s2[0]}</span>
                </span>
                <span className={`truncate text-[15px] font-bold ${p.status === "HIDDEN" ? "text-dim" : "text-ink"}`}>{p.title}</span>
                <span className="tabular truncate text-[13px] text-dim">
                  {p.game} · {p.position} · 지원 {p.applies} · {p.deadline ? `${deadlineLabel(p.deadline, true)} 마감` : "상시"}
                </span>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">조건에 맞는 공고가 없어요</div>
              <p className="mt-1.5 text-[13px] text-dim">검색어나 필터를 바꿔 보세요.</p>
            </div>
          )}
        </div>

        {sel && st && (
          <article
            key={`${sel.postingId}-${tick}`}
            className="grid overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="grid gap-2.5 border-b border-hair px-4 py-5 sm:px-6 sm:py-[22px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-bold text-ink">{sel.org}</span>
                {sel.verified && <span className="rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-bold text-accent">인증</span>}
                {sel.managed && <span className="rounded-badge border border-hair bg-surface-2 px-[7px] py-0.5 text-[13px] font-bold text-dim">운영자 등록</span>}
                <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
                {sel.managed && (
                  <Link
                    href={`/admin/managed/postings/${sel.postingId}`}
                    className="inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  >
                    대신 올린 공고 수정
                  </Link>
                )}
                <Link
                  href={`/postings/${sel.postingId}`}
                  target="_blank"
                  className="ml-auto inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  사이트에서 보기 ↗
                </Link>
              </div>
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink [overflow-wrap:anywhere] [text-wrap:pretty] sm:text-[26px]">{sel.title}</h2>
              <div className="flex flex-wrap gap-1.5">
                {[sel.game, sel.position, sel.level === "PRO" ? "프로" : "아마추어", sel.region].map((t) => (
                  <span key={t} className="rounded-badge border border-hair bg-surface px-[9px] py-[3px] text-[13px] font-semibold text-dim">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              {sel.status === "HIDDEN" && sel.hidden && (
                <div className="grid gap-1 rounded-control border border-hair bg-surface-2 px-3.5 py-3">
                  <strong className="text-[15px] font-extrabold text-ink">숨김 처리된 공고</strong>
                  <span className="tabular text-[13px] text-dim">
                    {adminTime(sel.hidden.at)} · {sel.hidden.by} · {sel.hidden.reason}
                  </span>
                </div>
              )}
              {sel.openReports > 0 && (
                <Link
                  href={`/admin/reports${sel.reportId ? `?id=${sel.reportId}` : ""}`}
                  className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-control border border-danger bg-danger-soft px-3.5 py-3 text-left transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
                >
                  <strong className="tabular whitespace-nowrap text-[15px] font-extrabold text-danger">미처리 신고 {sel.openReports}건</strong>
                  <span className="text-[13px] text-ink">{sel.reportReason}</span>
                  <span className="ml-auto whitespace-nowrap text-[13px] font-bold text-danger">신고 처리로 →</span>
                </Link>
              )}

              <section>
                <h3 className={`${h3} mb-2.5`}>현황</h3>
                <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(120px,1fr))]">
                  {(
                    [
                      ["조회", sel.views.toLocaleString("ko-KR"), false],
                      ["지원", `${sel.applies}명`, false],
                      ["등록", adminTime(sel.createdAt, true).slice(0, 10), false],
                      ["마감", sel.deadline ? deadlineLabel(sel.deadline) : "상시 모집", !!sel.overdue && sel.status === "OPEN"],
                    ] as const
                  ).map(([k, v, hot]) => (
                    <div key={k} className="rounded-control border border-hair bg-surface px-3.5 py-3">
                      <div className="text-[13px] text-dim">{k}</div>
                      <div className={`tabular mt-1 text-[17px] font-extrabold ${hot ? "text-danger" : "text-ink"}`}>{v}</div>
                    </div>
                  ))}
                </div>
              </section>

              <AdminApplications by="posting" id={sel.postingId} />

              <section>
                <h3 className={`${h3} mb-2.5`}>공고 내용</h3>
                <div className="rounded-card border border-hair bg-surface p-[18px]">
                  <p className="whitespace-pre-line text-[15px] leading-[1.7] text-ink [text-wrap:pretty]">{sel.body}</p>
                  <div className="mt-3.5 flex flex-wrap gap-x-3.5 gap-y-1.5 border-t border-hair pt-3 text-[13px] text-dim">
                    <span>연락</span>
                    <strong className="tabular font-semibold text-ink">{sel.contact}</strong>
                  </div>
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex items-baseline gap-2">
                  <h3 className={h3}>처리 이력</h3>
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
                  <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-dim">관리자 처리 이력이 없습니다.</p>
                )}
              </section>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
              {isSuper && (
                <button type="button" onClick={() => open("delete")} className="inline-flex h-9 items-center px-1 text-[13px] font-bold text-dim transition-colors duration-200 ease-lfall hover:text-danger">
                  삭제
                </button>
              )}
              <span className="flex-1" />
              {sel.status === "OPEN" && (
                <button type="button" onClick={() => open("close")} className={ghost}>
                  강제 마감
                </button>
              )}
              {sel.status !== "HIDDEN" ? (
                <button type="button" onClick={() => open("hide")} className={dangerBtn}>
                  숨김
                </button>
              ) : (
                <button type="button" onClick={() => open("unhide")} className={primary} style={primaryShadow}>
                  숨김 해제
                </button>
              )}
            </div>
          </article>
        )}
      </div>

      {modal === "hide" && sel && (
        <Dialog onClose={() => setModal(null)} label="공고 숨김">
          <h2 className={h3}>공고 숨김</h2>
          {Sub}
          <p className="mt-3 text-[15px] leading-relaxed text-dim">목록·검색·상세에서 바로 사라지고, 지원 버튼도 막힙니다. 이미 받은 지원은 구단 관리에 그대로 남습니다.</p>
          <span className="mt-4 block text-[13px] font-semibold text-dim">사유</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {POSTING_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => {
                  setReason(r);
                  setReasonError(false);
                }}
                className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                  reason === r ? "border-danger bg-danger-soft text-danger" : "border-hair bg-surface text-ink"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          {reasonError && <p className="mt-2 text-[13px] font-semibold text-danger">사유를 골라 주세요.</p>}
          {MsgBox}
          {MemoBox("예) 오픈채팅 링크 반복 기재")}
          {sel.openReports > 0 && (
            <button type="button" role="checkbox" aria-checked={resolveLinked} onClick={() => setResolveLinked((v) => !v)} className="mt-3 flex w-full items-center gap-2.5 text-left">
              <span
                className={`flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[13px] font-extrabold text-accent-fill-ink transition-[background-color] duration-200 ease-lfall ${
                  resolveLinked ? "border-accent-fill bg-accent-fill" : "border-hair bg-bg"
                }`}
              >
                {resolveLinked ? "✓" : ""}
              </span>
              <span className="text-[15px] text-ink">
                연결된 신고 <strong className="tabular">{sel.openReports}건</strong>도 숨김으로 처리 완료하기
              </span>
            </button>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onHide} className={dangerBtn}>
              {busy ? "처리 중…" : "숨김"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      {modal === "close" && sel && (
        <Dialog onClose={() => setModal(null)} label="강제 마감">
          <h2 className={h3}>공고를 강제 마감할까요?</h2>
          {Sub}
          <p className="mt-3 text-[15px] leading-relaxed text-dim [text-wrap:pretty]">
            공고는 공개된 채 <strong className="text-ink">마감</strong>으로 바뀌고 새 지원을 받지 않습니다. 기간이 지났는데 구단이 마감하지 않은 공고, 이미 채용이 끝난 공고에 씁니다.
          </p>
          {MsgBox}
          {MemoBox("예) 구단 요청 — 채용 완료 (문의 #1050)")}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="inline-flex h-11 items-center rounded-control bg-ink px-5 text-[15px] font-extrabold text-bg transition-[filter] duration-200 ease-lfall hover:brightness-125"
            >
              {busy ? "처리 중…" : "강제 마감"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      {modal === "unhide" && sel && (
        <Dialog onClose={() => setModal(null)} label="숨김 해제">
          <h2 className={h3}>숨김을 해제할까요?</h2>
          {Sub}
          <p className="mt-3 text-[15px] leading-relaxed text-dim [text-wrap:pretty]">
            숨기기 전 상태(<strong className="text-ink">{sel.prevStatus === "CLOSED" ? "마감" : "모집 중"}</strong>)로 다시 공개되고, 구단에 해제 알림이 갑니다.
          </p>
          {MemoBox("예) 구단이 연락처 문구 수정 확인")}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onUnhide} className={primary} style={primaryShadow}>
              {busy ? "처리 중…" : "숨김 해제"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      {modal === "delete" && sel && (
        <Dialog onClose={() => setModal(null)} label="공고 삭제">
          <h2 className={h3}>공고 삭제</h2>
          {Sub}
          <p className="mt-3 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            공고와 받은 지원 내역이 함께 지워지고 <strong className="text-danger">되돌릴 수 없습니다</strong>. 처리 기록에는 제목과 사유만 남습니다. 보통은 숨김으로 충분합니다.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">
              확인을 위해 <strong className="text-ink">삭제</strong>를 입력하세요
            </span>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className={`${field} h-11 focus:!border-danger focus:!shadow-[0_0_0_3px_var(--danger-soft)]`} />
          </label>
          {MemoBox("예) 불법 광고 — 법무 검토 후 삭제", true)}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={confirm.trim() !== "삭제" || !memo.trim() || busy} onClick={onDelete} className={dangerBtn}>
              {busy ? "처리 중…" : "삭제"}
            </button>
            {Cancel}
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </main>
  );
}
