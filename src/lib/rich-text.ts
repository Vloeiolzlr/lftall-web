// 글 편집기(Tiptap) 글 도우미 (#111). 서버 lftall-api #136 의 RichText 와 같은 규칙입니다.
// - <p> · <h3> · <ul> · <ol> 로 시작하면 편집기 HTML, 아니면 예전 평문
// - 글자 수 제한은 태그를 뺀 보이는 글자 (문단 · 소제목 · 목록 항목 사이는 줄바꿈 하나)

const HTML_START = /^\s*<(p|h3|ul|ol)[\s>]/i;
const HTML_ANY = /<(p|h3|ul|ol)[\s>]/i;

/** 글자색 — 서버가 허용하는 data-color 값 (순서 = 툴바 순서) */
// 색 값은 globals.css 의 .rich-text [data-color=…] 와 맞춰 주세요
export const RICH_COLORS = [
  { value: "red", label: "빨강", hex: "#ef4444" },
  { value: "orange", label: "주황", hex: "#f97316" },
  { value: "green", label: "초록", hex: "#22c55e" },
  { value: "blue", label: "파랑", hex: "#3b82f6" },
  { value: "purple", label: "보라", hex: "#a855f7" },
] as const;

export type RichColor = (typeof RICH_COLORS)[number]["value"];

/** 편집기 HTML 인지 (아니면 평문) */
export function isRichHtml(v: string | null | undefined): boolean {
  return !!v && HTML_START.test(v);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

function decode(s: string): string {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k in ENTITIES) return ENTITIES[k];
    if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16));
    if (k.startsWith("#")) return String.fromCodePoint(parseInt(k.slice(1), 10));
    return m;
  });
}

function visible(html: string): string {
  return decode(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|h3|li)>/gi, "\n")
      .replace(/<[^>]*>/g, ""),
  )
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** 태그를 뺀 보이는 글 (검색 미리보기 · 목록 요약 · 글자 수). 평문은 그대로 */
export function toPlainText(v: string | null | undefined): string {
  if (!v) return "";
  return HTML_ANY.test(v) ? visible(v) : v.trim();
}

/** 보이는 글자 수 — 서버 제한과 같은 기준 */
export function richLength(v: string | null | undefined): number {
  return toPlainText(v).length;
}

/** 내용이 비었는지 (빈 문단만 있어도 빈 글) */
export function isRichEmpty(v: string | null | undefined): boolean {
  return toPlainText(v).trim().length === 0;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** 편집기에 넣을 HTML — 예전 평문은 줄마다 문단으로 */
export function toEditorHtml(v: string | null | undefined): string {
  if (!v) return "";
  if (isRichHtml(v)) return v;
  return v
    .split(/\r?\n/)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

/** 보여 주기 · 편집기 공통 모양 — 실제 규칙은 globals.css 의 .rich-text */
export const RICH_CLASS = "rich-text";
