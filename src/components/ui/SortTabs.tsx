"use client";

import { useTranslations } from "next-intl";
import { useLabel } from "@/i18n/labels";
import { SortKey } from "@/lib/list-sort";

/** 목록 정렬 버튼 (클랜 목록 정렬 버튼과 같은 모양) — 선수 · 구단 공고 · 클랜 모집 · 대회 */
export function SortTabs({
  options,
  value,
  onChange,
  className = "",
}: {
  options: [SortKey, string][];
  value: SortKey;
  onChange: (v: SortKey) => void;
  className?: string;
}) {
  const t = useTranslations("common");
  const L = useLabel();
  return (
    <span role="group" aria-label={t("sort")} className={`flex flex-wrap items-center gap-1 ${className}`}>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => value !== v && onChange(v)}
          className={`inline-flex h-8 items-center rounded-control px-2.5 text-[13px] font-bold transition-colors duration-200 ease-lfall hover:text-ink ${
            value === v ? "bg-surface-2 text-ink" : "text-dim"
          }`}
        >
          {L(label)}
        </button>
      ))}
    </span>
  );
}
