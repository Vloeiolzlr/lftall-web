"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Banner } from "@/lib/home";
import { BannerLayer } from "./BannerLayer";

const BAND_MS = 6000;

const arrow =
  "pointer-events-none absolute top-1/2 z-[5] inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[rgba(10,12,15,.55)] text-[17px] text-[#f1f3f5] opacity-0 transition-[background-color,opacity] duration-200 ease-lfall hover:bg-[rgba(10,12,15,.8)] group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100";

export function BandCarousel({ banners }: { banners: Banner[] }) {
  const t = useTranslations("home");
  const [idx, setIdx] = useState(0);

  // 수동으로 넘기면 idx 가 바뀌어 타이머가 처음부터 다시 셉니다.
  useEffect(() => {
    if (banners.length < 2) return;
    const t = setTimeout(() => setIdx((i) => (i + 1) % banners.length), BAND_MS);
    return () => clearTimeout(t);
  }, [idx, banners.length]);

  const go = (d: number) => setIdx((i) => (i + d + banners.length) % banners.length);

  return (
    <div className="group relative aspect-[3/1] w-full overflow-hidden rounded-card border border-hair bg-surface sm:aspect-[20/3] sm:min-h-[120px]">
      {/* 640px 미만은 모바일 이미지 비율 3:1 (7-15-6) */}
      {banners.map((b, i) => (
        <BannerLayer key={i} banner={b} active={i === idx} mobile />
      ))}
      <button type="button" aria-label={t("prevBanner")} onClick={() => go(-1)} className={`${arrow} left-3.5`}>
        ‹
      </button>
      <button type="button" aria-label={t("nextBanner")} onClick={() => go(1)} className={`${arrow} right-3.5`}>
        ›
      </button>
      <span className="tabular absolute bottom-3 right-[60px] z-[5] opacity-0 transition-opacity duration-200 ease-lfall group-hover:opacity-100 group-focus-within:opacity-100 rounded-badge bg-[rgba(10,12,15,.55)] px-2 py-0.5 text-[13px] font-semibold text-[#f1f3f5]">
        {idx + 1} / {banners.length}
      </span>
    </div>
  );
}
