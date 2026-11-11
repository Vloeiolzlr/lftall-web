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
    if (value.length > 0 && !window.confirm("지금 질문을 지우고 기본 템플릿으로 바꿀까요?")) return;
    onChange(templateQuestions());
  };

  return (
    <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
      <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
        <h2 className="text-[17px] font-bold tracking-tight text-ink">지원서 질문</h2>
        <span className="tabular text-[13px] text-dim">
          {value.length} / {MAX_QUESTIONS}
        </span>
        <button
          type="button"
          onClick={useTemplate}
          className="ml-auto h-9 rounded-control border border-hair bg-bg px-3 text-[13px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
        >
          {value.length > 0 ? "기본 템플릿으로 바꾸기" : "기본 템플릿 넣기"}
        </button>
      </div>
      <p className="mb-4 text-[13px] leading-relaxed text-dim">
        구글 폼 대신 여기서 물어보세요. 선수 프로필(포지션 · 티어 · 영상 링크 · 디스코드)은 지원서에 자동으로 같이 가요.
        휴대폰 번호는 받을 수 없어요. 질문이 없으면 지원 메시지만 받아요.
      </p>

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
                  placeholder="질문 (예: 본명)"
                  aria-label={`${i + 1}번 질문 제목`}
                  className="h-[38px] min-w-[180px] flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] font-semibold text-ink"
                />
                <Select
                  id={`q-type-${q.key}`}
                  value={q.type}
                  options={QUESTION_TYPES.map((t) => ({ value: t.value, label: t.label }))}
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
                  placeholder="설명 (선택) — 예: 현재 · 시즌 최고 티어 캡처"
                  minHeight={64}
                  headings={false}
                />
              </div>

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
                        placeholder={`선택지 ${j + 1}`}
                        className="h-[38px] min-w-0 flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => patch(q.key, { options: (q.options ?? []).filter((_, k) => k !== j) })}
                        className="h-[38px] w-[38px] flex-none rounded-control border border-hair text-base text-dim transition-colors hover:border-danger hover:text-danger"
                        aria-label="선택지 삭제"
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
                        + 선택지 추가
                      </button>
                    )}
                    <label className="flex cursor-pointer items-center gap-1.5 text-[13px] text-ink">
                      <input
                        type="checkbox"
                        checked={!!q.allowOther}
                        onChange={(e) => patch(q.key, { allowOther: e.target.checked })}
                        className="h-4 w-4 accent-accent-fill"
                      />
                      &quot;기타&quot; 칸 (직접 쓰기)
                    </label>
                  </div>
                </div>
              )}

              {q.type === "FILE" && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-[13px] text-ink">최대</span>
                  <Select
                    id={`q-files-${q.key}`}
                    value={String(q.maxFiles ?? 1)}
                    options={Array.from({ length: MAX_FILES }, (_, k) => ({ value: String(k + 1), label: `${k + 1}장` }))}
                    onChange={(v) => patch(q.key, { maxFiles: Number(v) })}
                    unsetValue=""
                    className="w-[96px]"
                  />
                  <span className="text-[13px] text-dim">PNG · JPG · WEBP, 한 장에 10MB · 그 구단만 볼 수 있어요</span>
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
                  필수
                </label>
                <div className="ml-auto flex gap-1.5">
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                    aria-label="위로"
                    className="h-[30px] w-[30px] rounded-control border border-hair text-[13px] text-dim disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={i === value.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label="아래로"
                    className="h-[30px] w-[30px] rounded-control border border-hair text-[13px] text-dim disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(value.filter((x) => x.key !== q.key))}
                    className="h-[30px] rounded-control border border-hair px-2.5 text-[13px] font-semibold text-dim transition-colors hover:border-danger hover:text-danger"
                  >
                    삭제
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
            + 질문 추가
          </button>
        )}
      </div>
    </section>
  );
}
