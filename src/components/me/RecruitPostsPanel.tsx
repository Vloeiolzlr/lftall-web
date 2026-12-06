"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useState } from "react";
import { ApiError, closeRecruit, deleteRecruit } from "@/lib/api";
import { readSession } from "@/lib/session";
import { MyRecruitRow, RecruitStatus } from "@/lib/clan-recruit";

/** 상태 배지 색 — 이름은 messages recruitPanel.status.* */
const ST: Record<RecruitStatus, string> = {
  OPEN: "bg-accent-soft text-accent",
  DRAFT: "bg-surface-2 text-ink",
  CLOSED: "bg-surface-2 text-dim",
};
const dLeftOf = (closesAt: string | null) => {
  if (!closesAt) return null;
  const [y, m, d] = closesAt.split("-").map(Number);
  const t = new Date();
  return Math.max(0, Math.round((+new Date(y, m - 1, d) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000));
};
/** 서버 시각(UTC ISO) → 내 시간대 MM.DD */
const md = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
};
const btn = "inline-flex h-[34px] items-center rounded-control border border-hair px-3 text-[13px] font-bold transition-[border-color,color] duration-200 ease-lfall";

/** 클랜 관리 · 모집 글 탭 — 클랜 전체 단위 모집 글 (게시 중 · 임시저장 · 마감) */
export function RecruitPostsPanel({ clanId, initial, onGoRequests, say }: { clanId: string; initial: MyRecruitRow[]; onGoRequests: () => void; say: (msg: string) => void }) {
  const t = useTranslations("recruitPanel");
  const locale = useLocale();
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const token = () => readSession()?.accessToken ?? null;
  const run = async (id: string, fn: () => Promise<void>, ok: string) => {
    if (busy) return;
    setBusy(id);
    try {
      await fn();
      say(ok);
    } catch (e) {
      say(e instanceof ApiError ? e.message : t("failed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid max-w-[900px] gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <p className="text-[15px] text-dim">{t("intro")}</p>
        <Link
          href="/clans/recruit/new"
          className="ml-auto inline-flex h-10 items-center rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
        >
          {t("write")}
        </Link>
      </div>
      <div className="overflow-hidden rounded-card border border-hair bg-surface">
        {rows.map((p, i) => {
          const dLeft = dLeftOf(p.closesAt);
          const soon = dLeft !== null && dLeft <= 7;
          return (
            <div key={p.recruitId} className={`flex flex-wrap items-center gap-3 px-4 py-3.5 ${i ? "border-t border-hair" : ""}`}>
              <div className="min-w-0 flex-[1_1_320px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${ST[p.status]}`}>{t(`status.${p.status}`)}</span>
                  {p.status === "OPEN" && (
                    <span className={`tabular rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${soon ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}>{dLeft === null ? t("always") : `D-${dLeft}`}</span>
                  )}
                  <span className="tabular text-[13px] text-dim">
                    {t(`at.${p.status}`, { date: md(p.at) })}
                    {p.views ? t("views", { n: p.views.toLocaleString(locale === "en" ? "en-US" : "ko-KR") }) : ""}
                  </span>
                </div>
                <Link href={`/clans/recruit/${p.recruitId}`} className="mt-1 block truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink hover:text-accent">
                  {p.title}
                </Link>
              </div>
              {p.joinCount > 0 && (
                <button type="button" onClick={onGoRequests} className="tabular inline-flex h-[34px] items-center rounded-control bg-accent-fill px-3 text-[13px] font-extrabold text-accent-fill-ink">
                  {t("joins", { n: p.joinCount })}
                </button>
              )}
              <div className="flex gap-1.5">
                {/* 마감된 글은 서버가 수정을 막아요 (409 RECRUIT_CLOSED) */}
                {p.status !== "CLOSED" && (
                  <Link href={`/clans/recruit/${p.recruitId}/edit`} className={`${btn} text-ink hover:border-accent-fill`}>
                    {p.status === "DRAFT" ? t("continue") : t("edit")}
                  </Link>
                )}
                {p.status === "OPEN" && (
                  <button
                    type="button"
                    disabled={busy === p.recruitId}
                    onClick={() =>
                      run(p.recruitId, async () => {
                        await closeRecruit(token(), clanId, p.recruitId);
                        setRows((xs) => xs.map((x) => (x.recruitId === p.recruitId ? { ...x, status: "CLOSED", at: new Date().toISOString() } : x)));
                      }, t("closed"))
                    }
                    className={`${btn} text-ink hover:border-accent-fill disabled:opacity-45`}
                  >
                    {t("closeNow")}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy === p.recruitId}
                  onClick={() =>
                    run(p.recruitId, async () => {
                      await deleteRecruit(token(), clanId, p.recruitId);
                      setRows((xs) => xs.filter((x) => x.recruitId !== p.recruitId));
                    }, t("deleted"))
                  }
                  className={`${btn} text-dim hover:border-danger hover:text-danger disabled:opacity-45`}
                >
                  {t("delete")}
                </button>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="px-4 py-9 text-center">
            <div className="text-[17px] font-extrabold text-ink">{t("empty")}</div>
            <p className="mt-1.5 text-[15px] text-dim">{t("emptyNote")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
