"use client";

import Link from "next/link";
import { useState } from "react";
import { ApiError, closeRecruit, deleteRecruit } from "@/lib/api";
import { readSession } from "@/lib/session";
import { MyRecruitRow, RecruitStatus } from "@/lib/clan-recruit";

const ST: Record<RecruitStatus, [string, string]> = {
  OPEN: ["게시 중", "bg-accent-soft text-accent"],
  DRAFT: ["임시저장", "bg-surface-2 text-ink"],
  CLOSED: ["마감", "bg-surface-2 text-dim"],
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
export function RecruitPostsPanel({ clanId, initial, onGoRequests, say }: { clanId: string; initial: MyRecruitRow[]; onGoRequests: () => void; say: (t: string) => void }) {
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
      say(e instanceof ApiError ? e.message : "처리하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid max-w-[900px] gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <p className="text-[15px] text-dim">클랜 전체로 클랜원을 구하는 글이에요. 게시 중인 글은 클랜원 모집 목록과 클랜 페이지에 보여요.</p>
        <Link
          href="/clans/recruit/new"
          className="ml-auto inline-flex h-10 items-center rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
        >
          + 모집 글 쓰기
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
                  <span className={`rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${ST[p.status][1]}`}>{ST[p.status][0]}</span>
                  {p.status === "OPEN" && (
                    <span className={`tabular rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${soon ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}>{dLeft === null ? "상시" : `D-${dLeft}`}</span>
                  )}
                  <span className="tabular text-[13px] text-dim">
                    {md(p.at)} {p.status === "DRAFT" ? "저장" : p.status === "CLOSED" ? "마감" : "등록"}
                    {p.views ? ` · 조회 ${p.views.toLocaleString("ko-KR")}` : ""}
                  </span>
                </div>
                <Link href={`/clans/recruit/${p.recruitId}`} className="mt-1 block truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink hover:text-accent">
                  {p.title}
                </Link>
              </div>
              {p.joinCount > 0 && (
                <button type="button" onClick={onGoRequests} className="tabular inline-flex h-[34px] items-center rounded-control bg-accent-fill px-3 text-[13px] font-extrabold text-accent-fill-ink">
                  가입 신청 {p.joinCount}
                </button>
              )}
              <div className="flex gap-1.5">
                {/* 마감된 글은 서버가 수정을 막아요 (409 RECRUIT_CLOSED) */}
                {p.status !== "CLOSED" && (
                  <Link href={`/clans/recruit/${p.recruitId}/edit`} className={`${btn} text-ink hover:border-accent-fill`}>
                    {p.status === "DRAFT" ? "이어 쓰기" : "수정"}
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
                      }, "모집 글을 마감했어요")
                    }
                    className={`${btn} text-ink hover:border-accent-fill disabled:opacity-45`}
                  >
                    먼저 마감
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy === p.recruitId}
                  onClick={() =>
                    run(p.recruitId, async () => {
                      await deleteRecruit(token(), clanId, p.recruitId);
                      setRows((xs) => xs.filter((x) => x.recruitId !== p.recruitId));
                    }, "모집 글을 삭제했어요")
                  }
                  className={`${btn} text-dim hover:border-danger hover:text-danger disabled:opacity-45`}
                >
                  삭제
                </button>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="px-4 py-9 text-center">
            <div className="text-[17px] font-extrabold text-ink">모집 글이 없어요</div>
            <p className="mt-1.5 text-[15px] text-dim">모집 글을 올리면 클랜원 모집 목록에 보여요.</p>
          </div>
        )}
      </div>
    </div>
  );
}
