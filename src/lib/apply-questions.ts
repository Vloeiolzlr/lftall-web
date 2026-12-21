import { ApplyQuestion, ApplyQuestionType } from "./types";

/** 지원서 질문 — 구글 폼 대신 구단이 공고마다 만들어요 (lftall-api #102)
 *  서버 규칙과 같게: 최대 30개, 제목 100자 · 설명 300자 · 선택지 20개(각 100자) · 파일 1~5개, 휴대폰 번호는 못 물어요 */

export const MAX_QUESTIONS = 30;
export const MAX_OPTIONS = 20;
export const MAX_FILES = 5;

/** 질문 종류 — 화면 이름은 messages questionsEditor.types.{value} (L-3b, #141). 여기 label 은 관리자 화면 등 한국어용 */
export const QUESTION_TYPES: { value: ApplyQuestionType; label: string; hint: string }[] = [
  { value: "SHORT", label: "짧은 답", hint: "한 줄 (300자)" },
  { value: "LONG", label: "긴 글", hint: "여러 줄 (3000자)" },
  { value: "CHOICE", label: "하나 고르기", hint: "선택지 중 하나" },
  { value: "MULTI", label: "여러 개 고르기", hint: "선택지 여러 개" },
  { value: "DATE", label: "날짜", hint: "예: 생년월일" },
  { value: "FILE", label: "이미지 파일", hint: "예: 티어 캡처 (1~5장)" },
];

export const questionTypeLabel = (t: ApplyQuestionType) => QUESTION_TYPES.find((q) => q.value === t)?.label ?? t;

/** 편집 중인 질문 — key 는 화면용 (저장할 때 뺌) */
export type QuestionDraft = ApplyQuestion & { key: number };

let qid = 0;

export function newQuestion(type: ApplyQuestionType = "SHORT"): QuestionDraft {
  return {
    key: ++qid,
    // id 는 화면에서 만들어 둬요 — 저장할 때마다 바뀌면 지원서를 쓰던 선수가 "질문이 바뀌었어요"를 봐요
    id: "q" + Math.random().toString(36).slice(2, 10),
    type,
    title: "",
    help: "",
    required: false,
    options: type === "CHOICE" || type === "MULTI" ? ["", ""] : undefined,
    allowOther: false,
    maxFiles: type === "FILE" ? 1 : undefined,
  };
}

/** 서버 질문 → 편집용 */
export function toDrafts(questions: ApplyQuestion[] | undefined): QuestionDraft[] {
  return (questions ?? []).map((q) => ({ ...q, help: q.help ?? "", options: q.options ? [...q.options] : undefined, key: ++qid }));
}

/** 기본 템플릿 — 프로팀 구글 폼 3곳에서 공통으로 묻던 것 (휴대폰 빼고). 구단이 고쳐 써요.
 *  영어 화면은 영어 질문으로 넣어요 (글 내용이라 넣은 뒤엔 구단이 쓴 그대로) */
export function templateQuestions(locale: "ko" | "en" = "ko"): QuestionDraft[] {
  const q = (p: Partial<ApplyQuestion> & Pick<ApplyQuestion, "type" | "title">): QuestionDraft => ({ ...newQuestion(p.type), ...p });
  if (locale === "en")
    return [
      q({ type: "SHORT", title: "Full name", required: true }),
      q({ type: "SHORT", title: "Discord ID", help: "The team will contact you here", required: true }),
      q({ type: "DATE", title: "Date of birth", required: true }),
      q({ type: "SHORT", title: "BattleTag · in-game ID", help: "e.g. Sora#31245", required: true }),
      q({ type: "FILE", title: "Rank screenshots", help: "Current · season high · all-time high", maxFiles: 3, required: true }),
      q({ type: "LONG", title: "Replay codes · gameplay videos", help: "Paste replay codes or YouTube links" }),
      q({ type: "SHORT", title: "Weekday practice availability", help: "e.g. weekdays 7 PM – midnight (KST)", required: true }),
    ];
  return [
    q({ type: "SHORT", title: "본명", required: true }),
    // 비회원 지원(#231)은 프로필이 없어서 연락처를 질문으로 받아요
    q({ type: "SHORT", title: "디스코드 아이디", help: "구단이 이걸로 연락해요", required: true }),
    q({ type: "DATE", title: "생년월일", required: true }),
    q({ type: "SHORT", title: "배틀태그 · 게임 아이디", help: "예: Sora#31245", required: true }),
    q({ type: "FILE", title: "티어 캡처", help: "현재 · 시즌 최고 · 역대 최고", maxFiles: 3, required: true }),
    q({ type: "LONG", title: "리플레이 코드 · 플레이 영상", help: "리플레이 코드나 유튜브 링크를 적어 주세요" }),
    q({ type: "SHORT", title: "평일 연습 가능 시간", help: "예: 평일 19시 ~ 24시", required: true }),
  ];
}

/** 휴대폰 번호를 묻는 질문 — 서버도 400 PHONE_NOT_ALLOWED 로 막아요 */
const PHONE_QUESTION = /(휴대\s*폰|핸드\s*폰|휴대\s*전화|전화\s*번호|폰\s*번호|연락처\s*번호|phone|010)/i;
/** 답에 쓴 휴대폰 번호 */
export const PHONE_NUMBER = /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/;

const isChoice = (t: ApplyQuestionType) => t === "CHOICE" || t === "MULTI";

const QUESTION_ERRORS_KO = {
  title: "질문 제목을 입력하세요",
  phone: "휴대폰 번호는 지원서로 받을 수 없어요. 연락은 디스코드나 이메일로 해 주세요",
  options: "선택지를 1개 이상 적어 주세요",
};

/** 저장 전 검사 — 문제가 있으면 질문별 메시지 (key → 메시지). text 로 다른 언어 문구를 넘길 수 있어요 */
export function questionErrors(
  list: QuestionDraft[],
  text: (k: keyof typeof QUESTION_ERRORS_KO) => string = (k) => QUESTION_ERRORS_KO[k],
): Record<number, string> {
  const out: Record<number, string> = {};
  for (const q of list) {
    const options = (q.options ?? []).map((o) => o.trim()).filter(Boolean);
    const all = [q.title, q.help ?? "", ...options].join(" ");
    if (!q.title.trim()) out[q.key] = text("title");
    else if (PHONE_QUESTION.test(all)) out[q.key] = text("phone");
    else if (isChoice(q.type) && options.length === 0) out[q.key] = text("options");
  }
  return out;
}

/** 편집용 → 서버로 보낼 질문 (빈 선택지 버림, 종류에 맞는 칸만) */
export function toPayload(list: QuestionDraft[]): ApplyQuestion[] {
  return list.map((q) => ({
    id: q.id,
    type: q.type,
    title: q.title.trim(),
    help: q.help?.trim() || undefined,
    required: q.required,
    options: isChoice(q.type) ? (q.options ?? []).map((o) => o.trim()).filter(Boolean) : undefined,
    allowOther: isChoice(q.type) ? !!q.allowOther : undefined,
    maxFiles: q.type === "FILE" ? q.maxFiles ?? 1 : undefined,
  }));
}

/** 변경 여부 판정용 — 화면 key 를 뺀 모양 비교 */
export const sameQuestions = (a: QuestionDraft[], b: QuestionDraft[]) =>
  JSON.stringify(toPayload(a)) === JSON.stringify(toPayload(b));
