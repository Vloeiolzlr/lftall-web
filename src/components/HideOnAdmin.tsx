"use client";

import { usePathname } from "next/navigation";
import { ReactNode } from "react";

/** 관리자(/admin)는 자체 사이드바 셸을 쓰므로 사이트 푸터를 숨깁니다 */
export function HideOnAdmin({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  return pathname.startsWith("/admin") ? null : <>{children}</>;
}
