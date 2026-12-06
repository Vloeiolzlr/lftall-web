"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

export type Shot = { file: File; url: string };

/** 스크린샷 여러 장 — 썸네일 · 빼기 · 추가. 업로드는 보낼 때 uploadFile 로 합니다 */
export function ShotsInput({ value, onChange, max = 5 }: { value: Shot[]; onChange: (v: Shot[]) => void; max?: number }) {
  // 컴포넌트가 사라질 때 미리보기 주소를 정리합니다
  const t = useTranslations("datePicker");
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => () => latest.current.forEach((s) => URL.revokeObjectURL(s.url)), []);

  return (
    <div className="flex flex-wrap gap-2">
      {value.map((s, i) => (
        <div
          key={s.url}
          className="relative h-[72px] w-[72px] overflow-hidden rounded-control border border-hair bg-surface-2 bg-cover bg-center"
          style={{ backgroundImage: `url(${s.url})` }}
        >
          <button
            type="button"
            aria-label={t("removePhoto")}
            onClick={() => {
              URL.revokeObjectURL(s.url);
              onChange(value.filter((_, j) => j !== i));
            }}
            className="absolute right-1 top-1 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[rgba(16,16,16,.7)] text-[13px] text-white"
          >
            ×
          </button>
        </div>
      ))}
      {value.length < max && (
        <label className="relative flex h-[72px] w-[72px] cursor-pointer items-center justify-center rounded-control border border-dashed border-hair bg-bg text-[22px] text-dim transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
          ＋
          <input
            type="file"
            accept="image/*"
            multiple
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/") && f.size <= 10 * 1024 * 1024);
              e.target.value = "";
              onChange([...value, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, max));
            }}
          />
        </label>
      )}
    </div>
  );
}
