"use client";

import { useLayoutEffect } from "react";
import { INTRO_END_EVENT } from "./ScrollReveal";

// 홈 히어로 등장 — 왼쪽 카피가 왼쪽에서 20px 차례로 밀려 들어오고, 오른쪽 배너는 살짝 늦게 떠오릅니다.
//   [data-hero-in="N"]     N 번째 순서로 등장
//   [data-hero-group="N"]  자식들이 N 번째부터 0.6칸씩 이어서 등장 (게임 칩)
//   [data-hero-banner]     오른쪽 슬라이드 배너
// 인트로가 있으면 막이 걷히기 시작할 때(INTRO_FLY_EVENT) 재생하고, 건너뛰기로 바로 끝나면 그때 재생합니다.
// 인트로 없이 들어오면(사이트 안 이동) 첫 페인트 전에 바로 재생해 깜빡임이 없습니다.

export const INTRO_FLY_EVENT = "lftall:intro-fly";
const EASE = "cubic-bezier(0.4,0,0.2,1)";
const STEP = 70;
const START = 140;

function playHero() {
  const slide = [
    { opacity: 0, transform: "translateX(-20px)" },
    { opacity: 1, transform: "none" },
  ];
  const opts = (i: number): KeyframeAnimationOptions => ({
    duration: 450,
    delay: START + i * STEP,
    easing: EASE,
    fill: "backwards",
  });
  document.querySelectorAll<HTMLElement>("[data-hero-in]").forEach((el) => {
    el.animate(slide, opts(Number(el.dataset.heroIn)));
  });
  document.querySelectorAll<HTMLElement>("[data-hero-group]").forEach((el) => {
    const base = Number(el.dataset.heroGroup);
    Array.from(el.children).forEach((c, i) => c.animate(slide, opts(base + i * 0.6)));
  });
  document.querySelectorAll("[data-hero-banner]").forEach((el) =>
    el.animate(
      [
        { opacity: 0, transform: "translateY(12px) scale(.97)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 650, delay: START + 3 * STEP, easing: EASE, fill: "backwards" }
    )
  );
}

export function HeroEntrance() {
  useLayoutEffect(() => {
    let played = false;
    const play = () => {
      if (played) return;
      played = true;
      playHero();
    };

    if (document.documentElement.getAttribute("data-intro") !== "1") {
      play();
      return;
    }
    window.addEventListener(INTRO_FLY_EVENT, play);
    window.addEventListener(INTRO_END_EVENT, play);
    return () => {
      window.removeEventListener(INTRO_FLY_EVENT, play);
      window.removeEventListener(INTRO_END_EVENT, play);
    };
  }, []);

  return null;
}
