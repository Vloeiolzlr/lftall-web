"use client";

import { ApplyAnswer } from "@/lib/types";
import { useTranslations } from "next-intl";

/** 낸 지원서 답 보기 — 구단 지원자 관리 · 선수 "지원 완료" 카드가 같이 써요.
 *  파일은 비공개 주소(/api/applications/files/{id})라 올린 선수와 그 구단만 열려요.
 *  관리자 지원서 창은 서버가 관리자용 주소(/api/admin/applications/files/{id})로 바꿔 줘요 (lftall-api #175) */
export function AnswersView({ answers, compact = false }: { answers: ApplyAnswer[]; compact?: boolean }) {
  const t = useTranslations("questionsEditor");
  return (
    <dl className={`grid ${compact ? "gap-2" : "gap-3"}`}>
      {answers.map((a) => (
        <div key={a.questionId} className="min-w-0">
          <dt className="text-[13px] font-semibold text-dim">{a.title}</dt>
          <dd className="mt-0.5">
            {a.type === "FILE" ? (
              <div className="flex flex-wrap gap-2">
                {(a.values ?? []).map((url, i) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t("openPhoto", { title: a.title, n: i + 1 })}
                    className={`block overflow-hidden rounded-control border border-hair bg-surface transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
                      compact ? "h-14 w-14" : "h-20 w-20"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.6] text-ink">
                {a.type === "MULTI" ? (a.values ?? []).join(", ") : a.type === "DATE" ? (a.value ?? "").replaceAll("-", ".") : a.value}
              </p>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
