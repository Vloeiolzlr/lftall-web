"use client";

import { useEffect, useRef, useState } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

// LFTALL 커스텀 드롭다운 — 네이티브 select 대신 토큰(surface/accent-soft/rounded-control)에 맞춘 리스트박스.
export function Select({
  id,
  label,
  value,
  options,
  onChange,
  dirty = false,
  unsetValue = "all",
  accentWhenDirty = false,
  /** 폼 안에서는 다른 입력칸과 같은 흰 배경, 목록 필터에서는 surface */
  surface = false,
  /** 폼 입력칸(44px)과 높이를 맞출 때 */
  tall = false,
  locked = false,
  invalid = false,
  onLockedClick,
  className = "",
}: {
  id: string;
  label?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  dirty?: boolean;
  /** 이 값이면 "아직 고르지 않음"으로 보고 글자를 흐리게 표시합니다 */
  unsetValue?: string;
  /** 값이 선택되면 글자를 accent 로 — 목록 필터처럼 "적용 중"을 강조할 때만 씁니다 */
  accentWhenDirty?: boolean;
  surface?: boolean;
  tall?: boolean;
  /** 선행 조건이 안 채워져 열 수 없는 상태 (예: 게임 미선택 시 포지션) */
  locked?: boolean;
  /** 경고 표시 — danger 보더 */
  invalid?: boolean;
  onLockedClick?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`relative ${className}`} ref={ref}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold text-ink">
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        onClick={() => {
          if (locked) {
            setOpen(false);
            onLockedClick?.();
            return;
          }
          setOpen((v) => !v);
        }}
        className={`${tall ? "h-11" : "h-10"} flex w-full items-center gap-2 rounded-control border px-3 text-left text-[15px] font-medium transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
          surface ? "bg-surface" : "bg-bg"
        } ${
          invalid
            ? "border-danger"
            : open || (accentWhenDirty && dirty)
              ? "border-accent-fill"
              : "border-hair"
        } ${
          locked || value === unsetValue
            ? "text-dim"
            : accentWhenDirty && dirty
              ? "text-accent"
              : "text-ink"
        }`}
      >
        <span className="flex-1 truncate">{current?.label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`flex-none opacity-60 transition-transform duration-200 ease-lfall ${open ? "rotate-180" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && !locked && (
        <div
          role="listbox"
          className="absolute left-0 top-[calc(100%+6px)] z-30 max-h-[264px] min-w-full overflow-y-auto rounded-card border border-hair bg-bg p-1.5 shadow-[0_12px_28px_rgba(16,16,16,.14)]"
        >
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`flex h-9 w-full items-center gap-2 whitespace-nowrap rounded-control px-2.5 text-left text-[15px] transition-[background-color] hover:bg-surface-2 ${
                  on ? "bg-accent-soft font-semibold text-accent" : "font-medium text-ink"
                }`}
              >
                <span className="flex-1">{o.label}</span>
                <span className={`text-[13px] ${on ? "opacity-100" : "opacity-0"}`}>✓</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
