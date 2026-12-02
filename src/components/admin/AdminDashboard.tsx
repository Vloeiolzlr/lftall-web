"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminDashboard as Data, AuditTone, Metric, adminTime } from "@/lib/admin";
import { agoLabel } from "@/lib/clans";
import { useAdmin } from "./AdminShell";
import { EntityAvatar } from "@/components/EntityAvatar";

const card = "rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark";
const h2 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const smallBtn =
  "inline-flex h-[34px] flex-none items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";

const METRICS: [Metric, string, string][] = [
  ["signup", "가입", "명 가입"],
  ["posting", "공고", "건 등록"],
  ["apply", "지원", "건 지원"],
  ["visit", "방문자", "명 방문"],
];
const TONE: Record<AuditTone, string> = {
  approve: "bg-accent-soft text-accent",
  reject: "bg-danger-soft text-danger",
  suspend: "bg-danger-soft text-danger",
  hide: "bg-surface-2 text-ink",
  banner: "bg-surface-2 text-ink",
};
const TODO_HREF = { verify: "/admin/verify", reports: "/admin/reports", members: "/admin/members?status=EXPIRING", tournaments: "/admin/tournaments" } as const;

/** "2026-10-05" (한국 날짜) → 그 날짜의 Date (막대 날짜 · 요일 계산용) */
const dateOf = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const dayLabel = (d: Date) =>
  `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")} (${"일월화수목금토"[d.getDay()]})`;

