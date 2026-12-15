"use client";

import { orgAreaLabel, orgTierLabel } from "@/lib/orgs";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { JobPosting, OrgProfile } from "@/lib/types";
import { ddayLabel } from "@/lib/postings";
import { glow } from "@/lib/home";
import { PageEntrance } from "@/components/PageEntrance";
import { EntityAvatar } from "@/components/EntityAvatar";
import { ReportButton } from "@/components/ReportButton";
import { LinkText } from "@/components/LinkText";
import { RichText } from "@/components/RichText";
import { TranslationNote } from "@/components/TranslationNote";
import { overlay } from "@/lib/translation";
import { CONTACT_EMAIL } from "@/lib/site";

/** 보는 사람 — 비로그인 · 로그인한 다른 사람 · 구단 본인 */
export type OrgViewer = "GUEST" | "MEMBER" | "OWNER";
type DemoView = OrgViewer;

const DEMO_VIEWS: { value: DemoView; label: string }[] = [
  { value: "GUEST", label: "비로그인" },
  { value: "MEMBER", label: "로그인 사용자" },
  { value: "OWNER", label: "구단 본인" },
];

// 탭 이름은 messages "org" 의 tabOPEN · tabCLOSED · tabALL
const STATUS_TABS = [{ value: "OPEN" }, { value: "CLOSED" }, { value: "ALL" }] as const;

type StatusTab = (typeof STATUS_TABS)[number]["value"];

const plainTag =
  "inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim";

