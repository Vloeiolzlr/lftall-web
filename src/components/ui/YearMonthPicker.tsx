"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Select } from "@/components/ui/Select";
import {
  MONTHS,
  YearMonth,
  formatPeriod,
  parsePeriod,
  periodReversed,
  thisYear,
  yearList,
} from "@/lib/date-pick";

// 연도 드롭다운 (lftall-web #177) — 출생 · 주요 성적 · 창단 연도. 값은 "2025" 글자, 안 고르면 ""
export function YearSelect({
  id,
  value,
  onChange,
  from,
  to = thisYear(),
  placeholder,
  surface = false,
  tall = false,
  invalid = false,
  className = "",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  from: number;
  to?: number;
  placeholder?: string;
  surface?: boolean;
  tall?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  const t = useTranslations("datePick");
  const years = yearList(from, to);
  // 예전에 범위 밖 연도를 적어 둔 경우에도 지워지지 않게 목록 맨 위에 붙여 둡니다
  const extra = value && !years.includes(value) ? [value] : [];
  return (
    <Select
      id={id}
      value={value}
      unsetValue=""
      surface={surface}
      tall={tall}
      invalid={invalid}
      className={className}
      onChange={onChange}
      options={[
        { value: "", label: placeholder ?? t("year") },
        ...[...extra, ...years].map((y) => ({ value: y, label: t("yearLabel", { y }) })),
      ]}
    />
  );
}

function MonthSelect({
  id,
  value,
  onChange,
  locked = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  locked?: boolean;
}) {
  const t = useTranslations("datePick");
  return (
    <Select
      id={id}
      value={value}
      unsetValue=""
      surface
      locked={locked}
      onChange={onChange}
      options={[
        { value: "", label: t("month") },
        ...MONTHS.map((m) => ({ value: m, label: t("monthLabel", { m: Number(m) }) })),
      ]}
    />
  );
}

const EMPTY: YearMonth = { y: "", m: "" };

// 소속 기간 고르기 — 시작 연 · 월 ~ 끝 연 · 월. current 가 켜지면 끝은 "현재" 로 잠깁니다.
// 시작 연도와 끝(또는 현재)이 다 골라져야 "2025.03 – 현재" 같은 글자를 올려 보내고, 덜 골랐으면 "" 를 보냅니다.
// 예전에 손으로 쓴 글자는 읽을 수 있으면 드롭다운에 채우고, 못 읽으면 건드리기 전까지 그대로 둡니다.
export function PeriodPicker({
  id,
  value,
  current,
  onChange,
  from = 2000,
  invalid = false,
}: {
  id: string;
  value: string;
  current: boolean;
  onChange: (value: string) => void;
  from?: number;
  invalid?: boolean;
}) {
  const t = useTranslations("datePick");
  const [init] = useState(() => parsePeriod(value));
  const [start, setStart] = useState<YearMonth>(init.start ?? EMPTY);
  const [end, setEnd] = useState<YearMonth>(init.end && init.end !== "now" ? init.end : EMPTY);
  // 못 읽은 예전 글자 — 한 번이라도 고르면 사라집니다
  const [legacy, setLegacy] = useState(init.ok ? "" : value.trim());

  const endValue = current ? "now" : end;
  const reversed = periodReversed(start, endValue);

  function emit(s: YearMonth, e: YearMonth, cur: boolean) {
    setLegacy("");
    onChange(formatPeriod(s.y ? s : null, cur ? "now" : e.y ? e : null));
  }

  // 「현 소속」 을 켜고 끌 때 — 처음 그릴 때와 못 읽은 예전 글자는 건드리지 않습니다
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (legacy) return;
    onChange(formatPeriod(start.y ? start : null, current ? "now" : end.y ? end : null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid grid-cols-[96px_80px] gap-1.5">
          <YearSelect
            id={`${id}-sy`}
            value={start.y}
            from={from}
            surface
            invalid={invalid && !start.y}
            onChange={(y) => {
              const s = { ...start, y };
              setStart(s);
              emit(s, end, current);
            }}
          />
          <MonthSelect
            id={`${id}-sm`}
            value={start.m}
            onChange={(m) => {
              const s = { ...start, m };
              setStart(s);
              emit(s, end, current);
            }}
          />
        </div>
        <span className="text-[15px] text-dim">~</span>
        {current ? (
          <div className="flex h-10 w-[182px] items-center rounded-control border border-hair bg-surface-2 px-3 text-[15px] font-semibold text-accent">
            {t("now")}
          </div>
        ) : (
          <div className="grid grid-cols-[96px_80px] gap-1.5">
            <YearSelect
              id={`${id}-ey`}
              value={end.y}
              from={from}
              surface
              invalid={(invalid && !end.y) || reversed}
              onChange={(y) => {
                const e = { ...end, y };
                setEnd(e);
                emit(start, e, current);
              }}
            />
            <MonthSelect
              id={`${id}-em`}
              value={end.m}
              onChange={(m) => {
                const e = { ...end, m };
                setEnd(e);
                emit(start, e, current);
              }}
            />
          </div>
        )}
      </div>
      {legacy && <p className="mt-1.5 text-[13px] text-dim">{t("legacy", { text: legacy })}</p>}
      {reversed && <p className="mt-1.5 text-[13px] text-danger">{t("reversed")}</p>}
    </div>
  );
}