function Delta({ pct }: { pct: number }) {
  const up = pct >= 0;
  return (
    <span className={`tabular rounded-badge px-1.5 py-0.5 text-[13px] font-bold ${up ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}>
      {up ? "▲" : "▼"} {Math.abs(pct)}%
    </span>
  );
}

export function AdminDashboard({ data }: { data: Data }) {
  const { isSuper } = useAdmin();
  const [metric, setMetric] = useState<Metric>("signup");
  const [range, setRange] = useState<14 | 30>(14);
  // 막대에 마우스를 올리면 그 날 수치, 아니면 오늘 수치
  const [hover, setHover] = useState<number | null>(null);

  const sum = (k: Metric, a: number, b?: number) => data.series[k].slice(a, b).reduce((x, y) => x + y, 0);
  const kpi = (k: Metric) => {
    const now = sum(k, -7);
    const prev = sum(k, -14, -7);
    // 직전 7일이 0 이면 비율을 못 내니 0% 로
    return { now, pct: prev ? Math.round(((now - prev) / prev) * 100) : 0 };
  };

  const vals = data.series[metric].slice(-range);
  const max = Math.max(1, ...vals);
  const end = dateOf(data.today); // 서버 기준일 (한국 날짜) — 마지막 막대
  const mIdx = METRICS.findIndex((m) => m[0] === metric);

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-5 px-4 pb-24 pt-5 sm:gap-6 sm:px-7 sm:pt-7">
      {/* 오늘 처리할 일 */}
      <section className="grid gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink sm:text-[26px]">오늘 처리할 일</h2>
          <span className="tabular text-[15px] text-dim">{dayLabel(end)}</span>
        </div>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
          {data.todos.map((t) => (
            <Link
              key={t.key}
              href={TODO_HREF[t.key]}
              className={`${card} grid gap-2.5 p-5 transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill`}
            >
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold text-ink">{t.label}</span>
                {t.flag && <span className="rounded-badge bg-danger-soft px-[7px] py-0.5 text-[13px] font-bold text-danger">{t.flag}</span>}
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="tabular text-[44px] font-extrabold leading-none tracking-[-0.03em] text-ink">{t.value}</span>
                <span className="text-[15px] text-dim">건 대기</span>
              </div>
              <div className="flex items-center gap-1.5 text-[13px] text-dim">
                {t.note}
                <span className="ml-auto font-bold text-accent">{t.cta} →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 지표 */}
      {/* 640px 미만: 2칸씩 */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 sm:[grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
        {(
          [
            ["신규 가입", kpi("signup")],
            ["새 공고", kpi("posting")],
            ["지원", kpi("apply")],
            ["모집 중 공고", { now: data.activePostings.value, pct: data.activePostings.deltaPct }],
          ] as const
        ).map(([label, k]) => (
          <div key={label} className="min-w-0 rounded-card border border-hair bg-bg px-4 py-4 sm:px-5 sm:py-[18px]">
            <div className="text-[13px] font-semibold text-dim">{label}</div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="tabular text-[22px] font-extrabold tracking-[-0.02em] text-ink sm:text-[26px]">{k.now.toLocaleString("ko-KR")}</span>
              <Delta pct={k.pct} />
            </div>
            <div className="mt-1 text-[13px] text-dim">
              지난 7일<span className="max-sm:hidden"> · 직전 7일 대비</span>
            </div>
          </div>
        ))}
      </section>

      {/* 추이 */}
      <section className={`${card} px-4 py-5 sm:px-6 sm:py-[22px]`}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className={h2}>추이</h2>
          <div className="relative grid grid-cols-[repeat(4,minmax(64px,1fr))] rounded-control bg-surface-2 p-1">
            <span
              aria-hidden
              className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/4)] rounded-control bg-bg shadow-card transition-transform duration-[280ms] ease-lfall dark:shadow-card-dark"
              style={{ transform: `translateX(${mIdx * 100}%)` }}
            />
            {METRICS.map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={metric === v}
                onClick={() => setMetric(v)}
                className={`relative h-[30px] whitespace-nowrap px-2.5 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${metric === v ? "text-ink" : "text-dim"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex gap-1">
            {([14, 30] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                className={`inline-flex h-8 items-center rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                  range === r ? "border-accent-fill bg-accent-soft text-accent" : "border-transparent text-dim hover:text-ink"
                }`}
              >
                {r}일
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-2">
          <span className="tabular text-[26px] font-extrabold text-ink">{vals.reduce((a, b) => a + b, 0).toLocaleString("ko-KR")}</span>
          <span className="text-[13px] text-dim">
            최근 {range}일 {METRICS[mIdx][2]} · 마지막 막대가 오늘
          </span>
        </div>
        <div className={`relative mt-4 flex h-[180px] items-end border-b border-hair pb-[22px] ${range > 14 ? "gap-1" : "gap-2"}`}>
          {vals.map((v, i) => {
            const d = new Date(end);
            d.setDate(end.getDate() - (vals.length - 1 - i));
            const last = i === vals.length - 1;
            const hot = i === (hover == null || hover >= vals.length ? vals.length - 1 : hover);
            const h = `${Math.max(4, Math.round((v / max) * 100))}%`;
            const unit = { signup: "명 가입", posting: "건 등록", apply: "건 지원", visit: "명 방문" }[metric];
            const show = range <= 14 ? i % 2 === vals.length % 2 || last : i % 5 === 4 || last;
            // 640px 미만은 날짜 글자가 겹치니 14일은 4칸, 30일은 10칸마다만
            const showNarrow = (vals.length - 1 - i) % (range <= 14 ? 4 : 10) === 0;
            return (
              <div key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="relative flex h-full flex-1 flex-col justify-end">
                {hot && (
                  <span
                    className="tabular pointer-events-none absolute left-1/2 z-[2] grid gap-px whitespace-nowrap rounded-control border border-hair bg-bg px-2.5 py-1.5 shadow-[0_8px_20px_rgba(16,16,16,.12)]"
                    style={{
                      bottom: `calc(${h} + 8px)`,
                      // transform 은 등장 애니메이션이 덮어쓰므로 별도 translate 속성으로 옮깁니다
                      translate: `${i < 2 ? "-15%" : i > vals.length - 3 ? "-85%" : "-50%"} 0`,
                      animation: "lf-in-a .18s cubic-bezier(0.4,0,0.2,1) both",
                    }}
                  >
                    <span className="text-[13px] text-dim">
                      {d.getMonth() + 1}월 {d.getDate()}일 ({"일월화수목금토"[d.getDay()]}){last ? " · 오늘" : ""}
                    </span>
                    <span className="text-[15px] font-extrabold text-ink">
                      {v.toLocaleString("ko-KR")}
                      {unit}
                    </span>
                  </span>
                )}
                <div
                  className="rounded-t transition-[height,background-color] duration-[450ms] ease-lfall"
                  style={{
                    height: h,
                    background: hot || last ? "var(--accent-fill)" : "color-mix(in srgb, var(--accent-fill) 35%, var(--surface-2))",
                  }}
                />
                {(show || showNarrow) && (
                  <span className={`tabular absolute -bottom-[22px] left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] text-dim ${show ? "" : "sm:hidden"} ${showNarrow ? "" : "max-sm:hidden"}`}>
                    {d.getMonth() + 1}.{d.getDate()}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 대기열 */}
      <section className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,440px),1fr))]">
        <div className={`${card} p-4 sm:p-5`}>
          <div className="mb-3 flex items-center gap-2">
            <h2 className={h2}>구단 인증 심사 대기</h2>
            <Link href="/admin/verify" className="ml-auto text-[13px] font-bold text-accent">
              전체 보기 →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {data.verifyQueue.map((v) => (
              <div key={v.orgId} className="flex items-center gap-2.5 rounded-control border border-hair bg-surface px-3 py-3 sm:gap-3 sm:px-3.5">
                <EntityAvatar className="tabular flex h-10 w-10 flex-none items-center justify-center rounded-control border border-hair bg-bg text-[13px] font-bold text-dim" game={v.meta.split(" · ")[0]} fallback={v.initials} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-bold text-ink">{v.name}</div>
                  <div className="mt-0.5 truncate text-[13px] text-dim">{v.meta}</div>
                </div>
                <span
                  className={`tabular flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${
                    v.ageDays >= 3 ? "bg-danger-soft text-danger" : v.ageDays === 0 ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                  }`}
                >
                  {v.ageDays === 0 ? "오늘" : v.ageDays >= 3 ? `${v.ageDays}일 경과` : `${v.ageDays}일`}
                </span>
                <Link href={`/admin/verify?org=${v.orgId}`} className={smallBtn}>
                  심사
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className={`${card} p-4 sm:p-5`}>
          <div className="mb-3 flex items-center gap-2">
            <h2 className={h2}>신고 대기</h2>
            <Link href="/admin/reports" className="ml-auto text-[13px] font-bold text-accent">
              전체 보기 →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {data.reportQueue.map((r) => (
              <div key={r.reportId} className="grid gap-1.5 rounded-control border border-hair bg-surface px-3.5 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-badge border border-hair bg-bg px-[7px] py-px text-[13px] font-bold text-ink">{r.kind}</span>
                  <span className={`text-[13px] font-bold ${r.urgent ? "text-danger" : "text-ink"}`}>{r.reason}</span>
                  <span suppressHydrationWarning className="tabular ml-auto text-[13px] text-dim">
                    {r.firstAt ? `${r.meta} · ${agoLabel(r.firstAt)}` : r.meta}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{r.target}</span>
                  <Link href={`/admin/reports?id=${r.reportId}`} className={smallBtn}>
                    검토
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 최근 처리 기록 */}
      <section className={`${card} p-4 sm:p-5`}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className={h2}>최근 처리 기록</h2>
          <span className="text-[13px] text-dim">모든 관리자 처리는 기록되며 지울 수 없습니다</span>
          {isSuper && (
            <Link href="/admin/audit" className="ml-auto text-[13px] font-bold text-accent">
              전체 기록 →
            </Link>
          )}
        </div>
        <div className="grid">
          {data.audit.map((l, i) => (
            <div key={l.id} className={`grid grid-cols-[80px_minmax(0,1fr)] items-center gap-2.5 px-1 py-3 sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:gap-3.5 ${i ? "border-t border-hair" : ""}`}>
              <span suppressHydrationWarning className="tabular text-[13px] text-dim">
                {adminTime(l.time)}
              </span>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[15px] text-ink">
                <strong className="font-bold">{l.actor}</strong>
                <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${TONE[l.tone]}`}>{l.action}</span>
                <span className="min-w-0 truncate">{l.target}</span>
              </div>
              <span className="hidden max-w-[240px] truncate text-[13px] text-dim sm:block">{l.note}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
