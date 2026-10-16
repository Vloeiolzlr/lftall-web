"use client";

import Link from "next/link";
import { applicantSummary } from "@/lib/applications";
import { useEffect, useState } from "react";
import { JobPosting } from "@/lib/types";
import { ddayLabel } from "@/lib/postings";
import { OrgSummary, setPostingClosed } from "@/lib/api";
import { Toast } from "@/components/ui/Dialog";
import { EntityAvatar } from "@/components/EntityAvatar";
import { readSession } from "@/lib/session";

type Tab = "OPEN" | "CLOSED" | "ALL";
/** GET /api/orgs/me/postings — 조회수 · 지원 집계(취소 제외 수 · 24시간 안 새 지원)가 붙어 옵니다. 목업은 집계가 없어 mockApplications 로 셉니다 */
export type MyPosting = JobPosting & { views: number; applicantCount?: number; hasNewApplicants?: boolean };

export const applicantsOf = (p: MyPosting) =>
  p.applicantCount === undefined ? applicantSummary(p.postingId) : { count: p.applicantCount, hasNew: !!p.hasNewApplicants };

const ddayClass = {
  urgent: "bg-danger-soft text-danger",
  closed: "border border-hair bg-surface-2 text-dim",
  neutral: "border border-hair bg-surface-2 text-dim",
} as const;

