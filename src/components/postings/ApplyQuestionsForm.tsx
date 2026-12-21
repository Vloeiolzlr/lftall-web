"use client";

import { RichText } from "@/components/RichText";
import { useState } from "react";
import { ApiError, ApplyAnswerInput, uploadFile, uploadGuestFile } from "@/lib/api";
import { PHONE_NUMBER } from "@/lib/apply-questions";
import { readSession } from "@/lib/session";
import { DatePicker, toIso } from "@/components/ui/DatePicker";
import { ApplyQuestion } from "@/lib/types";
import { useTranslations } from "next-intl";

/** 질문 하나에 쓰는 중인 답 */
export interface AnswerDraft {
  value?: string;
  /** MULTI 고른 선택지 */
  values?: string[];
  /** 기타 칸 — CHOICE 는 value 가 OTHER 일 때, MULTI 는 otherOn 일 때 */
  other?: string;
  otherOn?: boolean;
  /** FILE — 고르자마자 올리고 서버 주소를 들고 있어요 */
  files?: { url: string; preview: string }[];
}

const OTHER = "\u0000기타";
/** 생년월일을 묻는 질문 — 달력을 오늘까지만 · 2005년부터 펼쳐요 */
const BIRTH = /생년월일|생일|출생|birth/i;

/** 쓰는 중인 답 → 보낼 답. 빈 답은 뺌 */
export function toAnswerInputs(questions: ApplyQuestion[], drafts: Record<string, AnswerDraft>): ApplyAnswerInput[] {
  const out: ApplyAnswerInput[] = [];
  for (const q of questions) {
    const d = drafts[q.id] ?? {};
    if (q.type === "MULTI") {
      const values = [...(d.values ?? []), ...(d.otherOn && d.other?.trim() ? [d.other.trim()] : [])];
      if (values.length) out.push({ questionId: q.id, values });
    } else if (q.type === "FILE") {
      if (d.files?.length) out.push({ questionId: q.id, values: d.files.map((f) => f.url) });
    } else {
      const v = (q.type === "CHOICE" && d.value === OTHER ? d.other : d.value)?.trim();
      if (v) out.push({ questionId: q.id, value: v });
    }
  }
  return out;
}

const ANSWER_ERRORS_KO = {
  required: "필수 질문이에요",
  phone: "휴대폰 번호는 쓰지 말아 주세요. 연락은 디스코드나 이메일로 해요",
};

/** 보내기 전 검사 — 질문 id → 에러 문구. text 로 다른 언어 문구를 넘길 수 있어요 (L-3b, #141) */
export function answerErrors(
  questions: ApplyQuestion[],
  drafts: Record<string, AnswerDraft>,
  text: (k: keyof typeof ANSWER_ERRORS_KO) => string = (k) => ANSWER_ERRORS_KO[k],
): Record<string, string> {
  const given = new Map(toAnswerInputs(questions, drafts).map((a) => [a.questionId, a]));
  const out: Record<string, string> = {};
  for (const q of questions) {
    const a = given.get(q.id);
    if (!a) {
      if (q.required) out[q.id] = text("required");
      continue;
    }
    const texts = a.value ? [a.value] : q.type === "FILE" ? [] : a.values ?? [];
    if (texts.some((t) => PHONE_NUMBER.test(t))) out[q.id] = text("phone");
  }
  return out;
}

const box =
  "w-full rounded-control border bg-surface px-3.5 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

