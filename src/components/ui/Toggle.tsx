"use client";

// LFTALL 토글 — 네이티브 체크박스 대신 쓰는 스위치입니다.
export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex min-h-11 items-center gap-2.5 rounded-control border py-2 pl-3 pr-3.5 text-left transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
        checked ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg"
      }`}
    >
      <span
        className={`relative block h-5 w-9 flex-none rounded-full transition-colors duration-200 ease-lfall ${
          checked ? "bg-accent-fill" : "bg-surface-2"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-bg shadow-card transition-[left] duration-200 ease-lfall ${
            checked ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
      {/* 좁으면 설명이 이름 아래 줄로 내려갑니다 */}
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
        <span className={`whitespace-nowrap text-[15px] font-semibold ${checked ? "text-accent" : "text-ink"}`}>{label}</span>
        {hint && <span className="text-sm text-dim">{hint}</span>}
      </span>
    </button>
  );
}
