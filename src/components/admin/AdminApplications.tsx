"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, getAdminApplication, getAdminApplications, getAdminMemberApplications, getAdminPostingApplications } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { ADMIN_APPLICATION_SEARCH_LIMIT, AdminApplication, AdminApplicationDetail, AdminApplicationFilter } from "@/lib/admin-applications";
import { APPLICATION_STATUS } from "@/lib/applications";
import { Dialog } from "@/components/ui/Dialog";
import { AnswersView } from "@/components/postings/AnswersView";
import { ApplicationAlertLine } from "./AdminNotificationLogs";

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";

/**
 * 관리자 지원 내역 (lftall-api #175) — 회원 관리 상세 「지원 내역」 · 공고 관리 상세 「지원자」가 같이 써요.
 * by = member 면 회원 id, posting 이면 공고 id. 취소한 지원은 「취소됨」으로 함께 보여요.
 * 한 줄을 누르면 지원서 창 → 서버가 처리 기록 「지원서 열람」을 남겨요 (사진을 열면 「지원서 첨부 열람」)
 */
export function AdminApplications({ by, id }: { by: "member" | "posting"; id: string }) {
  const [list, setList] = useState<AdminApplication[] | null>(null);
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setList(null);
    setError(false);
    setOpenId(null);
    (by === "member" ? getAdminMemberApplications(null, id) : getAdminPostingApplications(null, id))
      .then((r) => alive && setList(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [by, id]);

  const title = by === "member" ? "지원 내역" : "지원자";
  return (
    <section>
      <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
        <h3 className={h3}>{title}</h3>
        {list && <span className="tabular text-[13px] text-dim">{list.length}건 · 취소 포함</span>}
        <span className="ml-auto text-[13px] text-dim">지원서를 열면 처리 기록에 남아요</span>
      </div>
      {error ? (
        <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-danger">지원 내역을 불러오지 못했어요.</p>
      ) : !list ? (
        <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-dim">불러오는 중…</p>
      ) : list.length === 0 ? (
        <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-dim">
          {by === "member" ? "지원한 공고가 없습니다." : "지원자가 없습니다."}
        </p>
      ) : (
        <div className="grid border-t border-hair">
          {list.map((a) => {
            const st = APPLICATION_STATUS[a.status];
            return (
              <button
                key={a.applicationId}
                type="button"
                onClick={() => setOpenId(a.applicationId)}
                className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3 border-b border-hair py-3 text-left transition-[background-color] duration-200 ease-lfall hover:bg-surface"
              >
                <span className="tabular text-[13px] text-dim">{adminTime(a.appliedAt)}</span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {a.canceledAt ? (
                      <span className="rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-dim">취소됨</span>
                    ) : (
                      <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${st.cls}`}>{st.label}</span>
                    )}
                    <span className={`truncate text-[15px] font-semibold ${a.canceledAt ? "text-dim line-through" : "text-ink"}`}>
                      {by === "member" ? a.postingTitle : who(a)}
                    </span>
                  </span>
                  <span className="mt-[3px] block truncate text-[13px] text-dim">
                    {[by === "member" ? a.orgName : null, a.gameTitle, a.appliedPosition].filter(Boolean).join(" · ")}
                    {a.message ? ` — ${a.message}` : ""}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {openId && <ApplicationDialog id={openId} onClose={() => setOpenId(null)} />}
    </section>
  );
}

const FILTERS: ["" | AdminApplicationFilter, string][] = [
  ["", "전체"],
  ["REVIEW", "검토 중"],
  ["HOLD", "보류"],
  ["PASS", "합격"],
  ["FAIL", "불합격"],
  ["CANCELED", "취소됨"],
];

/** /admin/applications 「지원 관리」 — 전체 지원 최근순 200건 + 검색(닉네임 · 공고 · 구단) · 상태 거르기 */
export function AdminApplicationsBoard() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"" | AdminApplicationFilter>("");
  const [list, setList] = useState<AdminApplication[] | null>(null);
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  // 입력이 멈추고 0.3초 뒤에 검색
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().slice(0, 100)), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let alive = true;
    setError(false);
    getAdminApplications(null, { q: query || undefined, status: status || undefined })
      .then((r) => alive && setList(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [query, status]);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-[22px] font-extrabold tracking-[-0.02em] text-ink">지원 관리</h1>
        <p className="mt-1 text-[13px] text-dim">
          최근 지원순 최대 {ADMIN_APPLICATION_SEARCH_LIMIT}건 · 취소 포함. 지원서를 열면 처리 기록에 남아요.
        </p>
      </div>
      <input
        type="search"
        value={q}
        maxLength={100}
        onChange={(e) => setQ(e.target.value)}
        placeholder="닉네임 · 공고 제목 · 구단 이름"
        aria-label="지원 검색"
        className="h-11 w-full max-w-[420px] rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
      />
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map(([v, label]) => (
          <button
            key={v || "ALL"}
            type="button"
            onClick={() => setStatus(v)}
            aria-pressed={status === v}
            className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
              status === v ? "border-ink bg-ink text-bg" : "border-hair bg-surface text-ink"
            }`}
          >
            {label}
          </button>
        ))}
        {list && <span className="tabular ml-auto self-center text-[13px] text-dim">{list.length}건</span>}
      </div>

      {error ? (
        <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-danger">지원 목록을 불러오지 못했어요.</p>
      ) : !list ? (
        <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-dim">불러오는 중…</p>
      ) : list.length === 0 ? (
        <p className="rounded-control border border-dashed border-hair p-3.5 text-[13px] text-dim">맞는 지원이 없습니다.</p>
      ) : (
        <div className="grid border-t border-hair">
          {list.map((a) => (
            <button
              key={a.applicationId}
              type="button"
              onClick={() => setOpenId(a.applicationId)}
              className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3 border-b border-hair py-3 text-left transition-[background-color] duration-200 ease-lfall hover:bg-surface"
            >
              <span className="tabular text-[13px] text-dim" suppressHydrationWarning>
                {adminTime(a.appliedAt)}
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge a={a} />
                  <OrgViewed a={a} />
                  <span className={`truncate text-[15px] font-semibold ${a.canceledAt ? "text-dim line-through" : "text-ink"}`}>
                    {who(a)} <span className="text-dim">→</span> {a.postingTitle}
                  </span>
                </span>
                <span className="mt-[3px] block truncate text-[13px] text-dim">
                  {[a.orgName, a.gameTitle, a.appliedPosition].filter(Boolean).join(" · ")}
                  {a.message ? ` — ${a.message}` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {openId && <ApplicationDialog id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

/** 구단 확인 (lftall-api #181) — 구단이 지원자 화면을 처음 연 시각. 취소한 지원은 안 보여 줌 */
/** 지원한 사람 이름 — 비회원 지원(lftall-api #231)은 이름이 없어서 「비회원」 */
const who = (a: AdminApplication) => (a.guest ? "비회원" : a.nickname ?? "");

function OrgViewed({ a, withTime = false }: { a: AdminApplication; withTime?: boolean }) {
  if (a.canceledAt) return null;
  if (!a.orgViewedAt) return <span className="rounded-badge bg-danger-soft px-[7px] py-px text-[13px] font-bold text-danger">구단 아직 안 봄</span>;
  return (
    <span className="tabular rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-dim" suppressHydrationWarning>
      {withTime ? `구단 확인 ${adminTime(a.orgViewedAt, true)}` : "구단 확인"}
    </span>
  );
}

function StatusBadge({ a }: { a: AdminApplication }) {
  if (a.canceledAt) return <span className="rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-dim">취소됨</span>;
  const st = APPLICATION_STATUS[a.status];
  return <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${st.cls}`}>{st.label}</span>;
}

function ApplicationDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [d, setD] = useState<AdminApplicationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getAdminApplication(null, id)
      .then((r) => alive && setD(r))
      .catch((e) => alive && setError(e instanceof ApiError && e.status === 404 ? "지원서를 찾을 수 없어요." : "지원서를 불러오지 못했어요."));
    return () => {
      alive = false;
    };
  }, [id]);

  const a = d?.application;
  return (
    <Dialog onClose={onClose} maxWidth={560} label="지원서">
      {error ? (
        <p className="text-[15px] text-danger">{error}</p>
      ) : !a ? (
        <p className="text-[15px] text-dim">불러오는 중…</p>
      ) : (
        <div className="grid gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              {a.canceledAt ? (
                <span className="rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-dim">취소됨 {adminTime(a.canceledAt, true)}</span>
              ) : (
                <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${APPLICATION_STATUS[a.status].cls}`}>{APPLICATION_STATUS[a.status].label}</span>
              )}
              <span className="tabular text-[13px] text-dim">{adminTime(a.appliedAt, true)} 지원</span>
              <OrgViewed a={a} withTime />
            </div>
            <h2 className="mt-2 text-[19px] font-extrabold tracking-[-0.02em] text-ink">
              {a.playerId ? (
                <Link href={`/players/${a.playerId}`} target="_blank" className="hover:underline">
                  {a.nickname}
                </Link>
              ) : (
                who(a)
              )}
              <span className="text-dim"> → </span>
              <Link href={`/postings/${a.postingId}`} target="_blank" className="hover:underline">
                {a.postingTitle}
              </Link>
            </h2>
            <p className="mt-1 text-[13px] text-dim">
              {[a.orgName, a.gameTitle, a.appliedPosition].filter(Boolean).join(" · ")}
            </p>
          </div>

          <div>
            <div className="mb-1.5 text-[13px] font-semibold text-dim">지원 메시지</div>
            <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.6] text-ink">{a.message || "(없음)"}</p>
          </div>

          <div>
            <div className="mb-1.5 text-[13px] font-semibold text-dim">지원서 답변</div>
            {d.answers && d.answers.length > 0 ? (
              <AnswersView answers={d.answers} />
            ) : (
              <p className="text-[15px] text-dim">
                {d.answersPurgedAt ? `${adminTime(d.answersPurgedAt, true)}에 지웠어요 (취소 · 보관 기간 지남)` : "질문 없는 공고예요"}
              </p>
            )}
          </div>

          <ApplicationAlertLine applicationId={a.applicationId} />

          {d.memo && (
            <div>
              <div className="mb-1.5 text-[13px] font-semibold text-dim">구단 메모</div>
              <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.6] text-ink">{d.memo}</p>
            </div>
          )}

          <p className="rounded-control bg-surface px-3.5 py-2.5 text-[13px] text-dim">
            이 지원서를 연 기록이 처리 기록에 남았어요. 사진을 열면 한 줄 더 남아요.
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink"
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
