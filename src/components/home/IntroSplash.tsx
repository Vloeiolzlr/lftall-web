"use client";

import { useTranslations } from "next-intl";
import { CSSProperties, ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { INTRO_END_EVENT } from "./ScrollReveal";
import { INTRO_FLY_EVENT } from "./HeroEntrance";

// 홈 인트로 (Logo Motion 1e)
// 장비가 책상 배치로 등장 → 키보드·모니터가 가운데 마우스로 빨려 들어감 → 마우스가 청록 바로 늘어남
// → LFT · ALL 이 바 뒤에서 양쪽으로 열림 → 로고가 헤더 자리([data-site-logo])로 날아가고 막이 위로 걷힙니다.

const PLAY_MS = 1550;
const FLY_MS = 650;
const EASE = "cubic-bezier(0.4,0,0.2,1)";
const SIZE = 72;

/** 첫 페인트 전에 실행 — html[data-intro="1"] 을 붙여 인트로를 재생합니다.
 *  홈을 새로 불러올 때(주소 입력 · 새로고침 · 외부 링크)마다 재생합니다.
 *  사이트 안에서 링크로 홈에 돌아오면 이 스크립트가 다시 실행되지 않아 재생하지 않습니다.
 *  OS "애니메이션 줄이기"와 상관없이 재생하고, 클릭·키 입력으로 언제든 건너뛸 수 있습니다. */
export const INTRO_SCRIPT = `(function(){try{document.documentElement.setAttribute("data-intro","1");}catch(e){}})();`;

type Phase = "play" | "fly" | "done";

export function IntroSplash() {
  const t = useTranslations("home");
  const [phase, setPhase] = useState<Phase>("play");
  const [fly, setFly] = useState({ x: 0, y: 0, s: 1 });
  const logoRef = useRef<HTMLSpanElement>(null);
  const timers = useRef<number[]>([]);

  const end = useCallback(() => {
    timers.current.forEach(clearTimeout);
    document.documentElement.removeAttribute("data-intro");
    window.dispatchEvent(new Event(INTRO_END_EVENT)); // 스크롤 등장 대기열 재생
    setPhase("done");
  }, []);

  useEffect(() => {
    // 인라인 스크립트가 재생하지 않기로 했으면 아무것도 하지 않습니다
    if (document.documentElement.getAttribute("data-intro") !== "1") {
      setPhase("done");
      return;
    }
    timers.current.push(
      window.setTimeout(() => {
        const from = logoRef.current?.getBoundingClientRect();
        const to = document.querySelector("[data-site-logo]")?.getBoundingClientRect();
        if (from && to) {
          setFly({
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
            s: to.width / from.width,
          });
        }
        setPhase("fly");
        window.dispatchEvent(new Event(INTRO_FLY_EVENT)); // 히어로 등장 시작
        timers.current.push(window.setTimeout(end, FLY_MS));
      }, PLAY_MS)
    );
    window.addEventListener("keydown", end);
    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener("keydown", end);
    };
  }, [end]);

  if (phase === "done") return null;
  const flying = phase === "fly";

  return (
    <div className="intro-splash fixed inset-0 z-[100] cursor-pointer" onClick={end} aria-hidden>
      {/* 막 — 로고가 날아가는 동안 위로 걷힙니다 */}
      <div
        className="absolute inset-0 bg-bg"
        style={{ transform: flying ? "translateY(-100%)" : "none", transition: `transform .6s ${EASE} .08s` }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 60% at 50% 45%, color-mix(in srgb, var(--accent-fill) 20%, transparent), transparent 70%)",
          }}
        />
        <span
          className="absolute bottom-10 left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] text-dim"
          style={{ animation: "lfm-hint 1.5s both" }}
        >
          {/* 휴대폰 · 태블릿(마우스 없음)은 「누르면」 안내 */}
          <span className="[@media(hover:none)]:hidden">{t("skipClick")}</span>
          <span className="hidden [@media(hover:none)]:inline">{t("skipTap")}</span>
        </span>
      </div>

      {/* 로고 — 헤더 로고 자리로 이동 · 축소 */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2"
        style={{
          transform: flying
            ? `translate(calc(-50% + ${fly.x}px), calc(-50% + ${fly.y}px)) scale(${fly.s})`
            : "translate(-50%, -50%)",
          transition: `transform .55s ${EASE}`,
        }}
      >
        {/* 640px 미만은 75% 로 — 장비가 흩어져 들어오는 동안에도 화면 밖으로 나가지 않게. 헤더로 날아갈 때는 줄어든 크기 기준으로 계산됩니다 */}
        <div className="max-sm:scale-75">
          <GearWordmark ref_={logoRef} />
        </div>
      </div>
    </div>
  );
}

