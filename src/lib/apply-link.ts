import { localePath, type Locale } from "@/i18n/config";
import { SITE_URL } from "./site";

/** 공고 지원 링크 (#231) — 구단이 커뮤니티 · 디스코드에 붙여 홍보하는 주소. 열면 지원 창이 바로 떠요 */
export function applyLink(postingId: string, locale: Locale = "ko"): string {
  return SITE_URL + localePath(`/postings/${postingId}/apply`, locale);
}

/** 지원 링크를 클립보드에 복사 — 됐으면 true (http 개발 화면 등 클립보드를 못 쓰면 false) */
export async function copyApplyLink(postingId: string, locale: Locale = "ko"): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(applyLink(postingId, locale));
    return true;
  } catch {
    return false;
  }
}
