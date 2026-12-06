"use client";

import { LOCALE_COOKIE } from "@/i18n/config";

/** 영어 약관 → 한국어 원문 (#145). 언어 쿠키가 en 이면 /terms 가 /en/terms 로 되돌아가서, 쿠키를 ko 로 바꾸고 이동해요 */
export function KoreanOriginalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      lang="ko"
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=ko; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      }}
      className="font-bold text-ink underline underline-offset-2"
    >
      {children}
    </a>
  );
}
