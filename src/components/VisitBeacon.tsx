"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** 방문자 수 (lftall-api #98) — 주소가 바뀔 때마다 서버에 "이 화면을 열었다" 를 알립니다.
 *  서버는 IP · 브라우저 정보를 저장하지 않고 하루 단위 해시로만 세요 (같은 사람은 하루 1명).
 *  목업 모드와 관리자 화면(/admin)은 보내지 않습니다. 실패해도 화면에는 아무 영향 없음 */
const MOCK = !process.env.NEXT_PUBLIC_API_BASE_URL;

export function VisitBeacon() {
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    if (MOCK || pathname === "/admin" || pathname.startsWith("/admin/")) return;
    const body = JSON.stringify({ path: pathname });
    try {
      // sendBeacon: 페이지를 떠나는 중에도 보내지고, 응답을 기다리지 않아요
      if (navigator.sendBeacon?.("/api/visits", new Blob([body], { type: "application/json" }))) return;
    } catch {
      // 아래 fetch 로
    }
    fetch("/api/visits", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }, [pathname]);

  return null;
}
