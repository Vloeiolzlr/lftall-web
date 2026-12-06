"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";

// 날짜 입력칸 — 칸을 누르면 달력이 펼쳐집니다 (공고 마감일 · 배너 노출 기간 · 공지 게시 기간 · 지원서 날짜 질문)
// 값은 "YYYY-MM-DD", 비우면 "". 빠른 선택이 붙은 달력은 QuickDatePicker.

/** 요일 · 달 이름 — 언어별 */
export const DOW_BY: Record<Locale, string[]> = {
  ko: ["일", "월", "화", "수", "목", "금", "토"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};
export const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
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
const label = (iso: string, locale: Locale) => {
  const d = localDay(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW_BY[locale][d.getDay()]})`;
};

export function DatePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  hint,
  min,
  max,
  yearPicker = false,
  startAt,
  white = false,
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
  /** 이 날 이후는 고를 수 없어요 (예: 생년월일은 오늘) */
  max?: string;
  /** 흰 바탕 폼(카드 없이 페이지 위)에 놓일 때 — 칸 배경을 다른 입력칸과 같은 흰색으로 */
  white?: boolean;
  /** 달력 위 "2026년" 을 누르면 연도 목록 — 생년월일처럼 먼 날짜를 고를 때. "오늘" 버튼은 숨김 */
  yearPicker?: boolean;
  /** 값이 없을 때 처음 펼칠 달 (예: 생년월일은 "2005-01-01") — 기본 오늘 */
  startAt?: string;
}) {
  const t = useTranslations("datePicker");
  const locale = useLocale() as Locale;
  const DOW = DOW_BY[locale];
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const today = new Date();
  const todayIso = toIso(today);
  const minIso = min ?? todayIso;
  const maxIso = max ?? "9999-12-31";
  const start = () => (value ? localDay(value) : startAt ? localDay(startAt) : today);
  const base0 = start();
  const [view, setView] = useState(() => new Date(base0.getFullYear(), base0.getMonth(), 1));
  const [years, setYears] = useState(false);
  const yearList = useRef<HTMLDivElement>(null);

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
  const maxView = localDay(maxIso);
  const canNext = y < maxView.getFullYear() || (y === maxView.getFullYear() && m < maxView.getMonth());
  const yMin = minView.getFullYear();
  const yMax = Math.min(maxView.getFullYear(), today.getFullYear() + 10);

  // 연도 목록을 열면 지금 연도가 가운데 오게
  useEffect(() => {
    if (!years) return;
    yearList.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "center" });
  }, [years]);

  return (
    <div ref={wrap} className="relative w-full min-w-[220px] max-w-[320px]">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => {
          const b = start();
          setView(new Date(b.getFullYear(), b.getMonth(), 1));
          setYears(false);
          setOpen((o) => !o);
        }}
        className={`flex h-11 w-full items-center gap-2 rounded-control border ${white ? "bg-bg" : "bg-surface"} px-3 text-left text-[15px] transition-[border-color,box-shadow] duration-200 ease-lfall disabled:cursor-not-allowed disabled:opacity-45 ${
          open ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"
        }`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none text-dim" aria-hidden>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 11h18" />
        </svg>
        <span className={`tabular min-w-0 flex-1 truncate ${value ? "font-semibold text-ink" : "text-dim"}`}>{value ? label(value, locale) : placeholder ?? t("pick")}</span>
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
              aria-label={t("prevMonth")}
              disabled={!canPrev}
              onClick={() => setView(new Date(y, m - 1, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill disabled:opacity-35"
            >
              ‹
            </button>
            {yearPicker ? (
              <button
                type="button"
                aria-expanded={years}
                onClick={() => setYears((v) => !v)}
                className="tabular flex h-8 flex-1 items-center justify-center gap-1 rounded-control text-[15px] font-extrabold text-ink transition-colors duration-150 ease-lfall hover:bg-surface-2"
              >
                {t("month", { y, m: m + 1, month: MONTHS_EN[m] })}
                <span className={`text-[13px] text-dim transition-transform duration-200 ease-lfall ${years ? "rotate-180" : ""}`}>▾</span>
              </button>
            ) : (
              <span className="tabular flex-1 text-center text-[15px] font-extrabold text-ink">
                {t("month", { y, m: m + 1, month: MONTHS_EN[m] })}
              </span>
            )}
            <button
              type="button"
              aria-label={t("nextMonth")}
              disabled={!canNext}
              onClick={() => setView(new Date(y, m + 1, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill disabled:opacity-35"
            >
              ›
            </button>
          </div>
          {years ? (
            <div ref={yearList} className="grid max-h-[264px] grid-cols-4 gap-1 overflow-y-auto pr-0.5">
              {Array.from({ length: yMax - yMin + 1 }, (_, i) => yMax - i).map((yy) => (
                <button
                  key={yy}
                  type="button"
                  aria-pressed={yy === y}
                  onClick={() => {
                    // 그 해에 고를 수 있는 달로 (최대 날짜를 넘지 않게)
                    const mm = yy === maxView.getFullYear() ? Math.min(m, maxView.getMonth()) : yy === yMin ? Math.max(m, minView.getMonth()) : m;
                    setView(new Date(yy, mm, 1));
                    setYears(false);
                  }}
                  className={`tabular h-9 rounded-control text-[15px] transition-[background-color,color] duration-150 ease-lfall ${
                    yy === y ? "bg-accent-fill font-extrabold text-accent-fill-ink" : "font-medium text-ink hover:bg-surface-2"
                  }`}
                >
                  {yy}
                </button>
              ))}
            </div>
          ) : (
          <>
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
              const out = v < minIso || v > maxIso;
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
          </>
          )}
          <div className="mt-3 flex items-center gap-2 border-t border-hair pt-2.5">
            {!yearPicker && todayIso >= minIso && todayIso <= maxIso && (
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="text-[13px] font-bold text-accent"
              >
                {t("today")}
              </button>
            )}
            {placeholder && value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="ml-auto text-[13px] font-bold text-dim hover:text-danger"
              >
                {t("clear", { label: placeholder })}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