export function OrgPostingsBoard({ org, postings }: { org: OrgSummary; postings: MyPosting[] }) {
  const [tab, setTab] = useState<Tab>("OPEN");
  const [menu, setMenu] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [closedIds, setClosedIds] = useState<string[]>(
    postings.filter((p) => p.status === "CLOSED").map((p) => p.postingId)
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirm) setConfirm(null);
      else if (menu) setMenu(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirm, menu]);

  const isClosed = (p: MyPosting) => closedIds.includes(p.postingId);
  const withStatus = (p: MyPosting): JobPosting => ({ ...p, status: isClosed(p) ? "CLOSED" : "OPEN" });

  const openList = postings.filter((p) => !isClosed(p));
  const closedList = postings.filter((p) => isClosed(p));
  const urgent = openList.filter((p) => ddayLabel(withStatus(p)).tone === "urgent");
  const rows = tab === "OPEN" ? openList : tab === "CLOSED" ? closedList : postings;

  const rowAnim = { OPEN: "lf-in-a", CLOSED: "lf-in-b", ALL: "lf-in-c" }[tab];

  const target = confirm ? postings.find((p) => p.postingId === confirm) : null;
  const targetClosed = target ? isClosed(target) : false;

  const stats = [
    { label: "모집 중", value: String(openList.length), danger: false },
    { label: "마감 임박 (7일 내)", value: String(urgent.length), danger: urgent.length > 0 },
    { label: "마감", value: String(closedList.length), danger: false },
    {
      label: "누적 조회수",
      value: postings.reduce((n, p) => n + p.views, 0).toLocaleString("ko-KR"),
      danger: false,
    },
  ];

  const tabs: { value: Tab; label: string; count: number }[] = [
    { value: "OPEN", label: "모집 중", count: openList.length },
    { value: "CLOSED", label: "마감", count: closedList.length },
    { value: "ALL", label: "전체", count: postings.length },
  ];

  const [toast, setToast] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const say = (t: string) => {
    setToast(t);
    window.setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 2200);
  };

  async function applyClose() {
    if (!target || closing) return;
    setClosing(true);
    try {
      await setPostingClosed(readSession()?.accessToken ?? null, target.postingId, !targetClosed);
    } catch {
      // 창은 그대로 두고 다시 누를 수 있게 합니다
      say(targetClosed ? "다시 모집하지 못했어요. 잠시 후 다시 시도해 주세요" : "마감하지 못했어요. 잠시 후 다시 시도해 주세요");
      setClosing(false);
      return;
    }
    setClosedIds((prev) =>
      targetClosed ? prev.filter((x) => x !== target.postingId) : [...prev, target.postingId]
    );
    setConfirm(null);
    setClosing(false);
    say(targetClosed ? "다시 모집을 시작했어요" : "공고를 마감했어요 · 새 지원을 받지 않아요");
  }

  return (
    <>
      {menu && <div className="fixed inset-0 z-20" onClick={() => setMenu(null)} />}

      {/* 제목 띠 — 입력·관리 화면이라 옅은 글로우 · 낮은 높이 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(40% 120% at 8% 0%, color-mix(in srgb, var(--accent-fill) 18%, transparent), transparent 70%), radial-gradient(35% 100% at 92% 100%, color-mix(in srgb, var(--accent-fill) 10%, transparent), transparent 70%)",
          }}
        />
      <div className="relative mx-auto flex w-full max-w-[1280px] flex-wrap items-end gap-4 px-4 pb-7 pt-8 sm:px-6">
        <div className="min-w-0">
          <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
            ORG 권한
          </span>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <EntityAvatar className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface text-[13px] font-semibold text-dim shadow-card dark:shadow-card-dark" src={org.logoUrl} game={org.gameTitles?.[0]} fallback={org.name.slice(0, 3).toUpperCase()} />
            <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{org.name}</h1>
            {org.verified && (
              <span className="rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                인증 구단
              </span>
            )}
          </div>
          <p className="mt-2 text-[15px] text-dim">
            {org.region} · {org.gameTitles.join(" · ")} · 공고 {postings.length}건
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2.5 max-sm:w-full max-sm:[&>a]:flex-1 max-sm:[&>a]:justify-center">
          <Link
            href="/postings/new"
            className="inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
          >
            공고 등록
          </Link>
          <Link
            href="/me/org/edit"
            className="inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
          >
            구단 정보 수정
          </Link>
        </div>
      </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">

      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark"
          >
            <div
              className={`tabular text-[26px] font-bold tracking-tight ${s.danger ? "text-danger" : "text-ink"}`}
            >
              {s.value}
            </div>
            <div className="mt-1 text-[13px] text-dim">{s.label}</div>
          </div>
        ))}
      </section>

      <div className="mb-4 border-b border-hair">
        <div className="flex flex-wrap gap-6">
          {tabs.map((t) => {
            const active = tab === t.value;
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => {
                  setTab(t.value);
                  setMenu(null);
                }}
                className={`relative -mb-px inline-flex items-center gap-2 pb-3 text-[17px] tracking-tight transition-colors duration-200 ease-lfall ${
                  active ? "font-bold text-accent" : "font-medium text-dim"
                }`}
              >
                {t.label}
                <span
                  className={`tabular rounded-badge px-1.5 py-0.5 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                    active ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                  }`}
                >
                  {t.count}
                </span>
                {/* 밑줄이 좌→우로 늘어납니다 */}
                <span
                  className="absolute -bottom-px left-0 right-0 h-0.5 origin-left bg-accent-fill transition-transform duration-300 ease-lfall"
                  style={{ transform: active ? "scaleX(1)" : "scaleX(0)" }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {rows.length > 0 ? (
        // overflow-hidden 을 쓰면 ⋯ 메뉴가 잘리므로 모서리는 첫/마지막 행에서 처리합니다.
        <div className="rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark">
          {rows.map((p, i) => {
            const closed = isClosed(p);
            const d = ddayLabel(withStatus(p));
            const open = menu === p.postingId;
            const pro = p.level === "PRO";
            const last = i === rows.length - 1;
            const dropUp = i >= rows.length - 2;
            return (
              <div
                key={p.postingId}
                style={{
                  animation: `${rowAnim} .3s cubic-bezier(0.4,0,0.2,1) both`,
                  animationDelay: `${Math.min(i, 8) * 28}ms`,
                  // 등장 애니메이션 때문에 행마다 쌓임 순서가 따로 생겨, 메뉴(z-30)가 바깥 닫기 막(z-20) 아래로 깔립니다.
                  // 메뉴가 열린 행만 막 위로 올려 메뉴를 누를 수 있게 합니다.
                  ...(open ? { position: "relative" as const, zIndex: 30 } : {}),
                }}
                className={`flex flex-wrap gap-3.5 p-4 ${last ? "" : "border-b border-hair"} ${
                  closed ? "bg-surface-2" : ""
                } ${rows.length === 1 ? "rounded-card" : i === 0 ? "rounded-t-card" : last ? "rounded-b-card" : ""}`}
              >
                <div className="min-w-[220px] flex-1">
                  <div className="mb-1.5 flex items-center gap-2">
                    <Link
                      href={`/postings/${p.postingId}`}
                      className={`truncate text-[17px] font-bold ${closed ? "text-dim" : "text-ink"}`}
                    >
                      {p.title}
                    </Link>
                    {closed && (
                      <span className="flex-none rounded-badge border border-hair bg-surface-2 px-[7px] py-0.5 text-[13px] font-semibold text-dim">
                        마감
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                        pro ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                      }`}
                    >
                      {pro ? "프로" : "아마추어"}
                    </span>
                    <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                      {p.gameTitle}
                    </span>
                    <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                      {p.position}
                    </span>
                    <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                      {p.employmentType}
                    </span>
                  </div>
                </div>

                <div className="flex flex-none items-center gap-5 max-sm:flex-1 max-sm:justify-between max-sm:gap-3">
                  <Link
                    href={`/me/org/postings/${p.postingId}/applicants`}
                    className="-mx-2 -my-1 block min-w-12 rounded-control sm:min-w-16 px-2 py-1 text-right transition-colors duration-200 ease-lfall hover:bg-accent-soft"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      {applicantsOf(p).hasNew && <span className="block h-1.5 w-1.5 rounded-full bg-accent-fill" aria-label="새 지원" />}
                      <span className="tabular text-[17px] font-bold text-accent">{applicantsOf(p).count}</span>
                    </div>
                    <div className="mt-0.5 text-[13px] text-dim">지원자</div>
                  </Link>
                  <div className="min-w-12 text-right sm:min-w-16">
                    <div className="tabular text-[17px] font-bold text-ink">
                      {p.views.toLocaleString("ko-KR")}
                    </div>
                    <div className="mt-0.5 text-[13px] text-dim">조회수</div>
                  </div>
                  <div className="min-w-[92px] text-right">
                    <span
                      className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${ddayClass[d.tone]}`}
                    >
                      {d.label}
                    </span>
                    <div className="tabular mt-1.5 text-[13px] text-dim">
                      {p.deadline ? `${p.deadline} 마감` : "#OPEN"}
                    </div>
                  </div>
                </div>

                <div className="relative flex-none self-center">
                  <button
                    type="button"
                    onClick={() => setMenu(open ? null : p.postingId)}
                    aria-label="공고 관리"
                    className={`flex h-[38px] w-[38px] items-center justify-center rounded-control border text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
                      open ? "border-accent-fill" : "border-hair"
                    }`}
                  >
                    ⋯
                  </button>
                  {open && (
                    <div
                      className={`absolute right-0 z-30 w-[184px] rounded-card border border-hair bg-bg p-1.5 shadow-[0_12px_28px_rgba(16,16,16,.14)] ${
                        dropUp ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]"
                      }`}
                    >
                      <Link
                        href={`/postings/${p.postingId}/edit`}
                        className="flex h-9 items-center rounded-control px-2.5 text-[15px] font-medium text-ink hover:bg-surface-2"
                      >
                        공고 수정
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirm(p.postingId);
                          setMenu(null);
                        }}
                        className={`flex h-9 w-full items-center rounded-control px-2.5 text-left text-[15px] font-medium hover:bg-surface-2 ${
                          closed ? "text-accent" : "text-danger"
                        }`}
                      >
                        {closed ? "다시 모집하기" : "마감 처리"}
                      </button>
                      <Link
                        href={`/postings/new?from=${p.postingId}`}
                        className="flex h-9 items-center rounded-control px-2.5 text-[15px] font-medium text-ink hover:bg-surface-2"
                      >
                        복제해서 새 공고
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-card border border-hair bg-surface p-14 text-center shadow-card dark:shadow-card-dark">
          <span className="tabular inline-flex rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
            0 POSTINGS
          </span>
          <h2 className="mt-4 text-[21px] font-bold text-ink">
            {tab === "CLOSED" ? "마감한 공고가 없습니다" : "등록한 공고가 없습니다"}
          </h2>
          <p className="mx-auto mt-2 max-w-[44ch] text-[15px] leading-relaxed text-dim">
            {tab === "CLOSED"
              ? "모집을 마친 공고는 여기에 모입니다. 마감한 공고도 복제해서 다시 올릴 수 있습니다."
              : "첫 공고를 올리면 조건에 맞는 선수에게 노출됩니다. 게임과 포지션을 명시하면 더 정확히 걸립니다."}
          </p>
          <Link
            href="/postings/new"
            className="mt-6 inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink"
          >
            공고 등록
          </Link>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-start gap-2.5 rounded-card border border-hair bg-surface px-[18px] py-4">
        <span className="flex-none rounded-badge border border-hair bg-surface-2 px-2 py-[3px] text-[13px] font-semibold text-dim">
          P2
        </span>
        <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-dim">
          지원자 숫자를 누르면 지원자 목록이 열려요. 합격 · 보류 · 불합격을 정하고 구단만 보는 메모를 남길 수 있어요.
        </span>
      </div>

      {target && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-4 py-6">
          <div className="fixed inset-0" onClick={() => setConfirm(null)} />
          <div className="relative w-full max-w-[420px] rounded-card border border-hair bg-bg p-6 shadow-[0_24px_64px_rgba(16,16,16,.28)]">
            <h2 className="text-[17px] font-extrabold tracking-tight text-ink">
              {targetClosed ? "다시 모집할까요?" : "이 공고를 마감할까요?"}
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-dim">
              {targetClosed
                ? `“${target.title}” 공고를 다시 공개합니다. 마감일이 지난 공고는 마감일을 새로 지정해야 목록에 노출됩니다.`
                : `“${target.title}” 공고를 마감하면 공고 목록에서 내려가고 새 문의를 받지 않습니다. 언제든 다시 모집할 수 있습니다.`}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={applyClose}
                className={`inline-flex h-[42px] items-center rounded-control px-[18px] text-[15px] font-bold ${
                  targetClosed ? "bg-accent-fill text-accent-fill-ink" : "bg-danger text-white"
                }`}
              >
                {closing ? "처리 중…" : targetClosed ? "다시 모집하기" : "마감 처리"}
              </button>
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="inline-flex h-[42px] items-center rounded-control border border-hair px-[18px] text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}
      </main>
      <Toast text={toast} />
    </>
  );
}
