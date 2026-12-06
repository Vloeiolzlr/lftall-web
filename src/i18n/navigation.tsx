"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { ComponentProps, forwardRef, useMemo } from "react";
import { localePath, splitLocale, type Locale } from "./config";

// 지금 언어를 유지하는 이동 도구 (L-1, #133)
// /en 화면에서는 "/postings" 로 걸어도 "/en/postings" 로 가요. 한국어 화면은 지금과 똑같아요.
// 쓰는 법: import Link from "next/link" → import { Link } from "@/i18n/navigation"

type LinkProps = ComponentProps<typeof NextLink>;

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ href, ...rest }, ref) {
  const locale = useLocale() as Locale;
  const to =
    typeof href === "string"
      ? localePath(href, locale)
      : { ...href, pathname: href.pathname ? localePath(href.pathname, locale) : href.pathname };
  return <NextLink ref={ref} href={to} {...rest} />;
});

/** 언어 앞머리(/en)를 뗀 주소 — 메뉴 "지금 여기" 표시처럼 주소를 비교할 때 씁니다 */
export function usePlainPathname(): string {
  return splitLocale(usePathname() ?? "/").path;
}

/** router.push · replace 도 지금 언어를 유지해요 */
export function useLocaleRouter() {
  const router = useRouter();
  const locale = useLocale() as Locale;
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(localePath(href, locale), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(localePath(href, locale), options),
    }),
    [router, locale],
  );
}
