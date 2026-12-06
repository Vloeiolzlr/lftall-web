"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";

const chip = (on: boolean) =>
  `tabular inline-flex h-9 items-center justify-center rounded-control border text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
  }`;
const pad = (n: number) => String(n).padStart(2, "0");
export const timeLabel = (v: string, locale: Locale = "ko") => {
  const [h, m] = v.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (locale === "en") return `${h12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
  return `${h < 12 ? "오전" : "오후"} ${h12}:${pad(m)}`;
};

/** 시간 고르기 — 저녁 빠른 선택 + "다른 시간"(오전 · 오후 · 시 · 분). 값은 24시간 "HH:mm" */
export function TimePicker({
  value,
  onChange,
  quick = ["19:00", "20:00", "21:00", "22:00"],
  minutes = [0, 15, 30, 45],
}: {
  value: string;
  onChange: (v: string) => void;
  quick?: string[];
  minutes?: number[];
}) {
  const t = useTranslations("datePicker");
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const [hh, mm] = value.split(":").map(Number);
  const pm = hh >= 12;
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const isQuick = quick.includes(value);
  const set = (h: number, m: number) => onChange(`${pad(h)}:${pad(m)}`);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {quick.map((q) => (
          <button
            key={q}
            type="button"
            aria-pressed={value === q}
            onClick={() => {
              onChange(q);
              setOpen(false);
            }}
            className={`${chip(value === q)} px-3`}
          >
            {q}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-control border px-3 text-[15px] font-bold transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
            open || !isQuick ? "border-accent-fill" : "border-hair"
          } ${!isQuick ? "bg-accent-soft text-accent" : "bg-bg text-ink"}`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none opacity-70" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          <span className="tabular">{isQuick ? t("otherTime") : timeLabel(value, locale)}</span>
        </button>
      </div>

      {open && (
        <div
          className="mt-2 grid w-full max-w-[312px] gap-3 rounded-card border border-hair bg-bg p-3.5 shadow-[0_12px_28px_rgba(16,16,16,.12)]"
          style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}
        >
          <div className="grid grid-cols-2 gap-1 rounded-control bg-surface-2 p-1">
            {([[t("am"), false], [t("pm"), true]] as const).map(([l, p]) => {
              const on = pm === p;
              return (
                <button
                  key={l}
                  type="button"
                  aria-pressed={on}
                  onClick={() => !on && set(p ? (hh % 12) + 12 : hh % 12, mm)}
                  className={`h-8 rounded-control text-[15px] font-bold transition-[background-color,color] duration-200 ease-lfall ${
                    on ? "bg-bg text-ink shadow-card dark:shadow-card-dark" : "text-dim"
                  }`}
                >
                  {l}
                </button>
              );
            })}
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">{t("hour")}</span>
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                <button key={h} type="button" aria-pressed={h12 === h} onClick={() => set((h % 12) + (pm ? 12 : 0), mm)} className={chip(h12 === h)}>
                  {h}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">{t("minute")}</span>
            <div className="grid grid-cols-4 gap-1">
              {minutes.map((m) => (
                <button key={m} type="button" aria-pressed={mm === m} onClick={() => set(hh, m)} className={chip(mm === m)}>
                  {pad(m)}
                </button>
              ))}
            </div>
          </div>
          <div className="tabular flex items-center gap-2 border-t border-hair pt-2.5 text-[13px] text-dim">
            {t("picked")}
            <strong className="ml-auto text-[15px] font-extrabold text-ink">{timeLabel(value, locale)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
