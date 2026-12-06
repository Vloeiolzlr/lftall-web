"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Banner } from "@/lib/home";
import { BannerLayer } from "./BannerLayer";

const SLIDE_MS = 5000;
const TICK = 100;

// 사진 위 컨트롤 — 테마와 무관하게 어두운 덮개 + 밝은 글자로 고정합니다.
const ctrl =
  "inline-flex h-8 w-8 items-center justify-center rounded-badge border border-transparent text-[17px] text-[#f1f3f5] transition-[border-color] duration-200 ease-lfall hover:border-[rgba(241,243,245,.5)]";

export function HeroCarousel({ slides }: { slides: Banner[] }) {
  const t = useTranslations("home");
  const [idx, setIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing || slides.length < 2) return;
    const t = setInterval(() => {
      setElapsed((e) => {
        if (e + TICK < SLIDE_MS) return e + TICK;
        setIdx((i) => (i + 1) % slides.length);
        return 0;
      });
    }, TICK);
    return () => clearInterval(t);
  }, [playing, slides.length]);

  const go = (d: number) => {
    setIdx((i) => (i + d + slides.length) % slides.length);
    setElapsed(0);
  };

  return (
    <div
      data-hero-banner
      className="group relative aspect-[4/3] overflow-hidden rounded-card border border-hair bg-surface"
      style={{
        boxShadow:
          "0 0 0 1px color-mix(in srgb, var(--accent-fill) 18%, transparent), 0 24px 60px color-mix(in srgb, var(--accent-fill) 18%, transparent)",
      }}
    >
      {slides.map((b, i) => (
        <BannerLayer key={i} banner={b} active={i === idx} />
      ))}

      {/* 컨트롤은 마우스를 올리거나 키보드로 들어왔을 때만 — 배너 문구를 가리지 않게 */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[5] flex h-12 translate-y-1.5 items-center gap-3.5 rounded-control opacity-0 transition-[opacity,transform] duration-[250ms] ease-lfall group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 bg-[rgba(10,12,15,.62)] pl-[18px] pr-2.5 backdrop-blur-md">
        <div className="h-[3px] flex-1 overflow-hidden rounded-sm bg-[rgba(241,243,245,.25)]">
          <div className="h-full bg-accent-fill" style={{ width: `${(elapsed / SLIDE_MS) * 100}%` }} />
        </div>
        <span className="tabular flex-none text-[13px] font-semibold text-[#f1f3f5]">
          {idx + 1} / {slides.length}
        </span>
        <div className="flex flex-none gap-0.5">
          <button type="button" aria-label={t("prev")} onClick={() => go(-1)} className={ctrl}>
            ‹
          </button>
          <button
            type="button"
            aria-label={playing ? t("pause") : t("play")}
            onClick={() => setPlaying((p) => !p)}
            className={`${ctrl} !text-[12px]`}
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <button type="button" aria-label={t("next")} onClick={() => go(1)} className={ctrl}>
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
