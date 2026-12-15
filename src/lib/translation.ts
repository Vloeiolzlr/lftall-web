// AI 영어 번역 (#194, lftall-api #199)
// /en 화면에서 API 에 ?lang=en 을 붙이면, 번역이 있는 글은 응답에 translation 이 같이 와요.
// fields 의 키는 응답 안 글자의 자리 (예: "title", "sections.0.body", "sections.1.items.2").
// 화면은 overlay() 로 그 자리 글자만 영어로 바꿔서 그대로 그립니다. 번역이 없으면 한국어 원문 + "Korean only".

import { LOCALE_HEADER } from "@/i18n/config";
import { isEnglishPage } from "@/i18n/api-errors";

export interface Translation {
  lang: "en";
  /** 사람이 아니라 AI 가 번역했어요 (지금은 늘 true) */
  machine: boolean;
  /** 자리 → 번역문. 없는 자리는 원문 그대로 */
  fields: Record<string, string>;
}

/** 지금 화면이 영어인지 — 서버 화면은 middleware 헤더, 브라우저는 <html lang> */
export async function wantsEnglish(): Promise<boolean> {
  if (typeof window !== "undefined") return isEnglishPage();
  try {
    const { headers } = await import("next/headers");
    return headers().get(LOCALE_HEADER) === "en";
  } catch {
    return false;
  }
}

/** 영어 화면이면 주소에 lang=en 을 붙여요 ("/api/postings?page=0" → "...&lang=en") */
export async function withLang(path: string): Promise<string> {
  if (!(await wantsEnglish())) return path;
  return path + (path.includes("?") ? "&" : "?") + "lang=en";
}

/** translation.fields 의 자리 글자를 영어로 바꾼 사본. 원래 글자가 있던 자리만 바꾸고, translation 은 라벨용으로 남겨요 */
export function overlay<T extends { translation?: Translation }>(v: T): T {
  const fields = v.translation?.fields;
  if (!fields || Object.keys(fields).length === 0) return v;
  const out = structuredClone(v);
  for (const [key, text] of Object.entries(fields)) setAt(out, key.split("."), text);
  return out;
}

function setAt(target: unknown, path: string[], text: string): void {
  let cur: unknown = target;
  for (let i = 0; i < path.length - 1; i++) {
    if (cur === null || typeof cur !== "object") return;
    cur = (cur as Record<string, unknown>)[path[i]];
  }
  const last = path[path.length - 1];
  if (cur !== null && typeof cur === "object" && typeof (cur as Record<string, unknown>)[last] === "string") {
    (cur as Record<string, unknown>)[last] = text;
  }
}

/** 화면 라벨 종류 — 영어 화면에서만: 번역됨 / 한국어만 / (한국어 화면이면) 없음 */
export type TranslationBadge = "AI" | "KO_ONLY" | null;

export function badgeOf(v: { translation?: Translation }, english: boolean): TranslationBadge {
  if (!english) return null;
  return v.translation && Object.keys(v.translation.fields).length > 0 ? "AI" : "KO_ONLY";
}
