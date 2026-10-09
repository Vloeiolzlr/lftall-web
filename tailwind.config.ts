import type { Config } from "tailwindcss";

// LFALL 디자인 토큰 — 잡코리아 Dembrandt 추출값(구조: bg/surface/border/spacing/radius)을
// 계승하고 accent만 아이스 시안으로 교체한 시스템입니다.
// 실제 값은 src/app/globals.css의 CSS 커스텀 프로퍼티(:root, .dark)에 정의돼 있고,
// 여기서는 그 변수를 Tailwind 유틸리티 클래스(bg-surface, text-dim, border-hair 등)로 연결만 합니다.
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        ink: "var(--text)",
        dim: "var(--text-dim)",
        hair: "var(--border)",
        accent: "var(--accent)",
        "accent-fill": "var(--accent-fill)",
        "accent-fill-ink": "var(--accent-fill-text)",
        "accent-soft": "var(--accent-soft)",
        danger: "var(--danger)",
        "danger-soft": "var(--danger-soft)",
      },
      fontFamily: {
        // layout.tsx 의 next/font/local 이 --font-pretendard 를 채웁니다 (대체 폰트까지 포함)
        sans: ["var(--font-pretendard)", "-apple-system", "Malgun Gothic", "sans-serif"],
        // 전체 Pretendard 통일. font-mono 는 숫자 자리폭(tabular)용 클래스와 함께 쓰세요.
        mono: ["var(--font-pretendard)", "-apple-system", "sans-serif"],
      },
      borderRadius: {
        badge: "6px",
        control: "8px",
        card: "12px",
      },
      spacing: {
        "4.5": "1.125rem",
      },
      boxShadow: {
        card: "0 1px 3px rgba(16,16,16,.08), 0 1px 2px rgba(16,16,16,.06)",
        "card-dark": "0 1px 2px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.35)",
      },
      transitionTimingFunction: {
        lfall: "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