/** 지원 창의 "지원서 질문" — 구단이 공고에 만든 질문에 답해요 */
export function ApplyQuestionsForm({
  questions,
  value,
  onChange,
  errors,
  onBusy,
  preview = false,
  guest = false,
}: {
  questions: ApplyQuestion[];
  value: Record<string, AnswerDraft>;
  onChange: (next: Record<string, AnswerDraft>) => void;
  errors: Record<string, string>;
  /** 파일 올리는 중이면 true — 그동안 지원 버튼을 막아요 */
  onBusy: (busy: boolean) => void;
  /** 구단의 지원자 시점 미리보기 — 사진을 서버에 올리지 않고 브라우저 안에서만 보여 줘요 */
  preview?: boolean;
  /** 비회원 지원 (#231) — 로그인 없이 /api/uploads/guest 로 올려요 */
  guest?: boolean;
}) {
  const t = useTranslations("applyDialog.q");
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<Record<string, string>>({});
  const set = (id: string, next: AnswerDraft) => onChange({ ...value, [id]: { ...value[id], ...next } });

  async function addFiles(q: ApplyQuestion, list: FileList | null) {
    const cur = value[q.id]?.files ?? [];
    const room = (q.maxFiles ?? 1) - cur.length;
    const picked = Array.from(list ?? []).slice(0, Math.max(room, 0));
    if (!picked.length) return;
    setUploading(q.id);
    setUploadError((x) => ({ ...x, [q.id]: "" }));
    onBusy(true);
    const added: { url: string; preview: string }[] = [];
    try {
      for (const f of picked) {
        const local = URL.createObjectURL(f);
        const url = preview ? local : guest ? await uploadGuestFile(f) : await uploadFile(readSession()?.accessToken ?? null, f, "APPLY_FILE");
        added.push({ url, preview: local });
      }
    } catch (e) {
      setUploadError((x) => ({ ...x, [q.id]: e instanceof ApiError ? e.message : t("uploadFailed") }));
    } finally {
      set(q.id, { files: [...cur, ...added] });
      setUploading(null);
      onBusy(false);
    }
  }

  return (
    <section>
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <h3 className="text-[15px] font-bold text-ink">{t("title")}</h3>
        <span className="text-[13px] text-dim">{t("hint")}</span>
      </div>
      <div className="grid gap-3">
        {questions.map((q, i) => {
          const d = value[q.id] ?? {};
          const err = errors[q.id] || uploadError[q.id];
          return (
            <div
              key={q.id}
              data-err={errors[q.id] ? `aq-${q.id}` : undefined}
              className={`rounded-control border bg-bg p-3.5 ${errors[q.id] ? "border-danger" : "border-hair"}`}
            >
              <label htmlFor={`aq-${q.id}`} className="block text-[15px] font-semibold text-ink">
                <span className="tabular mr-1.5 text-dim">{i + 1}.</span>
                {q.title}
                {q.required && <span className="ml-1 text-danger">*</span>}
              </label>
              {q.help && <RichText text={q.help} className="mt-0.5 text-[13px] leading-snug text-dim" />}

              <div className="mt-2.5">
                {q.type === "SHORT" && (
                  <input id={`aq-${q.id}`} value={d.value ?? ""} maxLength={300} onChange={(e) => set(q.id, { value: e.target.value })} className={`${box} h-11 border-hair`} />
                )}
                {q.type === "LONG" && (
                  <textarea id={`aq-${q.id}`} value={d.value ?? ""} maxLength={3000} rows={4} onChange={(e) => set(q.id, { value: e.target.value })} className={`${box} resize-y border-hair py-3 leading-[1.6]`} />
                )}
                {q.type === "DATE" && (
                  // 생년월일 같은 질문은 오늘까지만, 2005년부터 펼침 · 연도는 목록에서 바로 골라요
                  <DatePicker
                    value={d.value ?? ""}
                    onChange={(iso) => set(q.id, { value: iso })}
                    placeholder={q.required ? undefined : t("leaveEmpty")}
                    min="1900-01-01"
                    max={BIRTH.test(q.title) ? toIso(new Date()) : "2100-12-31"}
                    startAt={BIRTH.test(q.title) ? "2005-01-01" : undefined}
                    yearPicker
                  />
                )}
                {q.type === "CHOICE" && (
                  <div className="grid gap-1.5">
                    {[...(q.options ?? []), ...(q.allowOther ? [OTHER] : [])].map((o) => (
                      <label key={o} className="flex cursor-pointer items-center gap-2 text-[15px] text-ink">
                        <input type="radio" name={`aq-${q.id}`} checked={d.value === o} onChange={() => set(q.id, { value: o })} className="h-4 w-4 accent-accent-fill" />
                        {o === OTHER ? t("other") : o}
                      </label>
                    ))}
                    {d.value === OTHER && (
                      <input value={d.other ?? ""} maxLength={100} placeholder={t("otherPh")} onChange={(e) => set(q.id, { other: e.target.value })} className={`${box} h-10 border-hair`} />
                    )}
                  </div>
                )}
                {q.type === "MULTI" && (
                  <div className="grid gap-1.5">
                    {(q.options ?? []).map((o) => {
                      const on = (d.values ?? []).includes(o);
                      return (
                        <label key={o} className="flex cursor-pointer items-center gap-2 text-[15px] text-ink">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => set(q.id, { values: on ? (d.values ?? []).filter((v) => v !== o) : [...(d.values ?? []), o] })}
                            className="h-4 w-4 accent-accent-fill"
                          />
                          {o}
                        </label>
                      );
                    })}
                    {q.allowOther && (
                      <label className="flex cursor-pointer items-center gap-2 text-[15px] text-ink">
                        <input type="checkbox" checked={!!d.otherOn} onChange={(e) => set(q.id, { otherOn: e.target.checked })} className="h-4 w-4 accent-accent-fill" />
                        {t("other")}
                      </label>
                    )}
                    {d.otherOn && (
                      <input value={d.other ?? ""} maxLength={100} placeholder={t("otherPh")} onChange={(e) => set(q.id, { other: e.target.value })} className={`${box} h-10 border-hair`} />
                    )}
                  </div>
                )}
                {q.type === "FILE" && (
                  <div className="flex flex-wrap gap-2">
                    {(d.files ?? []).map((f, k) => (
                      <div key={f.url} className="relative h-20 w-20 overflow-hidden rounded-control border border-hair bg-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.preview} alt="" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => set(q.id, { files: (d.files ?? []).filter((_, j) => j !== k) })}
                          aria-label={t("removeFile")}
                          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[rgba(16,16,16,.6)] text-[13px] text-white"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {(d.files?.length ?? 0) < (q.maxFiles ?? 1) && (
                      <label className="relative flex h-20 w-20 cursor-pointer items-center justify-center rounded-control border border-dashed border-hair bg-surface text-center text-[13px] text-dim transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
                        {uploading === q.id ? (
                          t("uploading")
                        ) : (
                          <span>
                            {t("addPhoto")}
                            <span className="tabular block">
                              {d.files?.length ?? 0}/{q.maxFiles ?? 1}
                            </span>
                          </span>
                        )}
                        <input
                          id={`aq-${q.id}`}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          multiple={(q.maxFiles ?? 1) > 1}
                          disabled={uploading !== null}
                          onChange={(e) => {
                            void addFiles(q, e.target.files);
                            e.target.value = "";
                          }}
                          className="absolute inset-0 cursor-pointer opacity-0"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
              {err && <div className="mt-1.5 text-[13px] font-medium text-danger">{err}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