const T = `1.5s ${EASE} both`;
const vars = (v: Record<string, string>) => v as CSSProperties;

function Overlay({ children }: { children: ReactNode }) {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
      {children}
    </span>
  );
}

function Word({ text, weight, ls, anim }: { text: string; weight: number; ls: string; anim: string }) {
  return (
    <span className="inline-block overflow-hidden py-[0.06em]">
      <span
        className="inline-block text-ink"
        style={{ fontSize: SIZE, fontWeight: weight, letterSpacing: ls, animation: anim }}
      >
        {text}
      </span>
    </span>
  );
}

const iconProps = { fill: "none", strokeWidth: 1.1, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Keyboard() {
  return (
    <svg viewBox="0 0 30 12" style={{ width: "1.5em", height: "0.6em", stroke: "var(--text)" }} {...iconProps}>
      <rect x="1" y="1" width="28" height="10" rx="2" />
      <path d="M5 4.5h1.5M9 4.5h1.5M13 4.5h1.5M17 4.5h1.5M21 4.5h1.5M24.5 4.5h0.5M9 8h12" />
    </svg>
  );
}

function Monitor() {
  return (
    <svg viewBox="0 0 26 20" style={{ width: "1.3em", height: "1em", stroke: "var(--text)" }} {...iconProps}>
      <rect x="1" y="1" width="24" height="14" rx="2" />
      <path d="M13 15v3M8 19h10" />
    </svg>
  );
}

function GearWordmark({ ref_ }: { ref_: React.RefObject<HTMLSpanElement> }) {
  const gap = Math.round(SIZE * 0.3);
  // --x/--y: 책상 배치 시작점, --fx: 가운데 바 위치 (각 슬롯 기준)
  const gear = (icon: ReactNode, x: string, y: string, fx: string) => (
    <Overlay>
      <span className="inline-flex" style={{ ...vars({ "--x": x, "--y": y, "--fx": fx, "--fy": "0em" }), animation: `lfm-gear-in ${T}` }}>
        {icon}
      </span>
    </Overlay>
  );

  return (
    <span
      ref={ref_}
      role="img"
      aria-label="LFTALL"
      className="inline-flex items-center whitespace-nowrap leading-none"
      style={{ gap }}
    >
      <span className="relative inline-flex items-center" style={{ fontSize: SIZE }}>
        <Word text="LFT" weight={900} ls="-0.045em" anim={`lfm-open-l2 ${T}`} />
        {gear(<Keyboard />, "1.13em", "0.52em", "1.13em")}
      </span>

      <span className="relative inline-flex items-center" style={{ fontSize: SIZE }}>
        <span
          className="flex-none rounded-[2px] bg-accent-fill"
          style={{ width: Math.round(SIZE * 0.06), height: Math.round(SIZE * 0.8), transformOrigin: "center", animation: `lfm-bar-swap ${T}` }}
        />
        {/* 마우스는 사라지지 않고 청록으로 채워지며 가늘고 길게 늘어나 바와 같은 크기가 된 순간 바로 교체됩니다 */}
        <Overlay>
          <span className="inline-flex" style={{ ...vars({ "--x": "0.92em", "--y": "0.5em" }), animation: `lfm-mouse ${T}` }}>
            <svg viewBox="0 0 12 18" style={{ width: "0.42em", height: "0.64em", stroke: "var(--accent-fill)" }} {...iconProps} strokeWidth={1.3}>
              <rect x="1" y="1" width="10" height="16" rx="5" style={{ animation: `lfm-mouse-fill ${T}` }} />
              <path d="M6 1v5" />
            </svg>
          </span>
        </Overlay>
      </span>

      <span className="relative inline-flex items-center" style={{ fontSize: SIZE }}>
        <Word text="ALL" weight={300} ls="-0.02em" anim={`lfm-open-r2 ${T}`} />
        {gear(<Monitor />, "-1.13em", "-0.28em", "-1.13em")}
      </span>
    </span>
  );
}
