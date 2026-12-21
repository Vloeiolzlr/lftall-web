"use client";

import { useEffect } from "react";
import { USE_MOCK } from "@/lib/api";
import { visitorId } from "@/lib/visit";

// 에러 화면(error.tsx · global-error.tsx) 공통 (#202)
// 1) 검색 봇이 에러 화면을 홈 내용으로 저장하지 않게 <meta name="robots" content="noindex"> 를 붙였다가, 다시 시도로 살아나면 되돌립니다.
// 2) 배포 직후 옛 화면이 가리키던 JS 조각(_next/static/chunks)이 사라져 생긴 에러면 한 번만 새로고침해 새 화면을 받습니다.
// 3) 그 밖의 에러는 서버에 보고해 관리자 디스코드 #웹-에러 채널로 갑니다 (서버 lftall-api #158, POST /api/client-errors).
//    보내는 것: 화면 종류 · 에러 메시지 · digest(서버에서 난 에러의 Vercel 로그 번호) · 쿼리를 뺀 주소. 실패해도 화면엔 영향 없음
//    + 익명 방문자 ID (#202, 추적 거부면 안 보냄). 서버는 비회원일 때만 섞은 값 앞 4자리를 알림에 붙이고, 회원이면 버리고 닉네임을 붙여요
const RELOAD_KEY = "lftall-chunk-reload";
const RELOAD_GAP_MS = 30_000;

const isChunkError = (e: Error) =>
  e.name === "ChunkLoadError" || /Loading (CSS )?chunk|dynamically imported module/i.test(e.message);

/** 에러 화면 종류 — PAGE = error.tsx (본문만), GLOBAL = global-error.tsx (전체) */
export type ErrorScreen = "PAGE" | "GLOBAL";

function reportError(error: Error & { digest?: string }, kind: ErrorScreen) {
  if (USE_MOCK) return;
  try {
    void fetch("/api/client-errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      keepalive: true,
      body: JSON.stringify({
        kind,
        message: `${error.name}: ${error.message}`.slice(0, 500),
        digest: error.digest ?? null,
        path: window.location.pathname,
        vid: visitorId(),
      }),
    }).catch(() => {});
  } catch {}
}

export function useErrorPage(error: Error & { digest?: string }, kind: ErrorScreen) {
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
          return; // 새로고침하면 보통 풀리니 보고하지 않음
        }
      } catch {}
    }
    reportError(error, kind);

    return () => {
      if (created) meta?.remove();
      else if (meta && before !== undefined) meta.content = before;
    };
  }, [error, kind]);
}
