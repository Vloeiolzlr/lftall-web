"use client";

import { useEffect, useState } from "react";

// <html> 에 .dark 를 토글하고 localStorage 에 저장합니다.
// 전환 순간에는 .theme-switching 을 잠깐 붙여 모든 트랜지션을 끕니다 —
// 컴포넌트마다 transition 이 걸려 있으면 색이 계단식으로 바뀌어 보이기 때문입니다.
// 아이콘은 지금 상태의 반대(누르면 바뀔 모드)를 보여줍니다: 라이트 → 달, 다크 → 해.
export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    setReady(true);
  }, []);

  function toggle() {
    const next = !isDark;
    const root = document.documentElement;

    root.classList.add("theme-switching");
    root.classList.toggle("dark", next);
    root.style.colorScheme = next ? "dark" : "light";
    setIsDark(next);
    window.localStorage.setItem("lfall-theme", next ? "dark" : "light");

    // 다음 프레임에 해제 — 전환은 한 프레임에 동시에 끝납니다.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => root.classList.remove("theme-switching"));
    });
  }

  const label = isDark ? "라이트 모드로 전환" : "다크 모드로 전환";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-control border border-hair bg-surface text-dim transition-[border-color,color] duration-200 ease-lfall hover:border-accent-fill hover:text-ink"
    >
      {/* 첫 렌더(서버)는 테마를 모르므로 자리만 잡아 깜빡임을 막습니다 */}
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className={`transition-opacity duration-150 ${ready ? "opacity-100" : "opacity-0"}`}
      >
        {isDark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </>
        ) : (
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        )}
      </svg>
    </button>
  );
}
