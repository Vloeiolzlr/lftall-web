"use client";

import { useLayoutEffect } from "react";

const KEY = "lfall-theme";

/** 저장된 테마(없으면 시스템 설정)에 맞는 다크 여부 — ThemeScript 와 같은 규칙. */
function wantDark(): boolean {
  const saved = localStorage.getItem(KEY);
  return saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

function apply(root: HTMLElement, dark: boolean) {
  if (root.classList.contains("dark") !== dark) root.classList.toggle("dark", dark);
  const scheme = dark ? "dark" : "light";
  if (root.style.colorScheme !== scheme) root.style.colorScheme = scheme;
}

/** <html> 의 .dark 를 지켜 줍니다 (루트 레이아웃에 한 번).
 *  ThemeScript 가 첫 페인트 전에 .dark 를 붙여도, React 가 <html> 을 다시 그리면
 *  (화면 값 불일치로 다시 그릴 때 · notFound() · 에러 화면) className 이 서버 값(폰트만)으로
 *  돌아가 .dark 가 빠집니다. 그래서 class · style 이 바뀔 때마다 저장된 값으로 되돌립니다. */
export function ThemeSync() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      try {
        apply(root, wantDark());
      } catch {
        // 저장소를 못 읽으면 지금 테마 그대로
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class", "style"] });
    // 다른 탭에서 테마를 바꾸면 이 탭도 따라갑니다
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) sync();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}
