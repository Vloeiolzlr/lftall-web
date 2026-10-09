"use client";

import { useEffect, useRef, useState } from "react";

// 날짜 입력칸 — 칸을 누르면 달력이 펼쳐집니다 (공고 마감일 · 배너 노출 기간 · 공지 게시 기간)
// 값은 "YYYY-MM-DD", 비우면 "". 빠른 선택이 붙은 달력은 QuickDatePicker.

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD" (로컬 기준) */
export function toIso(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** "YYYY-MM-DD" → 로컬 자정. new Date("2026-09-30") 은 UTC 로 읽혀 KST 에서 하루 밀립니다 */
export function localDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
const label = (iso: string) => {
  const d = localDay(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW[d.getDay()]})`;
};

export function DatePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  hint,
  min,
}: {
  value: string;
  onChange: (iso: string) => void;
  /** 있으면 비울 수 있어요 (예: "즉시", "계속 노출") */
  placeholder?: string;
  disabled?: boolean;
  /** 칸 오른쪽 작은 글자 (예: D-12) */
  hint?: string;
  /** 이 날 이전은 고를 수 없어요 — 기본 오늘 */
  min?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const today = new Date();
  const todayIso = toIso(today);
  const minIso = min ?? todayIso;
  const base0 = value ? localDay(value) : today;
  const [view, setView] = useState(() => new Date(base0.getFullYear(), base0.getMonth(), 1));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const y = view.getFullYear();
  const m = view.getMonth();
  const lead = new Date(y, m, 1).getDay();
  const last = new Date(y, m + 1, 0).getDate();
  const minView = localDay(minIso);
  const canPrev = y > minView.getFullYear() || (y === minView.getFullYear() && m > minView.getMonth());

  return (
    <div ref={wrap} className="relative w-full min-w-[220px] max-w-[320px]">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => {
          const b = value ? localDay(value) : today;
          setView(new Date(b.getFullYear(), b.getMonth(), 1));
          setOpen((o) => !o);
        }}
        className={`flex h-11 w-full items-center gap-2 rounded-control border bg-surface px-3 text-left text-[15px] transition-[border-color,box-shadow] duration-200 ease-lfall disabled:cursor-not-allowed disabled:opacity-45 ${
          open ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"
        }`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none text-dim" aria-hidden>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 11h18" />
        </svg>
        <span className={`tabular min-w-0 flex-1 truncate ${value ? "font-semibold text-ink" : "text-dim"}`}>{value ? label(value) : placeholder ?? "날짜 선택"}</span>
        {hint && value && <span className="tabular flex-none text-[13px] font-semibold text-dim">{hint}</span>}
      </button>

      {open && (
        <div
          className="absolute left-0 top-[calc(100%+6px)] z-30 w-[312px] max-w-[calc(100vw-32px)] rounded-card border border-hair bg-bg p-3.5 shadow-[0_12px_28px_rgba(16,16,16,.14)]"
          style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}
        >
          <div className="mb-2.5 flex items-center gap-2">
            <button
              type="button"
              aria-label="이전 달"
              disabled={!canPrev}
              onClick={() => setView(new Date(y, m - 1, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill disabled:opacity-35"
            >
              ‹
            </button>
            <span className="tabular flex-1 text-center text-[15px] font-extrabold text-ink">
              {y}년 {m + 1}월
            </span>
            <button
              type="button"
              aria-label="다음 달"
              onClick={() => setView(new Date(y, m + 1, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill"
            >
              ›
            </button>
          </div>
          <div className="mb-1 grid grid-cols-7 gap-0.5">
            {DOW.map((d, i) => (
              <span key={d} className={`text-center text-[13px] font-semibold ${i === 0 || i === 6 ? "text-accent" : "text-dim"}`}>
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: Math.ceil((lead + last) / 7) * 7 }, (_, i) => {
              const n = i - lead + 1;
              if (n < 1 || n > last) return <span key={i} />;
              const v = toIso(new Date(y, m, n));
              const out = v < minIso;
              const on = v === value;
              const isToday = v === todayIso;
              const dow = (lead + n - 1) % 7;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={out}
                  aria-pressed={on}
                  onClick={() => {
                    onChange(v);
                    setOpen(false);
                  }}
                  className={`tabular h-9 rounded-control text-[15px] transition-[background-color,color] duration-150 ease-lfall disabled:cursor-default disabled:opacity-35 ${
                    on
                      ? "bg-accent-fill font-extrabold text-accent-fill-ink"
                      : `${isToday ? "font-extrabold shadow-[inset_0_0_0_1.5px_var(--accent-fill)]" : "font-medium"} ${
                          out ? "text-dim" : dow === 0 || dow === 6 ? "text-accent" : "text-ink"
                        } enabled:hover:bg-surface-2`
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-hair pt-2.5">
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="text-[13px] font-bold text-accent"
            >
              오늘
            </button>
            {placeholder && value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="ml-auto text-[13px] font-bold text-dim hover:text-danger"
              >
                비우기 · {placeholder}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
