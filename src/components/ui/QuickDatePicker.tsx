"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import { DOW_BY, MONTHS_EN } from "@/components/ui/DatePicker";

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const startOfToday = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};
const addDays = (n: number) => {
  const t = startOfToday();
  t.setDate(t.getDate() + n);
  return isoOf(t);
};
export const shortDateLabel = (v: string, locale: Locale = "ko") => {
  const d = fromIso(v);
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}(${DOW_BY[locale][d.getDay()]})`;
};

/** 날짜 고르기 — 빠른 선택(오늘·내일·이번 토요일) + 달력. 값은 "YYYY-MM-DD". minDays · maxDays 는 오늘 기준 며칠 뒤
 *  클랜대전 일정 바꾸기에서 씁니다 (폼 입력칸 모양은 DatePicker) */
export function QuickDatePicker({ value, onChange, minDays = 0, maxDays = 14 }: { value: string; onChange: (v: string) => void; minDays?: number; maxDays?: number }) {
  const t = useTranslations("datePicker");
  const locale = useLocale() as Locale;
  const DOW = DOW_BY[locale];
  const today = startOfToday();
  const todayIso = isoOf(today);
  const minIso = addDays(minDays);
  const maxIso = addDays(maxDays);
  const sat = (6 - today.getDay() + 7) % 7 || 7;
  const quick: [string, string][] = (
    minDays === 0
      ? [[t("today"), addDays(0)], [t("tomorrow"), addDays(1)], [t("thisSat"), addDays(sat)]]
      : [[t("tomorrow"), addDays(1)], [t("dayAfter"), addDays(2)], [t("thisSat"), addDays(sat)]]
  ).filter(([, v]) => v >= minIso && v <= maxIso) as [string, string][];
  const isQuick = quick.some(([, v]) => v === value);
  const cur = fromIso(value);
  const [open, setOpen] = useState(false);
  const [off, setOff] = useState(0);
  const lastOff = (fromIso(maxIso).getFullYear() - today.getFullYear()) * 12 + fromIso(maxIso).getMonth() - today.getMonth();
  const base = new Date(today.getFullYear(), today.getMonth() + off, 1);
  const y = base.getFullYear();
  const m = base.getMonth();
  const lead = base.getDay();
  const last = new Date(y, m + 1, 0).getDate();
  const diff = Math.round((+cur - +today) / 86400000);
  const rel = t("rel", { d: String(diff) });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {quick.map(([label, v]) => (
          <button
            key={label}
            type="button"
            aria-pressed={value === v}
            onClick={() => {
              onChange(v);
              setOpen(false);
            }}
            className={`tabular inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
              value === v ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            setOff((cur.getFullYear() - today.getFullYear()) * 12 + cur.getMonth() - today.getMonth());
            setOpen((o) => !o);
          }}
          className={`inline-flex h-9 items-center gap-1.5 rounded-control border px-3 text-[15px] font-bold transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
            open || !isQuick ? "border-accent-fill" : "border-hair"
          } ${!isQuick ? "bg-accent-soft text-accent" : "bg-bg text-ink"}`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none opacity-70" aria-hidden>
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M8 3v4M16 3v4M3 11h18" />
          </svg>
          <span className="tabular">{isQuick ? t("otherDate") : shortDateLabel(value, locale)}</span>
          {!isQuick && <span className="tabular ml-0.5 text-[13px] font-semibold text-dim">{rel}</span>}
        </button>
      </div>

      {open && (
        <div className="mt-2 w-full max-w-[312px] rounded-card border border-hair bg-bg p-3.5 shadow-[0_12px_28px_rgba(16,16,16,.12)]" style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}>
          <div className="mb-2.5 flex items-center gap-2">
            <button
              type="button"
              aria-label={t("prevMonth")}
              disabled={off <= 0}
              onClick={() => setOff((o) => o - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill disabled:opacity-35"
            >
              ‹
            </button>
            <span className="tabular flex-1 text-center text-[15px] font-extrabold text-ink">
              {t("month", { y, m: m + 1, month: MONTHS_EN[m] })}
            </span>
            <button
              type="button"
              aria-label={t("nextMonth")}
              disabled={off >= lastOff}
              onClick={() => setOff((o) => o + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill disabled:opacity-35"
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
              const v = isoOf(new Date(y, m, n));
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
          <div className="tabular mt-3 flex items-center gap-2 border-t border-hair pt-2.5 text-[13px] text-dim">
            <span className="block h-2 w-2 flex-none rounded-full shadow-[inset_0_0_0_1.5px_var(--accent-fill)]" />
            {t("today")}
            <span className="ml-auto">
              {t("range", { from: String(minDays), to: String(maxDays) })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
