"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { trackView } from "@/lib/visit";

/** 방문자 수 (lftall-api #98) · 방문 흐름 (#173) — 주소가 바뀔 때마다 서버에 "이 화면을 열었다" 를 알립니다.
 *  서버는 IP · 브라우저 정보를 저장하지 않아요. 보내는 규칙은 src/lib/visit.ts */
export function VisitBeacon() {
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    trackView(pathname);
  }, [pathname]);

  return null;
}
