"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { trackLeave, trackView } from "@/lib/visit";

/** 방문자 수 (lftall-api #98) · 방문 흐름 (#173) — 주소가 바뀔 때마다 서버에 "이 화면을 열었다" 를 알립니다.
 *  세션 시간 (#189) — 탭을 숨기거나 닫으면 "떠났다(LEAVE)" 를 한 번 알려요.
 *  서버는 IP · 브라우저 정보를 저장하지 않아요. 보내는 규칙은 src/lib/visit.ts */
export function VisitBeacon() {
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    trackView(pathname);
  }, [pathname]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") trackLeave();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", trackLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", trackLeave);
    };
  }, []);

  return null;
}
