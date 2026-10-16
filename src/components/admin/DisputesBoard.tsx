"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, decideClanWarDispute, getClanWarDisputes, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { daysSince } from "@/lib/admin-verify";
import { ClanWarDispute, DISPUTE_KIND, DISPUTE_SCORES, DisputeOutcome, DisputeSide, disputeDelta } from "@/lib/admin-disputes";
import { Toast } from "@/components/ui/Dialog";
import { useAdmin } from "./AdminShell";
import { setCount } from "@/lib/counts";

type Tab = "OPEN" | "DECIDED";
const EASE = "cubic-bezier(0.4,0,0.2,1)";
const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const fmtD = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "±0");
/** 서버 에러 코드 → 문구 (lftall-api #43) */
const DISPUTE_ERRORS: Record<string, string> = {
  ALREADY_DECIDED: "이미 판정된 분쟁이에요 (자동 몰수 포함). 목록을 다시 불러왔습니다.",
  NOT_FOUND: "분쟁을 찾을 수 없어요. 목록을 다시 불러왔습니다.",
  SCORE_REQUIRED: "이긴 팀 기준 최종 스코어를 골라 주세요.",
};
/** 그 팀 시각 옆 꼬리말 — score 로 무엇을 한 시각인지 알 수 있어요 */
const atLabel = (x: DisputeSide) => {
  if (!x.at) return x.score === "응답 없음" ? "아직 소명하지 않았어요" : x.score === "미입력" ? "결과를 입력하지 않았어요" : "";
  const what = x.score === "노쇼 신고" ? "신고" : x.score === "소명" ? "소명" : "입력";
  return `${adminTime(x.at)} ${what}`;
};

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`tabular inline-flex h-10 items-center rounded-control border px-3.5 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
        on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-surface text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function SideCard({ x, noshow, picked }: { x: DisputeSide; noshow: boolean; picked: boolean }) {
  const claim = noshow ? "" : (() => {
    const [p, q] = x.score.split(" : ").map(Number);
    if (Number.isNaN(p) || Number.isNaN(q)) return ""; // "미입력"
    return p > q ? "승리 주장" : "패배 인정";
  })();
  return (
    <div className={`grid gap-2.5 rounded-card border bg-surface px-4 py-3.5 transition-[border-color] duration-200 ease-lfall ${picked ? "border-accent-fill" : "border-hair"}`}>
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-10 w-10 flex-none items-center justify-center overflow-hidden rounded-control border border-hair bg-bg font-black tracking-[-0.02em] text-accent"
          style={{ fontSize: x.tag.length >= 4 ? 11 : 13 }}
        >
          {x.tag}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-extrabold text-ink">{x.name}</div>
          <div className="tabular text-[13px] text-dim">{x.meta}</div>
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[13px] text-dim">입력한 결과</span>
        <span className="tabular text-[26px] font-extrabold tracking-[-0.02em] text-ink">{x.score}</span>
        {claim && <span className={`text-[13px] font-bold ${claim === "승리 주장" ? "text-accent" : "text-dim"}`}>{claim}</span>}
      </div>
      <div className="tabular text-[13px] text-dim">{atLabel(x)}</div>
      <div className="grid grid-cols-3 gap-1.5">
        {x.shots.map((src, i) =>
          src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <a key={i} href={src} target="_blank" rel="noreferrer" className="block aspect-video overflow-hidden rounded-control border border-hair">
              <img src={src} alt={`스크린샷 ${i + 1}`} className="h-full w-full object-cover" />
            </a>
          ) : (
            <div key={i} className="flex aspect-video items-center justify-center rounded-control border border-dashed border-hair bg-bg text-[13px] font-semibold text-dim">
              스크린샷 {i + 1}
            </div>
          )
        )}
        {x.shots.length === 0 && (
          <div className="col-span-full rounded-control bg-danger-soft px-2.5 py-2 text-[13px] font-semibold text-danger">스크린샷을 올리지 않았어요</div>
        )}
      </div>
      {x.memo && <p className="rounded-control bg-bg px-2.5 py-2 text-[13px] leading-[1.55] text-ink [overflow-wrap:anywhere]">“{x.memo}”</p>}
    </div>
  );
}

export function DisputesBoard({ initial }: { initial: ClanWarDispute[] }) {
  const { me, isSuper } = useAdmin();
  const actor = `${isSuper ? "최고관리자" : "운영자"} ${me.name}`;

  const [items, setItems] = useState(initial);
  // 사이드바 · 헤더 배지에 지금 대기 건수를 알립니다
  useEffect(() => setCount("admin:disputes", items.filter((d) => d.status === "OPEN").length), [items]);
  const [tab, setTab] = useState<Tab>("OPEN");
  const [selId, setSelId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [out, setOut] = useState<DisputeOutcome | null>(null);
  const [score, setScore] = useState<string | null>(null);
  const [memo, setMemo] = useState("");
  const [tried, setTried] = useState(false);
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
    toastT.current = setTimeout(() => setToast(null), 2600);
  };
  const reset = () => {
    setOut(null);
    setScore(null);
    setMemo("");
    setTried(false);
    setTick((t) => t + 1);
  };

  const list = useMemo(
    () =>
      items
        .filter((d) => d.status === tab)
        .sort((a, b) => (tab === "OPEN" ? a.opened.localeCompare(b.opened) : b.opened.localeCompare(a.opened))),
    [items, tab]
  );
  const sel = list.find((d) => d.id === selId) ?? list[0];
  const winner = sel ? (out === "A" ? sel.a : out === "B" ? sel.b : null) : null;
  const needScore = !!sel && !!winner && sel.format !== "단판";
  const scoreOk = !needScore || !!score;
  const memoOk = memo.trim().length >= 10;

  const outcomes: [DisputeOutcome, string][] = !sel
    ? []
    : sel.kind === "NOSHOW"
      ? [
          ["A", `${sel.a.tag} 몰수승 (노쇼 인정)`],
          ["VOID", "기각 · 다시 일정 잡기"],
        ]
      : [
          ["A", `${sel.a.tag} 승`],
          ["B", `${sel.b.tag} 승`],
          ["VOID", "무효 · 재경기"],
        ];
  const preview =
    sel && winner
      ? ([
          [sel.a.tag, disputeDelta(sel.a.rating, sel.b.rating, out === "A", sel.promo)],
          [sel.b.tag, disputeDelta(sel.b.rating, sel.a.rating, out === "B", sel.promo)],
        ] as [string, number][])
      : [];

  const decide = async () => {
    if (!sel || busy) return;
    if (!out || !scoreOk || !memoOk) {
      setTried(true);
      return;
    }
    const finalScore = winner ? (sel.format === "단판" ? "1 : 0" : score!) : undefined;
    const text = winner
      ? `${winner.tag} ${finalScore} 승${sel.kind === "NOSHOW" ? " (노쇼 몰수)" : ""}`
      : sel.kind === "NOSHOW"
        ? "노쇼 신고 기각 · 재일정"
        : "무효 · 재경기";
    setBusy(true);
    try {
      await decideClanWarDispute(null, sel.id, { outcome: out, score: finalScore, reason: memo.trim() });
      // 서버 모드는 목록을 다시 받아 판정 문구 · 시각 · 메모를 서버 값으로 맞춥니다
      const local = () =>
        setItems((xs) =>
          xs.map((d) => (d.id === sel.id ? { ...d, status: "DECIDED", decidedAt: new Date().toISOString(), decision: `${actor} · ${text} · ${memo.trim()}` } : d))
        );
      if (USE_MOCK) local();
      else await getClanWarDisputes(null).then(setItems, local);
      setSelId(null);
      reset();
      say(`판정했어요 · ${text}`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      say(DISPUTE_ERRORS[code] ?? (e instanceof ApiError ? e.message : "판정하지 못했어요. 잠시 후 다시 시도해 주세요"));
      if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        await getClanWarDisputes(null).then(setItems, () => {});
        setSelId(null);
        reset();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["OPEN", "판정 대기"],
              ["DECIDED", "판정 완료"],
            ] as [Tab, string][]
          ).map(([v, label]) => {
            const on = tab === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (on) return;
                  setTab(v);
                  setSelId(null);
                  reset();
                }}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{items.filter((d) => d.status === v).length}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[13px] text-dim">결과가 엇갈린 대전과 노쇼 신고 · 판정 전까지 레이팅은 바뀌지 않아요 · 오래된 것부터</span>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[320px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${wide ? "sticky top-[88px]" : ""}`}>
          {list.map((d) => {
            const on = sel?.id === d.id;
            const k = DISPUTE_KIND[d.kind];
            const age = daysSince(d.opened);
            const open = d.status === "OPEN";
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  if (on) return;
                  setSelId(d.id);
                  reset();
                }}
                className={`grid min-w-0 gap-1.5 rounded-card border bg-bg px-3.5 py-3 text-left transition-[border-color,box-shadow] duration-200 ease-lfall hover:border-accent-fill ${
                  on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-extrabold ${k.cls}`}>{k.label}</span>
                  {d.promo && <span className="flex-none rounded-badge bg-ink px-1.5 py-px text-[13px] font-extrabold text-bg">승강전</span>}
                  <span
                    className={`tabular ml-auto flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${
                      open && age >= 2 ? "bg-danger-soft text-danger" : "bg-surface-2 text-dim"
                    }`}
                  >
                    {open ? (age === 0 ? "오늘" : `${age}일${age >= 2 ? " 경과" : ""}`) : adminTime(d.decidedAt).split(" ")[0]}
                  </span>
                </span>
                <span className="tabular truncate text-[15px] font-bold text-ink">
                  [{d.a.tag}] vs [{d.b.tag}]
                </span>
                <span className="tabular truncate text-[13px] text-dim">
                  {d.game} · {d.format} · {adminTime(d.when)}
                </span>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">판정할 대전이 없어요</div>
              <p className="mt-1.5 text-[13px] text-dim">결과가 엇갈리면 사이드바에 건수가 표시돼요.</p>
            </div>
          )}
        </div>

        {sel && (
          <article
            key={`${sel.id}-${tick}`}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both` }}
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-hair px-4 py-4 sm:px-6">
              <span className={`rounded-badge px-[9px] py-0.5 text-[13px] font-extrabold ${DISPUTE_KIND[sel.kind].cls}`}>{DISPUTE_KIND[sel.kind].label}</span>
              <span className="tabular text-[15px] font-bold text-ink">
                [{sel.a.tag}] {sel.a.name} vs [{sel.b.tag}] {sel.b.name}
              </span>
              <span className="tabular ml-auto text-[13px] text-dim">접수 {adminTime(sel.opened, true)}</span>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              {sel.status === "DECIDED" && (
                <div className="grid gap-1 rounded-control bg-accent-soft px-3.5 py-3">
                  <strong className="tabular text-[15px] font-extrabold text-accent">판정 완료 · {adminTime(sel.decidedAt, true)}</strong>
                  <span className="text-[13px] text-ink">{sel.decision}</span>
                </div>
              )}

              <dl className="tabular grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))]">
                {[
                  ["게임", sel.game],
                  ["방식", sel.format],
                  ["일시", adminTime(sel.when, true)],
                  ["구분", sel.promo ? "승강전 · 레이팅 1.5배" : "매치"],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-3 border-b border-hair py-[11px]">
                    <dt className="w-[72px] flex-none text-[13px] text-dim">{k}</dt>
                    <dd className="min-w-0 text-[15px] font-semibold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>

              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>양쪽이 낸 결과</h3>
                  <span className="text-[13px] text-dim">{sel.kind === "NOSHOW" ? "신고한 쪽 · 신고된 쪽" : "스코어는 각 팀 기준이에요"}</span>
                </div>
                <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
                  <SideCard x={sel.a} noshow={sel.kind === "NOSHOW"} picked={out === "A"} />
                  <SideCard x={sel.b} noshow={sel.kind === "NOSHOW"} picked={out === "B"} />
                </div>
              </section>

              <section>
                <h3 className={`${h3} mb-2.5`}>참고</h3>
                <div className="grid gap-1.5">
                  {sel.notes.map(([mark, tone, text], i) => (
                    <div key={i} className="flex items-start gap-2 text-[13px] leading-relaxed text-ink">
                      <span className={`flex-none font-extrabold ${tone === "danger" ? "text-danger" : tone === "accent" ? "text-accent" : "text-dim"}`}>{mark}</span>
                      <span>{text}</span>
                    </div>
                  ))}
                </div>
              </section>

              {sel.status === "OPEN" && (
                <section className="grid gap-3">
                  <h3 className={h3}>판정</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {outcomes.map(([v, label]) => (
                      <Chip
                        key={v}
                        on={out === v}
                        onClick={() => {
                          setOut(v);
                          setScore(null);
                          setTried(false);
                        }}
                      >
                        {label}
                      </Chip>
                    ))}
                  </div>
                  {needScore && winner && (
                    <div>
                      <span className="mb-1.5 block text-[13px] font-semibold text-dim">최종 스코어 ({winner.tag} 기준)</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(DISPUTE_SCORES[sel.format] ?? []).map((v) => (
                          <Chip
                            key={v}
                            on={score === v}
                            onClick={() => {
                              setScore(v);
                              setTried(false);
                            }}
                          >
                            {v}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  )}
                  {preview.length > 0 && (
                    <div className="tabular grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))]">
                      {preview.map(([t, n]) => (
                        <div key={t} className={`rounded-control px-3.5 py-2.5 ${n >= 0 ? "bg-accent-soft" : "bg-danger-soft"}`}>
                          <div className="text-[13px] text-ink">{t} 레이팅</div>
                          <div className={`mt-0.5 text-[20px] font-extrabold ${n >= 0 ? "text-accent" : "text-danger"}`}>{fmtD(n)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold text-dim">판정 사유 (양쪽 클랜장에게 그대로 전달돼요)</span>
                    <textarea
                      value={memo}
                      onChange={(e) => setMemo(e.target.value.slice(0, 300))}
                      rows={3}
                      maxLength={300}
                      placeholder={`예) 양쪽 스크린샷 중 ${sel.a.tag} 쪽 최종 결과 화면이 경기 시각·맵과 일치합니다.`}
                      className={`block w-full resize-y rounded-control border bg-surface p-3 text-[15px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)] ${
                        tried && !memoOk ? "border-danger" : "border-hair"
                      }`}
                    />
                  </label>
                  {tried && (!out || !scoreOk || !memoOk) && (
                    <p className="-mt-1 text-[13px] font-semibold text-danger">
                      {!out ? "판정 결과를 골라 주세요." : !scoreOk ? "최종 스코어를 골라 주세요." : "판정 사유를 10자 이상 적어 주세요."}
                    </p>
                  )}
                </section>
              )}
            </div>

            {sel.status === "OPEN" && (
              <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
                <span className="flex-1 text-[13px] text-dim max-sm:basis-full sm:min-w-[200px]">판정하면 바로 레이팅에 반영되고, 양쪽에 사이트 알림 · 디스코드 DM이 가요</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={decide}
                  className="inline-flex h-11 items-center justify-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45 max-sm:flex-1"
                  style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
                >
                  {busy ? "처리 중…" : "판정 확정"}
                </button>
              </div>
            )}
          </article>
        )}
      </div>

      <Toast text={toast} />
    </main>
  );
}
