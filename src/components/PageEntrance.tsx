"use client";

import { useLayoutEffect } from "react";

// 상세·프로필 상단 띠 등장 — 페이지에 들어올 때 한 번, 첫 페인트 전에 시작해 깜빡임이 없습니다.
//   [data-enter="N"]        N 번째 순서로 왼쪽에서 20px 밀려 들어옴
//   [data-enter-pop="N"]    N 번째 순서로 살짝 커지며 나타남 (로고·사진)
//   [data-enter-group="N"]  자식들이 N 번째부터 0.5칸씩 이어서 들어옴 (태그)
//   [data-enter-right="N"]  N 번째 순서로 오른쪽에서 들어옴 (마감 배지·버튼)
//   [data-enter-rise="N"]   N 번째 순서로 아래에서 떠오름 (사이드 카드)
// Web Animations API 라 각 요소의 클래스·인라인 스타일(호버 등)을 건드리지 않습니다.

const EASE = "cubic-bezier(0.4,0,0.2,1)";
const STEP = 70;
const START = 60;

export function PageEntrance({ scope }: { scope?: string }) {
  useLayoutEffect(() => {
    const root: ParentNode = (scope && document.querySelector(scope)) || document;
    const o = (i: number, ms = 450): KeyframeAnimationOptions => ({
      duration: ms,
      delay: START + i * STEP,
      easing: EASE,
      fill: "backwards",
    });
    const n = (el: Element, k: string) => Number(el.getAttribute(k));
    const from = (t: string) => [
      { opacity: 0, transform: t },
      { opacity: 1, transform: "none" },
    ];

    root.querySelectorAll("[data-enter]").forEach((el) => el.animate(from("translateX(-20px)"), o(n(el, "data-enter"))));
    root.querySelectorAll("[data-enter-pop]").forEach((el) => el.animate(from("scale(.85)"), o(n(el, "data-enter-pop"), 500)));
    root.querySelectorAll("[data-enter-group]").forEach((el) => {
      const base = n(el, "data-enter-group");
      Array.from(el.children).forEach((c, i) => c.animate(from("translateX(-20px)"), o(base + i * 0.5)));
    });
    root.querySelectorAll("[data-enter-right]").forEach((el) => el.animate(from("translateX(20px)"), o(n(el, "data-enter-right"))));
    root.querySelectorAll("[data-enter-rise]").forEach((el) => el.animate(from("translateY(16px)"), o(n(el, "data-enter-rise"), 550)));
  }, [scope]);

  return null;
}
