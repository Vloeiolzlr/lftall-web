"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, approveVerification, getVerifications, rejectVerification, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { daysSince, REJECT_REASONS, rejectTemplate, VERIFY_CHECKS, VerifyRequest, VerifyStatus } from "@/lib/admin-verify";
import { useAdmin } from "./AdminShell";
import { DocViewer } from "./DocViewer";
import { EntityAvatar } from "@/components/EntityAvatar";
import { setCount } from "@/lib/counts";

const TABS: [VerifyStatus, string][] = [
  ["PENDING", "대기"],
  ["REJECTED", "반려"],
  ["APPROVED", "승인"],
];
const STATUS: Record<VerifyStatus, [string, string]> = {
  PENDING: ["심사 대기", "bg-surface-2 text-ink"],
  APPROVED: ["승인됨", "bg-accent-soft text-accent"],
  REJECTED: ["반려됨", "bg-danger-soft text-danger"],
};
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color,color] duration-200 ease-lfall";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

const sortFor = (tab: VerifyStatus) => (a: VerifyRequest, b: VerifyRequest) =>
  tab === "PENDING" ? a.submittedAt.localeCompare(b.submittedAt) : b.submittedAt.localeCompare(a.submittedAt);
const firstPendingOf = (xs: VerifyRequest[]) => xs.filter((v) => v.status === "PENDING").sort(sortFor("PENDING"))[0];

/** 서버 에러 코드 → 문구 (lftall-api #37) */
const VERIFY_ERRORS: Record<string, string> = {
  ALREADY_DECIDED: "이미 다른 관리자가 처리한 신청이에요. 목록을 다시 불러왔습니다.",
  NOT_FOUND: "신청을 찾을 수 없어요. 목록을 다시 불러왔습니다.",
};

function ageBadge(v: VerifyRequest) {
  if (v.status === "APPROVED") return { label: "승인", cls: "bg-accent-soft text-accent" };
  if (v.status === "REJECTED") return { label: "반려", cls: "bg-danger-soft text-danger" };
  const d = daysSince(v.submittedAt);
  if (d === 0) return { label: "오늘", cls: "bg-accent-soft text-accent" };
  if (d >= 3) return { label: `${d}일 경과`, cls: "bg-danger-soft text-danger" };
  return { label: `${d}일`, cls: "bg-surface-2 text-dim" };
}

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-4 py-6">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative max-h-[calc(100vh-48px)] w-full max-w-[520px] overflow-y-auto rounded-card border border-hair bg-bg p-6 shadow-[0_24px_64px_rgba(16,16,16,.28)]"
        style={{ animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
      >
        {children}
      </div>
    </div>
  );
}

