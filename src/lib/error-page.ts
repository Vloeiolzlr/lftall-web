"use client";

import { useEffect } from "react";

// 에러 화면(error.tsx · global-error.tsx) 공통 (#ISSUE)
// 1) 검색 봇이 에러 화면을 홈 내용으로 저장하지 않게 <meta name="robots" content="noindex"> 를 붙였다가, 다시 시도로 살아나면 되돌립니다.
// 2) 배포 직후 옛 화면이 가리키던 JS 조각(_next/static/chunks)이 사라져 생긴 에러면 한 번만 새로고침해 새 화면을 받습니다.
const RELOAD_KEY = "lftall-chunk-reload";
const RELOAD_GAP_MS = 30_000;

const isChunkError = (e: Error) =>
  e.name === "ChunkLoadError" || /Loading (CSS )?chunk|dynamically imported module/i.test(e.message);

export function useErrorPage(error: Error) {
  useEffect(() => {
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const created = !meta;
    const before = meta?.content;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    meta.content = "noindex";

    // 30초 안에 또 나면 새로고침하지 않습니다 (계속 도는 것 방지). 저장소를 못 쓰면 그냥 둡니다
    if (isChunkError(error)) {
      try {
        const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
        if (Date.now() - last > RELOAD_GAP_MS) {
          window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {}
    }

    return () => {
      if (created) meta?.remove();
      else if (meta && before !== undefined) meta.content = before;
    };
  }, [error]);
}
