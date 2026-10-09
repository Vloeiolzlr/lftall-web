"use client";

import { useEffect } from "react";

// 홈 스크롤 등장 — [data-reveal] 은 통째로, [data-reveal-group] 은 자식들을 0.08초 간격으로
// 아래에서 16px 올라오며 나타나게 합니다. 화면에 들어올 때 한 번만 재생합니다.
// Web Animations API 를 써서 각 요소의 클래스·인라인 스타일(호버 transform 등)을 건드리지 않습니다.
//
// 인트로(IntroSplash)가 재생 중이면 그동안 화면에 들어온 요소는 기다렸다가
// 인트로가 끝날 때("lftall:intro-end" 이벤트) 재생합니다.
// 인트로 없이 들어왔을 때 이미 화면 안에 있는 요소는 애니메이션 없이 바로 보여줍니다(깜빡임 방지).

export const INTRO_END_EVENT = "lftall:intro-end";
const EASE = "cubic-bezier(0.4,0,0.2,1)";

export function ScrollReveal() {
  useEffect(() => {
    const html = document.documentElement;
    let introPlaying = html.getAttribute("data-intro") === "1";
    const queue: Element[] = [];
    const anims = new Map<Element, Animation[]>();

    const play = (el: Element) => anims.get(el)?.forEach((a) => a.play());

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          if (introPlaying) queue.push(e.target);
          else play(e.target);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );

    document.querySelectorAll("[data-reveal], [data-reveal-group]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const inView = r.top < window.innerHeight && r.bottom > 0;
      if (inView && !introPlaying) return; // 이미 보이는 요소는 그대로

      const items = el.hasAttribute("data-reveal-group") ? Array.from(el.children) : [el];
      anims.set(
        el,
        items.map((it, i) => {
          const a = it.animate(
            [
              { opacity: 0, transform: "translateY(16px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 520, delay: i * 80, easing: EASE, fill: "backwards" }
          );
          a.pause();
          return a;
        })
      );
      io.observe(el);
    });

    const onIntroEnd = () => {
      introPlaying = false;
      queue.splice(0).forEach(play);
    };
    window.addEventListener(INTRO_END_EVENT, onIntroEnd);

    return () => {
      io.disconnect();
      window.removeEventListener(INTRO_END_EVENT, onIntroEnd);
      // 페이지를 떠나기 전에 멈춰 둔 애니메이션을 끝내 요소가 숨겨진 채 남지 않게 합니다
      anims.forEach((list) => list.forEach((a) => a.finish()));
    };
  }, []);

  return null;
}
