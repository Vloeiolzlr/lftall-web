"use client";

import { RichTextEditor } from "@/components/RichTextEditor";
import { Select } from "@/components/ui/Select";
import {
  MAX_FILES,
  MAX_OPTIONS,
  MAX_QUESTIONS,
  QUESTION_TYPES,
  QuestionDraft,
  newQuestion,
  templateQuestions,
} from "@/lib/apply-questions";
import { ApplyQuestionType } from "@/lib/types";
import { useLocale, useTranslations } from "next-intl";

/** 연락처를 묻는 질문 같아 보이는 말 — 비회원 지원(#231)은 이 답 말고는 연락할 길이 없어요 */
const CONTACT = /디스코드|discord|이메일|메일|e-?mail|연락|contact|카카오|카톡|kakao|오픈\s*채팅/i;

/** 공고 쓰기의 "지원서 질문" 칸 — 질문 추가 · 삭제 · 순서 · 종류 · 필수 · 설명 · 선택지 · 파일 개수 + 기본 템플릿 */
export function QuestionsEditor({
  value,
  onChange,
  errors = {},
}: {
  value: QuestionDraft[];
  onChange: (next: QuestionDraft[]) => void;
  /** 질문 key → 에러 문구 */
  errors?: Record<number, string>;
}) {
  const t = useTranslations("questionsEditor");
  const locale = useLocale() as "ko" | "en";
  const patch = (key: number, next: Partial<QuestionDraft>) =>
    onChange(value.map((q) => (q.key === key ? { ...q, ...next } : q)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const changeType = (q: QuestionDraft, type: ApplyQuestionType) => {
    const choice = type === "CHOICE" || type === "MULTI";
    patch(q.key, {
      type,
      options: choice ? (q.options?.length ? q.options : ["", ""]) : undefined,
      maxFiles: type === "FILE" ? q.maxFiles ?? 1 : undefined,
    });
  };
  const useTemplate = () => {
    if (value.length > 0 && !window.confirm(t("confirmTemplate"))) return;
    onChange(templateQuestions(locale));
  };

  return (
    <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
      <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
        <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("title")}</h2>
        <span className="tabular text-[13px] text-dim">
          {value.length} / {MAX_QUESTIONS}
        </span>
        <button
          type="button"
          onClick={useTemplate}
          className="ml-auto h-9 rounded-control border border-hair bg-bg px-3 text-[13px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
        >
          {value.length > 0 ? t("replaceTemplate") : t("useTemplate")}
        </button>
      </div>
      <p className="mb-4 text-[13px] leading-relaxed text-dim">
        {t("intro")}
      </p>
      {/* 질문이 있으면 비회원도 지원 링크로 지원해요 (#231) — 연락처 질문이 없으면 경고만 (막지는 않아요) */}
      {value.length > 0 && !value.some((q) => CONTACT.test(`${q.title} ${q.help ?? ""}`)) && (
        <div role="note" className="mb-4 rounded-control bg-accent-soft px-3.5 py-3">
          <div className="text-[15px] font-bold text-accent">{t("noContactTitle")}</div>
          <p className="mt-1 text-[13px] leading-normal text-ink">{t("noContactBody")}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5">
        {value.map((q, i) => {
          const choice = q.type === "CHOICE" || q.type === "MULTI";
          const err = errors[q.key];
          return (
            <div
              key={q.key}
              data-err={err ? `q-${q.key}` : undefined}
              className={`rounded-control border bg-bg p-4 ${err ? "border-danger" : "border-hair"}`}
            >
              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <span className="tabular w-6 flex-none text-[15px] font-bold text-dim">{i + 1}</span>
                <input
                  value={q.title}
                  maxLength={100}
                  onChange={(e) => patch(q.key, { title: e.target.value })}
                  placeholder={t("questionPh")}
                  aria-label={t("questionAria", { n: i + 1 })}
                  className="h-[38px] min-w-[180px] flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] font-semibold text-ink"
                />
                <Select
                  id={`q-type-${q.key}`}
                  value={q.type}
                  options={QUESTION_TYPES.map((qt) => ({ value: qt.value, label: t(`types.${qt.value}.label`) }))}
                  onChange={(v) => changeType(q, v as ApplyQuestionType)}
                  unsetValue=""
                  className="w-[150px]"
                />
              </div>

              {/* 질문 설명도 여러 줄 · 서식 (#111). 소제목은 짧은 칸이라 뺌 */}
              <div className="mb-3">
                <RichTextEditor
                  value={q.help ?? ""}
                  onChange={(html) => patch(q.key, { help: html })}
                  maxLength={300}
                  placeholder={t("helpPh")}
                  minHeight={64}
                  headings={false}
                />
              </div>

              {/* 따로 설정할 게 없는 종류(짧은 답 · 긴 글 · 날짜)는 선수가 보게 될 답 칸을 흐리게 보여 줘요 — 빈 카드라 헷갈리지 않게 */}
              {(q.type === "SHORT" || q.type === "LONG" || q.type === "DATE") && (
                <div
                  aria-hidden
                  className={`mb-3 flex items-center gap-2 rounded-control border border-dashed border-hair bg-surface px-3 text-[13px] text-dim ${
                    q.type === "LONG" ? "h-16 items-start pt-2.5" : "h-10"
                  }`}
                >
                  {q.type === "DATE" && <span className="flex-none">📅</span>}
                  <span className="font-semibold">{t("answerPreview")}</span>
                  <span>·</span>
                  <span className="min-w-0 truncate">{t(`answer${q.type}`)}</span>
                </div>
              )}

              {choice && (
                <div className="mb-3 grid grid-cols-1 gap-2">
                  {(q.options ?? []).map((o, j) => (
                    <div key={j} className="flex items-center gap-2">
                      <span
                        className={`h-3.5 w-3.5 flex-none border border-dim ${q.type === "CHOICE" ? "rounded-full" : "rounded-[3px]"}`}
                      />
                      <input
                        value={o}
                        maxLength={100}
                        onChange={(e) => patch(q.key, { options: (q.options ?? []).map((v, k) => (k === j ? e.target.value : v)) })}
                        placeholder={t("optionPh", { n: j + 1 })}
                        className="h-[38px] min-w-0 flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => patch(q.key, { options: (q.options ?? []).filter((_, k) => k !== j) })}
                        className="h-[38px] w-[38px] flex-none rounded-control border border-hair text-base text-dim transition-colors hover:border-danger hover:text-danger"
                        aria-label={t("optionRemove")}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-3">
                    {(q.options ?? []).length < MAX_OPTIONS && (
                      <button
                        type="button"
                        onClick={() => patch(q.key, { options: [...(q.options ?? []), ""] })}
                        className="h-9 rounded-control border border-dashed border-hair px-3 text-[13px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
                      >
                        {t("optionAdd")}
                      </button>
                    )}
                    <label className="flex cursor-pointer items-center gap-1.5 text-[13px] text-ink">
                      <input
                        type="checkbox"
                        checked={!!q.allowOther}
                        onChange={(e) => patch(q.key, { allowOther: e.target.checked })}
                        className="h-4 w-4 accent-accent-fill"
                      />
                      {t("allowOther")}
                    </label>
                  </div>
                </div>
              )}

              {q.type === "FILE" && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-[13px] text-ink">{t("max")}</span>
                  <Select
                    id={`q-files-${q.key}`}
                    value={String(q.maxFiles ?? 1)}
                    options={Array.from({ length: MAX_FILES }, (_, k) => ({ value: String(k + 1), label: t("files", { n: k + 1 }) }))}
                    onChange={(v) => patch(q.key, { maxFiles: Number(v) })}
                    unsetValue=""
                    className="w-[96px]"
                  />
                  <span className="text-[13px] text-dim">{t("fileHint")}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={q.required}
                    onChange={(e) => patch(q.key, { required: e.target.checked })}
                    className="h-4 w-4 accent-accent-fill"
                  />
                  {t("required")}
                </label>
                <div className="ml-auto flex gap-1.5">
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                    aria-label={t("up")}
                    className="h-[30px] w-[30px] rounded-control border border-hair text-[13px] text-dim disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={i === value.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label={t("down")}
                    className="h-[30px] w-[30px] rounded-control border border-hair text-[13px] text-dim disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(value.filter((x) => x.key !== q.key))}
                    className="h-[30px] rounded-control border border-hair px-2.5 text-[13px] font-semibold text-dim transition-colors hover:border-danger hover:text-danger"
                  >
                    {t("remove")}
                  </button>
                </div>
              </div>

              {err && <div className="mt-2 text-[13px] font-medium text-danger">{err}</div>}
            </div>
          );
        })}

        {value.length < MAX_QUESTIONS && (
          <button
            type="button"
            onClick={() => onChange([...value, newQuestion()])}
            className="h-11 rounded-control border border-dashed border-hair text-[15px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
          >
            {t("add")}
          </button>
        )}
      </div>
    </section>
  );
}
