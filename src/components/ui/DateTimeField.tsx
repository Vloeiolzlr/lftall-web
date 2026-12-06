"use client";

import { useTranslations } from "next-intl";
import { DatePicker } from "@/components/ui/DatePicker";

const timeField =
  "tabular h-11 w-[96px] flex-none rounded-control border border-hair px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

/** 날짜(달력) + 시각(HH:mm) — 값은 "YYYY-MM-DDTHH:mm", 비우면 "" */
export function DateTimeField({ value, onChange, placeholder, defaultTime = "09:00", white = false }: { value: string; onChange: (v: string) => void; placeholder: string; defaultTime?: string; white?: boolean }) {
  const t = useTranslations("datePicker");
  const [date, time = ""] = value ? value.split("T") : ["", ""];
  return (
    // 좁아서 달력(최소 220px) 옆에 시각이 안 들어가면 시각은 아래 줄로
    <div className="flex flex-wrap items-start gap-2">
      <div className="min-w-[220px] flex-1">
        <DatePicker value={date} onChange={(d) => onChange(d ? `${d}T${time || defaultTime}` : "")} placeholder={placeholder} white={white} />
      </div>
      <input
        aria-label={t("time")}
        inputMode="numeric"
        disabled={!date}
        value={time}
        placeholder={defaultTime}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d:]/g, "").slice(0, 5);
          onChange(date ? `${date}T${t}` : "");
        }}
        className={`${timeField} ${white ? "bg-bg" : "bg-surface"} disabled:opacity-45`}
      />
    </div>
  );
}

export const timeValid = (v: string) => !v || /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(v);