export function OrgProfileView({
  org: rawOrg,
  postings: rawPostings,
  isOwner: initialOwner = false,
  viewer,
}: {
  org: OrgProfile;
  postings: JobPosting[];
  /** 세션의 orgId 가 일치하면 true — 넘기면 데모 스위치를 제거하세요 */
  isOwner?: boolean;
  /** 서버 모드: 화면(page.tsx)이 판정한 보는 사람 — 있으면 데모 스위치를 숨기고 이 값으로 그립니다 */
  viewer?: OrgViewer;
}) {
  // 문구는 messages/*.json 의 "org" (L-2a 영어 버전, #135). 목업 데모 스위치 문구는 한국어 그대로
  const t = useTranslations("org");
  const L = useLabel();
  const locale = useLocale() as Locale;
  // 영어 화면이면 구단 소개 · 공고 제목을 AI 번역본으로 (#194). 서버 모드는 api 가 이미 바꿔서 오고, 목업은 여기서 바꿔요
  const org = locale === "en" ? overlay(rawOrg) : rawOrg;
  const postings = locale === "en" ? rawPostings.map(overlay) : rawPostings;
  // 데모 스위치 — 목업에서만. 서버 모드는 viewer 로 고정
  const [demoState, setDemoView] = useState<DemoView>(initialOwner ? "OWNER" : "MEMBER");
  const demoView = viewer ?? demoState;
  const [tab, setTab] = useState<StatusTab>("OPEN");

  const guest = demoView === "GUEST";
  const owner = demoView === "OWNER";

  const open = postings.filter((p) => p.status !== "CLOSED");
  const closed = postings.filter((p) => p.status === "CLOSED");
  const rows = tab === "OPEN" ? open : tab === "CLOSED" ? closed : postings;
  const counts = { OPEN: open.length, CLOSED: closed.length, ALL: postings.length };

  // 탭마다 다른 keyframes 이름이 걸려야 등장 애니메이션이 다시 재생됩니다
  const rowAnim = { OPEN: "lf-in-a", CLOSED: "lf-in-b", ALL: "lf-in-c" }[tab];

  const facts = [
    { label: t("founded"), value: L(org.founded) },
    { label: t("league"), value: L(orgTierLabel(org.league)) },
    { label: t("region"), value: L(orgAreaLabel(org.region)) },
    { label: t("roster"), value: t("rosterValue", { roster: org.rosterSize, staff: org.staffSize }) },
  ];

  return (
    <>
      {!viewer && (
      <div className="border-b border-hair bg-surface">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <span className="text-[13px] text-dim">데모 · 보는 사람</span>
          <div className="flex gap-1 rounded-control bg-surface-2 p-1">
            {DEMO_VIEWS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setDemoView(o.value)}
                className={`h-[30px] whitespace-nowrap rounded-control px-3 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                  demoView === o.value ? "bg-bg text-ink" : "text-dim"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <span className="text-sm text-dim">
            {guest
              ? "비로그인 상태 — 구단 정보는 열리지만 연락처는 가려집니다."
              : owner
                ? "구단 본인이 볼 때 — 관리·등록 버튼이 노출됩니다."
                : "로그인한 선수·스태프가 볼 때 — 연락 채널이 노출됩니다."}
          </span>
        </div>
      </div>
      )}

      {/* 상단 띠 · 사이드 카드가 들어올 때 차례로 등장합니다 */}
      <PageEntrance />

      {/* 상단 띠 — accent 글로우 위에 경로 · 로고 · 구단명 · 소개 · 태그 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={glow("40% 120% at 8% 0%", "35% 100% at 92% 100%")}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-5 sm:px-6 sm:pb-9 sm:pt-6">
          <nav data-enter="0" className="mb-6 flex items-center gap-2 text-[13px] text-dim">
            <Link href="/orgs" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
              {t("crumbOrgs")}
            </Link>
            <span>›</span>
            <span className="text-ink">{org.name}</span>
          </nav>

          <div className="flex flex-wrap items-start gap-4 sm:gap-6">
            <EntityAvatar data-enter-pop="1" className="tabular flex h-20 w-20 flex-none items-center justify-center rounded-card border border-hair bg-surface text-[20px] sm:h-28 sm:w-28 sm:text-[26px] font-bold text-dim shadow-card dark:shadow-card-dark" src={org.logoUrl} game={org.gameTitle} fallback={org.name.slice(0, 3).toUpperCase()} />

            <div className="min-w-0 flex-[1_1_440px]">
              <div data-enter="1.5" className="flex flex-wrap items-center gap-2">
                <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{org.name}</h1>
                {org.verified && (
                  <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                    {t("verified")}
                  </span>
                )}
              </div>
              <div data-enter-group="3.5" className="mt-3.5 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center rounded-badge border border-transparent bg-accent-fill px-2.5 py-1 text-[13px] font-semibold text-accent-fill-ink">
                  {L(orgTierLabel(org.league))}
                </span>
                {/* 종목 전부 같은 배지로 (#105) — 예전 응답은 gameTitle 하나 */}
                {(org.gameTitles?.length ? org.gameTitles : [org.gameTitle]).map((g) => (
                  <span key={g} className="inline-flex items-center rounded-badge border border-transparent bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                    {L(g)}
                  </span>
                ))}
                {[org.league, org.region].map((label) => (
                  <span key={label} className={plainTag}>
                    {L(label === org.league ? orgTierLabel(label) : orgAreaLabel(label))}
                  </span>
                ))}
              </div>
            </div>

            <div data-enter-right="5" className="grid w-full gap-2 sm:w-auto sm:min-w-[200px]">
              {owner ? (
                <>
                  <Link
                    href="/me/org"
                    className="inline-flex h-11 items-center justify-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  >
                    {t("manage")}
                  </Link>
                  <Link
                    href="/postings/new"
                    className="inline-flex h-11 items-center justify-center rounded-control border border-hair bg-bg px-[18px] text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  >
                    {t("newPosting")}
                  </Link>
                </>
              ) : (
                <a
                  href="#openings"
                  className="inline-flex h-11 items-center justify-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  style={{
                    boxShadow:
                      "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)",
                  }}
                >
                  {t("openCount", { count: open.length })}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-6 sm:pt-7">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,336px)]">
          <div className="grid min-w-0 gap-5">
            <section
              id="openings"
              className="overflow-hidden rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark"
            >
              <div className="flex flex-wrap items-center gap-3 border-b border-hair px-5 py-[18px]">
                <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("postingsTitle")}</h2>
                <div className="ml-auto flex gap-1 rounded-control bg-surface-2 p-1">
                  {STATUS_TABS.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setTab(s.value)}
                      className={`inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-control px-3 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                        tab === s.value ? "bg-bg text-ink" : "text-dim"
                      }`}
                    >
                      {t(`tab${s.value}`)}
                      <span className="tabular text-[13px] opacity-70">{counts[s.value]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {rows.length > 0 ? (
                rows.map((p, i) => {
                  const dday = ddayLabel(p);
                  const isClosed = p.status === "CLOSED";
                  return (
                    <Link
                      key={p.postingId}
                      href={`/postings/${p.postingId}`}
                      style={{
                        animation: `${rowAnim} .3s cubic-bezier(0.4,0,0.2,1) both`,
                        animationDelay: `${Math.min(i, 8) * 28}ms`,
                      }}
                      className={`flex gap-3.5 px-5 py-4 transition-[background-color] duration-200 ease-lfall last:border-b-0 hover:bg-surface-2 ${
                        i === rows.length - 1 ? "" : "border-b border-hair"
                      } ${isClosed ? "bg-surface-2" : ""}`}
                    >
                      <div className="min-w-0 flex-1">
                        <strong
                          className={`mb-1.5 block truncate text-[17px] font-bold ${
                            isClosed ? "text-dim" : "text-ink"
                          }`}
                        >
                          {p.title}
                        </strong>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center rounded-badge border border-transparent bg-accent-fill px-2.5 py-1 text-[13px] font-semibold text-accent-fill-ink">
                            {L(p.level === "PRO" ? "프로" : "아마추어")}
                          </span>
                          {[p.position, p.employmentType, p.region].map((label) => (
                            <span key={label} className={plainTag}>
                              {L(label)}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-none flex-col items-end gap-2 text-right">
                        <span
                          className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                            dday.tone === "urgent"
                              ? "bg-danger-soft text-danger"
                              : "border border-hair bg-surface-2 text-dim"
                          }`}
                        >
                          {L(dday.label)}
                        </span>
                        <span className="tabular text-[13px] text-dim">
                          {p.deadline ? t("closesOn", { date: p.deadline }) : "#OPEN"}
                        </span>
                      </div>
                    </Link>
                  );
                })
              ) : (
                <div className="px-5 py-10 text-center sm:px-6 sm:py-12">
                  <div className="text-[17px] font-bold text-ink">
                    {tab === "CLOSED" ? t("emptyClosed") : t("emptyOpen")}
                  </div>
                  <p className="mx-auto mt-2 max-w-[360px] text-[15px] leading-relaxed text-dim">
                    {tab === "CLOSED" ? t("emptyClosedHint") : t("emptyOpenHint")}
                  </p>
                </div>
              )}
            </section>

            {/* 구단 소개 = 등록 폼의 intro. sections 는 입력 화면이 없어 보통 비어 있음 — 둘 다 없으면 카드 숨김 */}
            {(org.intro?.trim() || org.sections.length > 0) && (
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="mb-3.5 text-[17px] font-bold tracking-tight text-ink">{t("introTitle")}</h2>
              <TranslationNote value={org} className="-mt-1.5 mb-3.5" />
              {org.intro?.trim() && (
                <RichText
                  text={org.intro}
                  className="mb-[18px] text-[15px] leading-[1.75] text-dim last:mb-0 [text-wrap:pretty]"
                />
              )}
              {org.sections.map((sec) => (
                <div key={sec.heading} className="mb-[18px] last:mb-0">
                  <h3 className="mb-2 text-[15px] font-bold text-ink">{sec.heading}</h3>
                  {sec.items ? (
                    <div className="grid gap-1.5">
                      {sec.items.map((it) => (
                        <div key={it} className="flex items-baseline gap-2">
                          <span className="mt-[7px] h-[5px] w-[5px] flex-none rounded-full bg-dim" />
                          <span className="text-[15px] leading-[1.65] text-dim">{it}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="m-0 text-[15px] leading-[1.75] text-dim [text-wrap:pretty]">
                      <LinkText text={sec.body ?? ""} />
                    </p>
                  )}
                </div>
              ))}
            </section>
            )}
          </div>

          <aside data-enter-rise="6" className="grid min-w-0 gap-4 lg:sticky lg:top-[88px]">
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
              <h2 className="mb-3.5 text-[17px] font-bold text-ink">{t("factsTitle")}</h2>
              <div className="grid gap-3">
                {facts.map((f) => (
                  <div key={f.label} className="flex items-baseline gap-3">
                    <span className="w-[76px] flex-none text-[13px] text-dim">{f.label}</span>
                    <span className="tabular flex-1 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {org.managed ? (
              // 대신 만든 구단 (lftall-api #110) — 연락처 없이 공개 링크만, 지원은 공고마다 "지원하러 가기"
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="text-[17px] font-bold text-ink">{t("managedTitle")}</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-dim [text-wrap:pretty]">
                  {t("managedBody")}{" "}
                  {org.links.length > 0 ? t("managedAskLinks") : t("managedAskEmail", { email: CONTACT_EMAIL })}
                </p>
              </section>
            ) : guest ? (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="text-[17px] font-bold text-ink">{t("contactTitle")}</h2>
                <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim">
                  {t("contactGuest")}
                </p>
                <div className="grid gap-2.5">
                  <div className="grid gap-2 rounded-control border border-hair bg-surface-2 p-3.5">
                    <div className="flex items-center gap-2">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                        className="flex-none text-dim"
                      >
                        <rect x="4" y="11" width="16" height="10" rx="2" />
                        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                      </svg>
                      <span className="text-[15px] font-bold text-ink">{t("contactHidden")}</span>
                    </div>
                    <div className="text-sm leading-snug text-dim">
                      {t("hiddenWhy")}
                    </div>
                  </div>
                  <Link
                    href={`/login?next=${encodeURIComponent(localePath(`/orgs/${org.orgId}`, locale))}`}
                    rel="nofollow" // 검색 봇이 /login?next=… 주소를 모으지 않게 (#172)
                    className="flex items-center justify-center rounded-control bg-accent-fill px-3.5 py-3 text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  >
                    {t("loginToSee")}
                  </Link>
                </div>
              </section>
            ) : (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="text-[17px] font-bold text-ink">{t("contactTitle")}</h2>
                <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim">
                  {t("contactMember")}
                </p>
                <div className="grid gap-2.5">
                  {org.discord && (
                    <div className="rounded-control border border-hair px-3.5 py-3">
                      <div className="text-[13px] text-dim">{t("discord")}</div>
                      <div className="tabular mt-1 text-[15px] font-semibold text-ink">{org.discord}</div>
                    </div>
                  )}
                  {org.email && (
                    <div className="rounded-control border border-hair px-3.5 py-3">
                      <div className="text-[13px] text-dim">{t("email")}</div>
                      <div className="tabular mt-1 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">
                        {org.email}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {org.links.length > 0 && (
              <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
                <h2 className="mb-3 text-[17px] font-bold text-ink">{t("channels")}</h2>
                <div className="grid gap-2">
                  {org.links.map((l) => (
                    <a
                      key={l.kind}
                      href={l.url ?? "#"}
                      target={l.url ? "_blank" : undefined}
                      rel={l.url ? "noreferrer" : undefined}
                      className="flex items-center gap-2 rounded-control border border-hair px-3 py-2.5 text-ink no-underline transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                    >
                      <span className="w-[60px] flex-none text-[13px] text-dim">{L(l.kind)}</span>
                      <span className="flex-1 truncate text-[15px] font-semibold">{l.label}</span>
                      <span className="flex-none text-[13px] text-dim">↗</span>
                    </a>
                  ))}
                </div>
              </section>
            )}
            {!owner && <ReportButton kind="구단" targetId={org.orgId} targetLabel={org.name} />}
          </aside>
        </div>
      </main>
    </>
  );
}
