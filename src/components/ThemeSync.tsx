"use client";

import { useLayoutEffect } from "react";

/** 저장된 테마(없으면 시스템 설정)를 <html> 에 다시 적용합니다 — ThemeScript 와 같은 규칙.
 *  서버 화면에서 notFound() 가 나면 Next 가 <html> 을 서버 값(className = 폰트만)으로 다시 그려
 *  ThemeScript 가 붙인 .dark 가 빠집니다. 그런 화면(not-found.tsx)에 이걸 둬서 되살립니다. */
export function ThemeSync() {
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem("lfall-theme");
      const dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      const root = document.documentElement;
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    } catch {
      // 저장소를 못 읽으면 지금 테마 그대로
    }
  }, []);
  return null;
}