export function VerifyBoard({ initial, focusOrg }: { initial: VerifyRequest[]; focusOrg?: string }) {
  const { me, isSuper } = useAdmin();
  const actor = `${isSuper ? "최고관리자" : "운영자"} ${me.name}`;

  const [items, setItems] = useState(initial);
  // 사이드바 · 헤더 배지에 지금 대기 건수를 알립니다
  useEffect(() => setCount("admin:verify", items.filter((x) => x.status === "PENDING").length), [items]);
  const [tab, setTab] = useState<VerifyStatus>("PENDING");
  const firstPending = firstPendingOf(initial);
  const [selId, setSelId] = useState<string | null>(
    (focusOrg && initial.find((v) => v.orgId === focusOrg)?.verificationId) || firstPending?.verificationId || null
  );
  const [tick, setTick] = useState(0);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [wide, setWide] = useState(true);

  const [approveOpen, setApproveOpen] = useState(false);
  const [memo, setMemo] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null); // null = 템플릿 자동
  const [allowResubmit, setAllowResubmit] = useState(true);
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

  const list = useMemo(() => items.filter((v) => v.status === tab).sort(sortFor(tab)), [items, tab]);
  const sel = list.find((v) => v.verificationId === selId) ?? list[0];
  const tabIdx = TABS.findIndex((t) => t[0] === tab);

  const pick = (id: string) => {
    setSelId(id);
    setTick((t) => t + 1);
  };
  const switchTab = (v: VerifyStatus) => {
    if (v === tab) return;
    setTab(v);
    const first = items.filter((x) => x.status === v).sort(sortFor(v))[0];
    setSelId(first?.verificationId ?? null);
    setTick((t) => t + 1);
  };

  // 처리 후 다음 대기 건으로 — 서버 모드는 목록을 다시 받아 처리자 · 시각 · 메모를 서버 값으로 맞춥니다
  const show = (next: VerifyRequest[]) => {
    setItems(next);
    setSelId(firstPendingOf(next)?.verificationId ?? null);
    setTick((t) => t + 1);
  };
  const reload = async () => show(await getVerifications(null));
  const settle = async (id: string, patch: Partial<VerifyRequest>, text: string) => {
    if (USE_MOCK) show(items.map((v) => (v.verificationId === id ? { ...v, ...patch } : v)));
    else await reload().catch(() => show(items.map((v) => (v.verificationId === id ? { ...v, ...patch } : v))));
    setChecked({});
    setApproveOpen(false);
    setRejectOpen(false);
    setMemo("");
    setReasons([]);
    setMsg(null);
    setAllowResubmit(true);
    setReasonError(false);
    say(text);
  };

  const fail = async (e: unknown) => {
    const code = e instanceof ApiError ? e.code ?? "" : "";
    say(VERIFY_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
    if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
      setApproveOpen(false);
      setRejectOpen(false);
      await reload().catch(() => {});
    }
  };

  const onApprove = async () => {
    if (!sel || busy) return;
    setBusy(true);
    try {
      await approveVerification(null, sel.verificationId, memo.trim());
      await settle(sel.verificationId, { status: "APPROVED", decidedBy: actor, decidedAt: new Date().toISOString(), decisionNote: memo.trim() || "서류 확인" }, `${sel.orgName} 인증을 승인했습니다`);
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  };

  const message = msg ?? (sel ? rejectTemplate(sel.orgName, reasons.length ? reasons : ["(사유를 골라 주세요)"], allowResubmit) : "");
  const onReject = async () => {
    if (!sel || busy) return;
    if (!reasons.length) {
      setReasonError(true);
      return;
    }
    setBusy(true);
    try {
      await rejectVerification(null, sel.verificationId, { reasons, message, allowResubmit });
      const note = reasons.join(" · ") + (allowResubmit ? " · 재제출 가능" : "");
      await settle(sel.verificationId, { status: "REJECTED", decidedBy: actor, decidedAt: new Date().toISOString(), decisionNote: note }, `${sel.orgName} 인증을 반려했습니다`);
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  };

  const checkedCount = sel ? VERIFY_CHECKS.filter((_, i) => checked[`${sel.verificationId}:${i}`]).length : 0;
  const st = sel ? STATUS[sel.status] : null;

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative grid grid-cols-[repeat(3,minmax(88px,1fr))] rounded-control border border-hair bg-bg p-1">
          <span
            aria-hidden
            className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-control bg-accent-soft transition-transform duration-[280ms] ease-lfall"
            style={{ transform: `translateX(${tabIdx * 100}%)` }}
          />
          {TABS.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={tab === v}
              onClick={() => switchTab(v)}
              className={`relative inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                tab === v ? "text-accent" : "text-dim"
              }`}
            >
              {label}
              <span className="tabular text-[13px] font-bold">{items.filter((x) => x.status === v).length}</span>
            </button>
          ))}
        </div>
        <span className="text-[13px] text-dim">
          오래된 신청부터<span className="max-sm:hidden"> · 3일 넘게 대기하면 빨간색으로 표시됩니다</span>
        </span>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[300px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`gap-2 pb-0.5 ${wide ? "sticky top-[88px] grid" : "flex overflow-x-auto"}`}>
          {list.map((v) => {
            const on = sel?.verificationId === v.verificationId;
            const a = ageBadge(v);
            return (
              <button
                key={v.verificationId}
                type="button"
                onClick={() => pick(v.verificationId)}
                className={`flex flex-none items-center gap-3 rounded-card border bg-bg p-3.5 text-left transition-[border-color,box-shadow] duration-200 ease-lfall ${
                  wide ? "w-full" : "w-[min(280px,82vw)]"
                } ${on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"}`}
              >
                <EntityAvatar className="tabular flex h-10 w-10 flex-none items-center justify-center rounded-control border border-hair bg-surface text-[13px] font-bold text-dim" game={v.game} fallback={v.initials} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] font-bold text-ink">{v.orgName}</span>
                    {v.resubmit && <span className="flex-none rounded-badge border border-hair px-1.5 text-[13px] font-semibold text-dim">재제출</span>}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-dim">
                    {v.status === "PENDING" ? `${v.game} · ${v.level} · 서류 ${v.docs.length}개` : `${v.decidedBy ?? "-"} · ${adminTime(v.decidedAt)}`}
                  </span>
                </span>
                <span className={`tabular flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${a.cls}`}>{a.label}</span>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">{tab === "PENDING" ? "대기 중인 신청이 없어요" : "아직 없습니다"}</div>
              <p className="mt-1.5 text-[13px] text-dim">{tab === "PENDING" ? "새 신청이 오면 사이드바에 건수가 표시됩니다." : "처리한 신청이 여기에 쌓입니다."}</p>
            </div>
          )}
        </div>

        {sel && st && (
          <article
            key={`${sel.verificationId}-${tick}`}
            className="grid overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="flex flex-wrap items-start gap-3.5 border-b border-hair px-4 py-5 sm:px-6 sm:py-[22px]">
              <EntityAvatar className="tabular flex h-12 w-12 flex-none items-center justify-center rounded-card sm:h-14 sm:w-14 border border-hair bg-surface text-[15px] font-extrabold text-dim" game={sel.game} fallback={sel.initials} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-0 text-[22px] font-extrabold tracking-[-0.03em] text-ink [overflow-wrap:anywhere] sm:text-[26px]">{sel.orgName}</h2>
                  <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {[sel.game, sel.level, sel.region].map((t) => (
                    <span key={t} className="rounded-badge border border-hair bg-surface px-[9px] py-[3px] text-[13px] font-semibold text-dim">{t}</span>
                  ))}
                </div>
              </div>
              {/* 640px 미만: 신청일 · 이메일은 아래 줄로 */}
              <div className="tabular min-w-0 text-[13px] leading-relaxed text-dim max-sm:basis-full sm:max-w-[40%] sm:flex-none sm:text-right">
                <div>{adminTime(sel.submittedAt, true)} 신청</div>
                <div className="[overflow-wrap:anywhere]">{sel.applicantEmail}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              {sel.history && (
                <div className="flex flex-wrap items-center gap-2 rounded-control bg-surface-2 px-3.5 py-2.5 text-[13px] text-ink">
                  <strong className="font-bold">이전 신청</strong>
                  <span className="tabular text-dim">{sel.history}</span>
                </div>
              )}

              <section>
                <h3 className="mb-2.5 text-[17px] font-extrabold tracking-[-0.02em] text-ink">구단 정보</h3>
                <dl className="grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
                  {sel.facts.map((f) => (
                    <div key={f.k} className="flex gap-3 border-b border-hair py-[11px]">
                      <dt className="w-[84px] flex-none text-[13px] text-dim">{f.k}</dt>
                      <dd className="min-w-0 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{f.v}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section>
                <div className="mb-2.5 flex items-baseline gap-2">
                  <h3 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">제출 서류</h3>
                  <span className="tabular text-[13px] text-dim">{sel.docs.length}개</span>
                </div>
                <DocViewer docs={sel.docs} wide={wide} uploadedAt={adminTime(sel.submittedAt, true)} />
              </section>

              <section>
                <h3 className="mb-2.5 text-[17px] font-extrabold tracking-[-0.02em] text-ink">확인할 것</h3>
                <div className="grid gap-1.5">
                  {VERIFY_CHECKS.map((label, i) => {
                    const key = `${sel.verificationId}:${i}`;
                    const on = !!checked[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => setChecked((c) => ({ ...c, [key]: !on }))}
                        className={`flex w-full items-center gap-2.5 rounded-control border border-hair px-3 py-2.5 text-left transition-[background-color] duration-200 ease-lfall ${on ? "bg-accent-soft" : "bg-surface"}`}
                      >
                        <span
                          className={`flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[13px] font-extrabold text-accent-fill-ink transition-[background-color] duration-200 ease-lfall ${
                            on ? "border-accent-fill bg-accent-fill" : "border-hair bg-bg"
                          }`}
                        >
                          {on ? "✓" : ""}
                        </span>
                        <span className="text-[15px] text-ink">{label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="tabular mt-2 text-[13px] text-dim">
                  {checkedCount} / {VERIFY_CHECKS.length} 확인 · 체크는 심사자 참고용이며 저장되지 않습니다
                </p>
              </section>
            </div>

            {sel.status === "PENDING" ? (
              <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="min-w-0 flex-1 text-[13px] text-dim max-sm:basis-full">처리하면 구단에 이메일·디스코드 DM으로 결과가 가고, 처리 기록에 남습니다.</span>
                <button
                  type="button"
                  onClick={() => {
                    setReasons([]);
                    setMsg(null);
                    setAllowResubmit(true);
                    setReasonError(false);
                    setRejectOpen(true);
                  }}
                  className={`${ghost} justify-center hover:border-danger hover:text-danger max-sm:flex-1`}
                >
                  반려
                </button>
                <button type="button" onClick={() => setApproveOpen(true)} className={`${primary} justify-center max-sm:flex-1`} style={primaryShadow}>
                  승인
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 border-t border-hair bg-surface px-4 py-3.5 text-[13px] text-dim sm:px-6">
                <strong className="text-ink">{sel.decidedBy}</strong>
                <span className="tabular">{adminTime(sel.decidedAt, true)}</span>
                <span>{sel.decisionNote}</span>
              </div>
            )}
          </article>
        )}
      </div>

      {approveOpen && sel && (
        <Modal onClose={() => setApproveOpen(false)}>
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{sel.orgName} 인증을 승인할까요?</h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            승인하면 공고·구단 프로필에 <strong className="text-ink">인증 구단</strong> 배지가 바로 붙고, 구단에 승인 알림이 갑니다.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">내부 메모 (선택 · 처리 기록에만 남음)</span>
            <input type="text" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예) 사업자등록증 · 대회 참가 확인서 대조 완료" className={`${field} h-11`} />
          </label>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onApprove} className={primary} style={primaryShadow}>
              {busy ? "처리 중…" : "승인"}
            </button>
            <button type="button" onClick={() => setApproveOpen(false)} className={`${ghost} hover:border-accent-fill hover:bg-surface-2`}>
              취소
            </button>
          </div>
        </Modal>
      )}

      {rejectOpen && sel && (
        <Modal onClose={() => setRejectOpen(false)}>
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{sel.orgName} 인증 반려</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">사유를 하나 이상 고르세요. 아래 안내문이 구단에 그대로 전달됩니다.</p>
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {REJECT_REASONS.map((r) => {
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
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">구단에 보낼 안내</span>
              <span className="tabular ml-auto text-[13px] text-dim">{message.length} / 500</span>
            </span>
            <textarea
              value={message}
              onChange={(e) => setMsg(e.target.value.slice(0, 500))}
              rows={5}
              maxLength={500}
              className={`${field} block resize-y py-3 leading-relaxed`}
            />
          </label>
          <button type="button" role="switch" aria-checked={allowResubmit} onClick={() => setAllowResubmit((v) => !v)} className="mt-3 flex w-full items-center gap-2.5 text-left">
            <span className={`relative block h-[22px] w-[38px] flex-none rounded-full transition-[background-color] duration-200 ease-lfall ${allowResubmit ? "bg-accent-fill" : "bg-[var(--border)]"}`}>
              <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white transition-[left] duration-200 ease-lfall ${allowResubmit ? "left-[19px]" : "left-[3px]"}`} />
            </span>
            <span className="text-[15px] text-ink">
              서류를 고쳐 <strong>다시 제출할 수 있게</strong> 하기
            </span>
          </button>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onReject} className="inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90">
              {busy ? "처리 중…" : "반려"}
            </button>
            <button type="button" onClick={() => setRejectOpen(false)} className={`${ghost} hover:border-accent-fill hover:bg-surface-2`}>
              취소
            </button>
          </div>
        </Modal>
      )}

      {toast && (
        <div role="status" className="fixed bottom-7 left-1/2 z-[70] -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-control bg-ink px-4 py-3 text-[15px] font-semibold text-bg shadow-[0_12px_32px_rgba(16,16,16,.25)]" style={{ animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both" }}>
            <span className="block h-2 w-2 rounded-full bg-accent-fill" />
            {toast}
          </div>
        </div>
      )}
    </main>
  );
}
