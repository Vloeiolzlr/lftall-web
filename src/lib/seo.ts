import type { Metadata } from "next";
import { EN_PUBLIC, localePath, type Locale } from "@/i18n/config";
import { toPlainText } from "./rich-text";
import { SITE_NAME } from "./site";

// 상세 화면 검색 · 공유 미리보기 메타 (8-7 SEO, #54)
// 화면의 metadata 에 openGraph 를 넣으면 루트의 openGraph(대표 공유 이미지 포함)를 통째로 덮어써서,
// 사진이 없을 때 쓸 대표 이미지를 여기서 다시 붙입니다. 연락처(디스코드 · 이메일 · 실명)는 넣지 않아요 (BACKEND.md 4장).

/** src/app/opengraph-image.png 가 나가는 주소 */
const DEFAULT_IMAGE = { url: "/opengraph-image.png", width: 1200, height: 630, alt: SITE_NAME };

/** 편집기 글은 태그를 빼고(#111), 줄바꿈 · 연속 공백을 정리하고 max 글자에서 자릅니다 */
export function snippet(text: string | undefined | null, max = 120): string {
  const t = toPlainText(text).replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** 빈 값은 빼고 " · " 로 잇습니다 */
export function joinDot(...parts: (string | undefined | null | false)[]): string {
  return parts.filter((p): p is string => !!p && p.trim() !== "").join(" · ");
}

/** 설명이 짧으면(빈 칸이 많은 프로필 등) 뒤에 안내 문장을 붙입니다 — 검색 결과 · 네이버 진단의 "설명이 너무 짧음" 대응 (#172) */
export function withTail(desc: string, tail: string, min = 80): string {
  const d = desc.trim();
  if (d.length >= min) return d;
  return d ? `${d} · ${tail}` : tail;
}

/** 같은 화면의 언어별 주소 (hreflang) — 영어 공개(EN_PUBLIC) 뒤에만 넣어요 (L-1, #133).
 *  검색 엔진이 /postings 와 /en/postings 를 "같은 글의 한국어 · 영어판"으로 알게 됩니다. */
export function languageAlternates(path: string): Record<string, string> | undefined {
  if (!EN_PUBLIC) return undefined;
  return { ko: path, en: path === "/" ? "/en" : `/en${path}`, "x-default": path };
}

export function pageMeta(m: {
  /** 브라우저 탭 · 검색 결과 제목 (끝에 "· LFTALL" 까지 넣어서) */
  title: string;
  description: string;
  /** /players/abc 처럼 사이트 안 주소 — canonical · og:url */
  path: string;
  /** 프로필 사진 · 구단 로고 (없으면 대표 이미지) */
  image?: string;
  /** image 가 가로로 긴 그림(모집 글 이미지 등)이면 큰 카드로 */
  imageWide?: boolean;
  /** 검색에서 빼기 (덜 채운 선수 프로필 등) */
  noindex?: boolean;
  /** 화면 언어 (L-2a #135) — path 는 한국어 주소로 넘기면 영어일 때 /en 을 붙여요 */
  locale?: Locale;
}): Metadata {
  const locale = m.locale ?? "ko";
  const url = localePath(m.path, locale);
  return {
    title: m.title,
    description: m.description,
    // RSS 주소도 같이 알려요 — 네이버 등이 새 글을 찾는 곳 (#172)
    alternates: { canonical: url, languages: languageAlternates(m.path), types: { "application/rss+xml": "/rss.xml" } },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: locale === "en" ? "en_US" : "ko_KR",
      url,
      title: m.title,
      description: m.description,
      images: m.image ? [{ url: m.image, alt: m.title }] : [DEFAULT_IMAGE],
    },
    // 사진 · 로고는 정사각형이라 작은 카드, 대표 이미지 · 가로 그림은 큰 카드
    twitter: {
      card: m.image && !m.imageWide ? "summary" : "summary_large_image",
      title: m.title,
      description: m.description,
      images: [m.image ?? DEFAULT_IMAGE.url],
    },
    ...(m.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
