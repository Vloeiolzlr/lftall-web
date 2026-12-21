"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { orgAreaLabel } from "@/lib/orgs";
import { applicantSummary } from "@/lib/applications";
import { useEffect, useState } from "react";
import { JobPosting } from "@/lib/types";
import { ddayLabel } from "@/lib/postings";
import { OrgSummary, setPostingClosed } from "@/lib/api";
import { Toast } from "@/components/ui/Dialog";
import { EntityAvatar } from "@/components/EntityAvatar";
import { readSession } from "@/lib/session";
import { copyApplyLink } from "@/lib/apply-link";
import type { Locale } from "@/i18n/config";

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
  const t = useTranslations("orgPostings");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const num = locale === "en" ? "en-US" : "ko-KR";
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
    { label: t("stat.open"), value: String(openList.length), danger: false },
    { label: t("stat.urgent"), value: String(urgent.length), danger: urgent.length > 0 },
    { label: t("stat.closed"), value: String(closedList.length), danger: false },
    {
      label: t("stat.views"),
      value: postings.reduce((n, p) => n + p.views, 0).toLocaleString(num),
      danger: false,
    },
  ];

  const tabs: { value: Tab; label: string; count: number }[] = [
    { value: "OPEN", label: t("tab.OPEN"), count: openList.length },
    { value: "CLOSED", label: t("tab.CLOSED"), count: closedList.length },
    { value: "ALL", label: t("tab.ALL"), count: postings.length },
  ];

  const [toast, setToast] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const say = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2200);
  };

  async function applyClose() {
    if (!target || closing) return;
    setClosing(true);
    try {
      await setPostingClosed(readSession()?.accessToken ?? null, target.postingId, !targetClosed);
    } catch {
      // 창은 그대로 두고 다시 누를 수 있게 합니다
      say(targetClosed ? t("toast.reopenFailed") : t("toast.closeFailed"));
      setClosing(false);
      return;
    }
    setClosedIds((prev) =>
      targetClosed ? prev.filter((x) => x !== target.postingId) : [...prev, target.postingId]
    );
    setConfirm(null);
    setClosing(false);
    say(targetClosed ? t("toast.reopened") : t("toast.closed"));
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
          <div className="flex flex-wrap items-center gap-2.5">
            <EntityAvatar className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface text-[13px] font-semibold text-dim shadow-card dark:shadow-card-dark" src={org.logoUrl} game={org.gameTitles?.[0]} fallback={org.name.slice(0, 3).toUpperCase()} />
            <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{org.name}</h1>
            {org.verified && (
              <span className="rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                {t("verified")}
              </span>
            )}
          </div>
          <p className="mt-2 text-[15px] text-dim">
            {L(orgAreaLabel(org.region))} · {org.gameTitles.map((g) => L(g)).join(" · ")} · {t("postingCount", { n: postings.length })}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2.5 max-sm:w-full max-sm:[&>a]:flex-1 max-sm:[&>a]:justify-center">
          {!org.hidden && (
          <Link
            href="/postings/new"
            className="inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
          >
            {t("newPosting")}
          </Link>
          )}
          <Link
            href="/me/org/edit"
            className="inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
          >
            {t("editOrg")}
          </Link>
        </div>
      </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">

      {/* 운영팀이 숨긴 구단 — 구단 · 공고가 남에게 안 보이고 새 공고를 못 올려요 (#184, lftall-api #193) */}
      {org.hidden && (
        <section role="alert" className="mb-6 rounded-card border border-danger bg-surface p-5 shadow-card dark:shadow-card-dark">
          <h2 className="text-[17px] font-bold tracking-tight text-danger">{t("hidden.title")}</h2>
          {org.hiddenReason && (
            <p className="mt-2 text-[15px] leading-relaxed text-ink">
              {t("hidden.reason", { reason: org.hiddenReason })}
            </p>
          )}
          <p className="mt-1.5 text-[15px] leading-relaxed text-dim">
            {t.rich("hidden.body", {
              link: (chunks) => (
                <a href="mailto:contact@lftall.com" className="font-semibold text-accent underline underline-offset-2">
                  {chunks}
                </a>
              ),
            })}
          </p>
        </section>
      )}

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
          {tabs.map((tb) => {
            const active = tab === tb.value;
            return (
              <button
                key={tb.value}
                type="button"
                onClick={() => {
                  setTab(tb.value);
                  setMenu(null);
                }}
                className={`relative -mb-px inline-flex items-center gap-2 pb-3 text-[17px] tracking-tight transition-colors duration-200 ease-lfall ${
                  active ? "font-bold text-accent" : "font-medium text-dim"
                }`}
              >
                {tb.label}
                <span
                  className={`tabular rounded-badge px-1.5 py-0.5 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                    active ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                  }`}
                >
                  {tb.count}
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
                        {t("closedBadge")}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                        pro ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                      }`}
                    >
                      {L(pro ? "프로" : "아마추어")}
                    </span>
                    <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                      {L(p.gameTitle)}
                    </span>
                    <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                      {L(p.position)}
                    </span>
                    <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                      {L(p.employmentType)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-none items-center gap-5 max-sm:flex-1 max-sm:justify-between max-sm:gap-3">
                  <Link
                    href={`/me/org/postings/${p.postingId}/applicants`}
                    className="-mx-2 -my-1 block min-w-12 rounded-control sm:min-w-16 px-2 py-1 text-right transition-colors duration-200 ease-lfall hover:bg-accent-soft"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      {applicantsOf(p).hasNew && <span className="block h-1.5 w-1.5 rounded-full bg-accent-fill" aria-label={t("newApplicant")} />}
                      <span className="tabular text-[17px] font-bold text-accent">{applicantsOf(p).count}</span>
                    </div>
                    <div className="mt-0.5 text-[13px] text-dim">{t("applicants")}</div>
                  </Link>
                  <div className="min-w-12 text-right sm:min-w-16">
                    <div className="tabular text-[17px] font-bold text-ink">
                      {p.views.toLocaleString(num)}
                    </div>
                    <div className="mt-0.5 text-[13px] text-dim">{t("views")}</div>
                  </div>
                  <div className="min-w-[92px] text-right">
                    <span
                      className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${ddayClass[d.tone]}`}
                    >
                      {L(d.label)}
                    </span>
                    <div className="tabular mt-1.5 text-[13px] text-dim">
                      {p.deadline ? t("deadlineOn", { date: p.deadline }) : "#OPEN"}
                    </div>
                  </div>
                </div>

                <div className="relative flex-none self-center">
                  <button
                    type="button"
                    onClick={() => setMenu(open ? null : p.postingId)}
                    aria-label={t("manage")}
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
                      <button
                        type="button"
                        onClick={async () => {
                          setMenu(null);
                          say((await copyApplyLink(p.postingId, locale)) ? t("toast.linkCopied") : t("toast.linkFailed"));
                        }}
                        className="flex h-9 w-full items-center rounded-control px-2.5 text-left text-[15px] font-medium text-ink hover:bg-surface-2"
                      >
                        {t("menu.applyLink")}
                      </button>
                      <Link
                        href={`/postings/${p.postingId}/edit`}
                        className="flex h-9 items-center rounded-control px-2.5 text-[15px] font-medium text-ink hover:bg-surface-2"
                      >
                        {t("menu.edit")}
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
                        {closed ? t("menu.reopen") : t("menu.close")}
                      </button>
                      <Link
                        href={`/postings/new?from=${p.postingId}`}
                        className="flex h-9 items-center rounded-control px-2.5 text-[15px] font-medium text-ink hover:bg-surface-2"
                      >
                        {t("menu.copy")}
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
            {tab === "CLOSED" ? t("empty.closedTitle") : t("empty.title")}
          </h2>
          <p className="mx-auto mt-2 max-w-[44ch] text-[15px] leading-relaxed text-dim">
            {tab === "CLOSED" ? t("empty.closedBody") : t("empty.body")}
          </p>
          {!org.hidden && (
          <Link
            href="/postings/new"
            className="mt-6 inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink"
          >
            {t("newPosting")}
          </Link>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-start gap-2.5 rounded-card border border-hair bg-surface px-[18px] py-4">
        <span className="flex-none rounded-badge border border-hair bg-surface-2 px-2 py-[3px] text-[13px] font-semibold text-dim">
          P2
        </span>
        <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-dim">
          {t("hint")}
        </span>
      </div>

      {target && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-4 py-6">
          <div className="fixed inset-0" onClick={() => setConfirm(null)} />
          <div className="relative w-full max-w-[420px] rounded-card border border-hair bg-bg p-6 shadow-[0_24px_64px_rgba(16,16,16,.28)]">
            <h2 className="text-[17px] font-extrabold tracking-tight text-ink">
              {targetClosed ? t("confirm.reopenTitle") : t("confirm.closeTitle")}
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-dim">
              {targetClosed
                ? t("confirm.reopenBody", { title: target.title })
                : t("confirm.closeBody", { title: target.title })}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={applyClose}
                className={`inline-flex h-[42px] items-center rounded-control px-[18px] text-[15px] font-bold ${
                  targetClosed ? "bg-accent-fill text-accent-fill-ink" : "bg-danger text-white"
                }`}
              >
                {closing ? t("confirm.working") : targetClosed ? t("menu.reopen") : t("menu.close")}
              </button>
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="inline-flex h-[42px] items-center rounded-control border border-hair px-[18px] text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
              >
                {t("confirm.cancel")}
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
