"use client";

import { useLocale, useTranslations } from "next-intl";
import { TranslationNote } from "@/components/TranslationNote";
import type { Locale } from "@/i18n/config";
import { formatFullDay } from "@/i18n/format";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { useEffect, useState } from "react";
import { cancelMyApplication, discordConnectUrl, getMyApplication, MyApplication, setPostingClosed } from "@/lib/api";
import { readSession } from "@/lib/session";
import { JobPosting, JobPostingDetail } from "@/lib/types";
import { dayOf, ddayLabel, EMPTY_FILTERS, postingPositions, TIERS, toQueryString } from "@/lib/postings";
import { glow } from "@/lib/home";
import { PageEntrance } from "@/components/PageEntrance";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ApplyCard, ExternalApplyCard } from "./ApplyCard";
import { Applicant, ApplyDialog } from "./ApplyDialog";
import { GuestApplyDialog } from "./GuestApplyDialog";
import { copyApplyLink } from "@/lib/apply-link";
import { mockPlayer } from "@/lib/mock-player";
import { ReportButton } from "@/components/ReportButton";
import { EntityAvatar } from "@/components/EntityAvatar";
import { LinkText } from "@/components/LinkText";
import { RichText } from "@/components/RichText";

// 지원하는 선수 — 실서비스: GET /api/me/profile + GET /api/me/settings(디스코드 연결 여부)
const DEMO_APPLICANT: Applicant = {
  playerId: mockPlayer.playerId,
  nickname: mockPlayer.nickname,
  gameTitle: mockPlayer.gameTitle,
  position: mockPlayer.position,
  currentTier: mockPlayer.currentTier,
  region: mockPlayer.region,
  level: mockPlayer.level,
  discord: mockPlayer.discord,
  email: "haewol.tank@gmail.com",
  discordLinked: true,
};

type DemoView = "GUEST" | "PLAYER" | "PLAYER_INCOMPLETE" | "OTHER_ORG" | "ORG";

/** 서버 모드에서 page.tsx 가 로그인 쿠키로 판정한 보는 사람. ORG = 이 공고를 올린 구단 */
export interface PostingViewer {
  view: DemoView;
  /** 선수일 때 — 지원 창에 보여 줄 내 프로필 · 연락처 */
  applicant?: Applicant;
  /** PLAYER_INCOMPLETE 일 때 비어 있는 프로필 항목 */
  missingFields?: string[];
}

const DEMO_VIEWS: { value: DemoView; label: string; note: string }[] = [
  { value: "GUEST", label: "비로그인", note: "지원하기를 누르면 로그인 안내 창이 뜹니다. 연락처는 가려집니다." },
  { value: "PLAYER", label: "선수", note: "프로필이 완성된 선수 — 바로 지원할 수 있습니다." },
  { value: "PLAYER_INCOMPLETE", label: "선수 · 프로필 미완성", note: "프로필에 빈 항목이 있는 선수 — 프로필 완성으로 안내합니다." },
  { value: "OTHER_ORG", label: "다른 구단", note: "다른 구단 계정 — 지원 버튼이 잠기고 연락처만 보입니다." },
  { value: "ORG", label: "구단(작성자)", note: "작성한 구단이 볼 때 — 수정·마감 처리가 노출됩니다." },
];

const ddayTone = { urgent: "danger", closed: "neutral", neutral: "neutral" } as const;

/** 지원자 시점 미리보기에서 고를 수 있는 보는 사람 */
type PreviewView = "PLAYER" | "GUEST";
const PREVIEW_VIEWS: { value: PreviewView; label: string; note: string }[] = [
  { value: "PLAYER", label: "선수", note: "예시 선수로 보여요. 지원 창을 열어 봐도 실제로 보내지지 않아요." },
  { value: "GUEST", label: "비로그인", note: "로그인하지 않은 사람에게 이렇게 보여요. 구단 연락처는 가려져요." },
];

/** 미리보기용 예시 선수 — 공고의 게임 · 첫 포지션 · 요구 티어에 맞춰 조건이 다 맞는 모습 */
function previewApplicant(posting: JobPostingDetail): Applicant {
  const tiers = (TIERS as Record<string, string[] | undefined>)[posting.gameTitle] ?? [];
  return {
    playerId: "preview",
    nickname: "예시 선수",
    gameTitle: posting.gameTitle,
    position: postingPositions(posting)[0] ?? posting.position,
    currentTier: posting.requiredTier ?? tiers[Math.floor(tiers.length / 2)] ?? "",
    region: posting.region,
    level: posting.level,
    discord: "example_player",
    email: "player@example.com",
    discordLinked: true,
  };
}

export function PostingDetail({
  posting,
  similar = [],
  isOwner: initialOwner = false,
  viewer,
  previewOnly,
  autoApply = false,
}: {
  posting: JobPostingDetail;
  /** 같은 게임·포지션의 다른 구단 공고 (page.tsx 에서 pickSimilar 로 고름) */
  similar?: JobPosting[];
  /** 서버에서 소유자 판정이 되면 이 prop 으로 넘기고 데모 스위치는 제거하세요 */
  isOwner?: boolean;
  /** 서버 모드에서 판정한 보는 사람 — 있으면 데모 스위치를 숨기고 이 값으로 고정합니다 */
  viewer?: PostingViewer;
  /** 작성 폼의 「지원자 화면 미리보기」 창 — 처음부터 미리보기로 열고, 띠의 닫기 버튼이 onClose 를 불러요 */
  previewOnly?: { onClose: () => void };
  /** 지원 링크(/postings/{id}/apply, #231)로 왔으면 true — 들어오자마자 지원 창을 열어요 */
  autoApply?: boolean;
}) {
  // 문구는 messages/*.json 의 "posting" (L-2a 영어 버전, #135). 데모 스위치 문구는 목업 전용이라 한국어 그대로
  const t = useTranslations("posting");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const postedOn = locale === "ko" ? dayOf(posting.createdAt) : formatFullDay(posting.createdAt, locale);
  // 데모 스위치 — 목업에서만 씁니다. 서버 모드는 viewer 로 고정
  const [demoView, setDemoView] = useState<DemoView>(viewer?.view ?? (initialOwner ? "ORG" : "PLAYER"));
  // 지원자 시점 미리보기 — 구단이 자기 공고를 선수 · 비로그인 화면으로 봐요 (서버로는 아무것도 보내지 않아요)
  const [preview, setPreview] = useState<PreviewView | null>(previewOnly ? "PLAYER" : null);
  const shownView: DemoView = preview ?? demoView;
  const applicant = preview ? previewApplicant(posting) : viewer?.applicant ?? DEMO_APPLICANT;
  const ownerView = shownView === "ORG";
  const [closed, setClosed] = useState(posting.status === "CLOSED");
  const [applyOpen, setApplyOpen] = useState(false);
  const [discordLinked, setDiscordLinked] = useState(viewer ? !!viewer.applicant?.discordLinked : true);
  const [toast, setToast] = useState<string | null>(null);
  const [applied, setApplied] = useState<MyApplication | null>(null);
  const [guestOpen, setGuestOpen] = useState(false);
  // 비회원 지원은 질문 있는 공고만 (#231)
  const guestOk = (posting.questions?.length ?? 0) > 0;

  // 이미 지원한 공고인지 — 선수로 볼 때만 묻습니다
  useEffect(() => {
    if (demoView !== "PLAYER") return;
    getMyApplication(readSession()?.accessToken ?? null, posting.postingId)
      .then((a) => a && setApplied(a))
      .catch(() => {});
  }, [demoView, posting.postingId]);
  // 미리보기에선 "지원 완료" 를 보이지 않아요
  const myApplied = preview ? null : applied;

  // 지원 링크로 왔으면 바로 지원 창 — 선수는 지원 창, 비로그인은 비회원 지원 창 (질문 없는 공고는 지원 카드로 스크롤)
  useEffect(() => {
    if (!autoApply) return;
    const isClosed = posting.status === "CLOSED" || ddayLabel(posting as JobPosting).tone === "closed";
    const isExternal = posting.org.managed && !!posting.externalApplyUrl;
    if (!isClosed && !isExternal && demoView === "PLAYER") setApplyOpen(true);
    else if (!isClosed && !isExternal && demoView === "GUEST" && guestOk) setGuestOpen(true);
    else document.getElementById("apply")?.scrollIntoView({ block: "start" });
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const say = (t: string) => {
    setToast(t);
    window.setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 1800);
  };

  const view: JobPosting = { ...posting, status: closed ? "CLOSED" : "OPEN" };
  const dday = ddayLabel(view);
  const org = posting.org;
  // 대신 올린 공고 (lftall-api #110) — 사이트 안 지원 대신 팀의 원래 링크로
  const external = org.managed ? posting.externalApplyUrl : undefined;
  const initials = org.name.slice(0, 3).toUpperCase();
  const kindQ = posting.kind === "STAFF" ? { kind: "STAFF" as const } : {};
  const gameHref = `/postings${toQueryString({ ...EMPTY_FILTERS, ...kindQ, game: posting.gameTitle })}`;
  // 모집 포지션 전부 (lftall-api #121) — 이동 링크 · "비슷한 공고 더 보기" 는 첫 포지션 기준
  const positions = postingPositions(posting);
  const positionHref = `/postings${toQueryString({ ...EMPTY_FILTERS, ...kindQ, game: posting.gameTitle, position: posting.position })}`;

  const specs = [
    { label: t("specGame"), value: L(posting.gameTitle) },
    { label: posting.kind === "STAFF" ? t("specRole") : t("specPosition"), value: positions.map(L).join(" · ") },
    {
      label: posting.kind === "STAFF" ? t("specCareer") : t("specTier"),
      value: L(posting.requiredTier ?? "무관"),
    },
    // "기타" 는 직접 쓴 내용으로 (lftall-api #132)
    { label: t("specEmployment"), value: posting.employmentType === "기타" && posting.employmentDetail ? posting.employmentDetail : L(posting.employmentType) },
    { label: t("specRegion"), value: L(posting.region) },
    { label: t("specDeadline"), value: posting.deadline ? (locale === "ko" ? posting.deadline : formatFullDay(`${posting.deadline}T00:00:00`, locale)) : L("상시모집") },
  ];

  const orgFacts = [
    org.founded && { label: t("factFounded"), value: org.founded },
    org.roster && { label: t("factRoster"), value: org.roster },
    org.titles && { label: t("factTitles"), value: org.titles },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <>
      {/* 데모용 뷰 스위치 — 목업에서만 보입니다 */}
      {!viewer && !preview && (
      <div className="border-b border-hair bg-surface">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <span className="text-[13px] text-dim">데모 · 보는 사람</span>
          <div className="flex flex-wrap gap-1 rounded-control bg-surface-2 p-1">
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
          <span className="text-[13px] text-dim">{DEMO_VIEWS.find((o) => o.value === demoView)?.note}</span>
          {demoView === "PLAYER" && (
            <button
              type="button"
              role="switch"
              aria-checked={discordLinked}
              onClick={() => setDiscordLinked((v) => !v)}
              className="ml-auto inline-flex h-[30px] items-center gap-2 rounded-control border border-hair bg-bg px-2.5 text-[13px] font-semibold text-ink"
            >
              <span className={`relative block h-4 w-7 rounded-full transition-colors duration-200 ease-lfall ${discordLinked ? "bg-accent-fill" : "bg-[var(--border)]"}`}>
                <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-[left] duration-200 ease-lfall ${discordLinked ? "left-3.5" : "left-0.5"}`} />
              </span>
              {t("connectDiscord")}
            </button>
          )}
          {demoView === "PLAYER" && (
            <button
              type="button"
              role="switch"
              aria-checked={!!applied}
              onClick={() =>
                setApplied((v) =>
                  v ? null : { applicationId: "demo", appliedAt: "2026-09-09", message: "메인탱커 2년차입니다. 평일 저녁 스크림 가능하고, 트라이아웃 일정 맞출 수 있어요." }
                )
              }
              className="inline-flex h-[30px] items-center gap-2 rounded-control border border-hair bg-bg px-2.5 text-[13px] font-semibold text-ink"
            >
              <span className={`relative block h-4 w-7 rounded-full transition-colors duration-200 ease-lfall ${applied ? "bg-accent-fill" : "bg-[var(--border)]"}`}>
                <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-[left] duration-200 ease-lfall ${applied ? "left-3.5" : "left-0.5"}`} />
              </span>
              {t("applied")}
            </button>
          )}
        </div>
      </div>
      )}

      {/* 지원자 시점 미리보기 띠 — 선수 · 비로그인 전환, 돌아가기 */}
      {preview && (
        <div className="border-b border-accent-fill bg-accent-soft">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-2.5 px-4 py-2.5 sm:px-6">
            <span className="text-[13px] font-bold text-accent">{t("previewBanner")}</span>
            <div className="flex gap-1 rounded-control bg-bg p-1">
              {PREVIEW_VIEWS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setPreview(o.value)}
                  className={`h-[30px] whitespace-nowrap rounded-control px-3 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                    preview === o.value ? "bg-accent-fill text-accent-fill-ink" : "text-dim"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <span className="text-[13px] text-ink">{PREVIEW_VIEWS.find((o) => o.value === preview)?.note}</span>
            <button
              type="button"
              onClick={() => (previewOnly ? previewOnly.onClose() : setPreview(null))}
              className="ml-auto inline-flex h-[30px] items-center rounded-control border border-accent-fill bg-bg px-3 text-[13px] font-bold text-accent"
            >
              {previewOnly ? t("closePreview") : t("backToMine")}
            </button>
          </div>
        </div>
      )}

      {/* 상단 띠 · 사이드 카드가 들어올 때 차례로 등장합니다 */}
      <PageEntrance />

      {/* 상단 띠 — accent 글로우 위에 경로 · 구단 · 제목 · 태그 · 마감 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={glow("40% 120% at 8% 0%", "35% 100% at 92% 100%")}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-5 sm:px-6 sm:pb-9 sm:pt-6">
          <nav data-enter="0" className="mb-4 flex flex-wrap items-center gap-2 text-[13px] text-dim sm:mb-6">
            <Link href="/postings" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
              {t("breadcrumb")}
            </Link>
            <span>›</span>
            <Link href={gameHref} className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
              {L(posting.gameTitle)}
            </Link>
            <span>›</span>
            <Link href={positionHref} className="text-ink transition-colors duration-200 ease-lfall hover:text-accent">
              {positions.map(L).join(" · ")}
            </Link>
          </nav>

          <div className="flex flex-wrap items-start gap-4 sm:gap-5">
            <EntityAvatar data-enter-pop="1" className="flex h-12 w-12 flex-none items-center justify-center rounded-card sm:h-16 sm:w-16 border border-hair bg-surface text-[15px] font-bold text-dim shadow-card dark:shadow-card-dark" src={org.logoUrl} game={posting.gameTitle} fallback={initials} />
            <div className="min-w-0 flex-[1_1_480px]">
              <div data-enter="1" className="mb-2 flex flex-wrap items-center gap-2">
                <Link
                  href={`/orgs/${org.orgId}`}
                  className="text-[15px] font-semibold text-ink transition-colors duration-200 ease-lfall hover:text-accent"
                >
                  {org.name}
                </Link>
                {org.verified && (
                  <span className="rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                    {t("verifiedOrg")}
                  </span>
                )}
                {org.managed && posting.sourceUrl && (
                  <a
                    href={posting.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] font-semibold text-accent underline underline-offset-[3px]"
                  >
                    {t("source")}
                  </a>
                )}
              </div>
              <h1 data-enter="2" className="text-[24px] font-extrabold leading-[1.3] tracking-tighter sm:text-[32px] sm:leading-[1.25] text-ink [text-wrap:pretty]">
                {posting.title}
              </h1>
              {!previewOnly && <TranslationNote value={posting} className="mt-2" />}
              <div data-enter-group="3" className="mt-3.5 flex flex-wrap gap-1.5">
                <span
                  className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                    posting.level === "PRO"
                      ? "bg-accent-fill text-accent-fill-ink"
                      : "border border-hair bg-surface-2 text-dim"
                  }`}
                >
                  {L(posting.level === "PRO" ? "프로" : "아마추어")}
                </span>
                <Badge tone="accent">{L(posting.gameTitle)}</Badge>
                {positions.map((p) => (
                  <span key={p} className="inline-flex items-center rounded-badge border border-hair bg-surface px-2.5 py-1 text-[13px] font-semibold text-dim">{L(p)}</span>
                ))}
                <span className="inline-flex items-center rounded-badge border border-hair bg-surface px-2.5 py-1 text-[13px] font-semibold text-dim">{L(posting.employmentType)}</span>
              </div>
            </div>
            <div data-enter-right="4" className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:flex-none sm:flex-col sm:items-end sm:text-right">
              <Badge tone={ddayTone[dday.tone]} className="!px-3 !py-1.5 !text-[15px] !font-bold">
                {L(dday.label)}
              </Badge>
              <span className="tabular text-[13px] text-dim">{t("postedOn", { date: postedOn })}</span>
              {shownView === "PLAYER" && myApplied && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-bold text-accent"
                  style={{ animation: "lf-fade-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
                >
                  <span className="block h-1.5 w-1.5 rounded-full bg-accent-fill" />
                  {t("applied")}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-6 sm:pt-7">
        <div className="grid items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,336px)]">
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="mb-4 text-[17px] font-bold tracking-tight text-ink">{t("specsTitle")}</h2>
              <dl className="grid border-t border-hair sm:grid-cols-2">
                {specs.map((s) => (
                  <div key={s.label} className="flex items-baseline gap-3 border-b border-hair py-3">
                    <dt className="w-20 flex-none text-[13px] text-dim sm:w-24">{s.label}</dt>
                    <dd className="m-0 min-w-0 whitespace-pre-line break-words text-[15px] font-semibold text-ink">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
              <h2 className="mb-3.5 text-[17px] font-bold tracking-tight text-ink">{t("descTitle")}</h2>
              <div className="grid gap-[18px]">
                {posting.sections.map((b, i) => (
                  <div key={`${i}-${b.heading}`}>
                    <h3 className="mb-2 text-[15px] font-bold text-ink">{b.heading}</h3>
                    {b.kind === "image" || (!b.kind && b.imageUrl) ? (
                      // 이미지 블록 — 주소는 서버 파일 저장소 (POST /api/uploads 로 올린 것)
                      <figure className="m-0">
                        {b.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={b.imageUrl} alt={b.caption || b.heading} className="w-full rounded-control border border-hair" />
                        )}
                        {b.caption && <figcaption className="mt-2 text-[13px] text-dim">{b.caption}</figcaption>}
                      </figure>
                    ) : b.items ? (
                      <ul className="m-0 grid list-disc gap-1.5 pl-[18px]">
                        {b.items.map((it) => (
                          <li key={it} className="text-[15px] leading-[1.7] text-dim">
                            <LinkText text={it} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      // 편집기 글은 서식 그대로, 예전 평문은 줄바꿈 살림 (#111)
                      <RichText text={b.body} className="text-[15px] leading-[1.75] text-dim" />
                    )}
                  </div>
                ))}
              </div>
            </section>

            {posting.otherPostings && posting.otherPostings.length > 0 && (
              <section>
                <div className="mb-3 flex items-baseline gap-2.5">
                  <h2 className="text-[17px] font-bold tracking-tight text-ink">
                    {t("otherPostings", { org: org.name })}
                  </h2>
                  <Link href={`/orgs/${org.orgId}`} className="ml-auto text-[13px] font-semibold text-accent">
                    {t("seeAll")}
                  </Link>
                </div>
                <div className="overflow-hidden rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark">
                  {posting.otherPostings.map((o) => {
                    const od = ddayLabel(o as JobPosting);
                    return (
                      <Link
                        key={o.postingId}
                        href={`/postings/${o.postingId}`}
                        className="flex items-center gap-3 border-b border-hair px-4 py-3.5 transition-[background-color] duration-200 ease-lfall last:border-b-0 hover:bg-surface-2"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold text-ink">
                            {o.title}
                          </span>
                          <span className="mt-1 block text-[13px] text-dim">
                            {postingPositions(o).map(L).join(" · ")} · {L(o.employmentType)}
                          </span>
                        </span>
                        <Badge tone={ddayTone[od.tone]} className="flex-none">
                          {L(od.label)}
                        </Badge>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <aside data-enter-rise="5" className="grid min-w-0 gap-4 lg:sticky lg:top-[88px]">
            {!ownerView && external && (
              <div id="apply" className="scroll-mt-[88px]">
                <ExternalApplyCard url={external} sourceUrl={posting.sourceUrl} orgName={org.name} closed={closed || dday.tone === "closed"} />
              </div>
            )}
            {!ownerView && !external && (
              // id="apply": 좁은 화면 바닥 띠의 버튼이 여기로 스크롤합니다
              <div id="apply" className="scroll-mt-[88px]">
              <ApplyCard
                postingId={posting.postingId}
                postingTitle={posting.title}
                viewer={shownView as Exclude<DemoView, "ORG">}
                closed={closed || dday.tone === "closed"}
                missingFields={shownView === "PLAYER_INCOMPLETE" ? viewer?.missingFields ?? ["포지션", "현재 티어"] : []}
                discord={org.discord}
                email={org.email}
                onApply={() => setApplyOpen(true)}
                applied={myApplied && { ...myApplied, appliedAt: dayOf(myApplied.appliedAt) }}
                orgName={org.name}
                applicantContact={{ email: applicant.email, discord: applicant.discord, discordLinked }}
                onCancel={async () => {
                  try {
                    await cancelMyApplication(readSession()?.accessToken ?? null, posting.postingId);
                    setApplied(null);
                    say(t("cancelled"));
                  } catch {
                    say(t("cancelFailed"));
                  }
                }}
                onGuestApply={guestOk && !preview ? () => setGuestOpen(true) : undefined}
                returnTo={autoApply ? `/postings/${posting.postingId}/apply` : undefined}
              />
              </div>
            )}

            {ownerView && (
              <section className="rounded-card border border-accent-fill bg-surface p-5 shadow-card dark:shadow-card-dark">
                <div className="flex items-center gap-2">
                  <span className="rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                    {t("mine")}
                  </span>
                  <span className="text-sm text-dim">{closed ? t("closedState") : t("openState")}</span>
                </div>
                <div className="mt-3.5 grid gap-2.5">
                  {/* 지원 링크 (#231) — 커뮤니티 · 디스코드에 붙이면 열자마자 지원 창이 떠요 */}
                  <Button
                    variant="ghost"
                    onClick={async () => say((await copyApplyLink(posting.postingId, locale)) ? t("linkCopied") : t("linkFailed"))}
                    className="h-10 justify-start"
                  >
                    {t("copyApplyLink")}
                  </Button>
                  <Link
                    href={`/postings/${posting.postingId}/edit`}
                    className="inline-flex h-10 items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-bold text-accent-fill-ink"
                  >
                    {t("edit")}
                  </Link>
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await setPostingClosed(readSession()?.accessToken ?? null, posting.postingId, !closed);
                        setClosed((v) => !v);
                        say(closed ? t("reopened") : t("closedNow"));
                      } catch {
                        say(closed ? t("reopenFailed") : t("closeFailed"));
                      }
                    }}
                    className="h-10 justify-start"
                  >
                    {closed ? t("reopen") : t("close")}
                  </Button>
                  <Link
                    href={`/postings/new?from=${posting.postingId}`}
                    className="inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  >
                    {t("duplicate")}
                  </Link>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setPreview("PLAYER");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="h-10 justify-start"
                  >
                    {t("previewAsApplicant")}
                  </Button>
                </div>
                <p className="mt-3.5 text-[13px] leading-snug text-dim">
                  {t("ownerHint")}
                </p>
                <div className="mt-3 grid gap-2 border-t border-hair pt-3">
                  {org.discord && (
                    <div className="flex items-baseline gap-2">
                      <span className="w-16 flex-none text-[13px] text-dim">{t("discord")}</span>
                      <span className="text-sm font-semibold text-ink">{org.discord}</span>
                    </div>
                  )}
                  {org.email && (
                    <div className="flex items-baseline gap-2">
                      <span className="w-16 flex-none text-[13px] text-dim">{t("email")}</span>
                      <span className="break-all text-[13px] font-semibold text-ink">{org.email}</span>
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
              <h2 className="mb-3 text-[17px] font-bold text-ink">{t("stats")}</h2>
              <div className="flex items-baseline gap-2.5 rounded-control bg-surface-2 p-3.5">
                <span className="tabular text-2xl font-semibold text-ink">
                  {posting.views.toLocaleString("ko-KR")}
                </span>
                <span className="text-sm text-dim">{t("views")}</span>
                <span className="ml-auto text-[13px] text-dim">{t("postedOn", { date: postedOn })}</span>
              </div>
              <p className="mt-3 text-[13px] leading-snug text-dim">
                {ownerView
                  ? t("viewsHint")
                  : t("viewsHintUrgent")}
              </p>
            </section>

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
              <h2 className="mb-3 text-[17px] font-bold text-ink">{t("orgInfo")}</h2>
              <div className="flex items-center gap-2.5">
                <EntityAvatar className="flex h-10 w-10 items-center justify-center rounded-control border border-hair bg-surface-2 text-[13px] font-semibold text-dim" src={org.logoUrl} game={posting.gameTitle} fallback={initials} />
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-ink">{org.name}</span>
                  <span className="mt-0.5 block text-[13px] text-dim">
                    {L(org.region)} · {L(posting.gameTitle)}
                  </span>
                </span>
              </div>
              <div className="mt-3.5 grid gap-2">
                {orgFacts.map((fct) => (
                  <div key={fct.label} className="flex items-baseline gap-2">
                    <span className="w-[72px] flex-none text-[13px] text-dim">{fct.label}</span>
                    <span className="text-sm font-semibold text-ink">{fct.value}</span>
                  </div>
                ))}
              </div>
              <Link
                href={`/orgs/${org.orgId}`}
                className="mt-3.5 inline-flex h-[38px] items-center rounded-control border border-hair px-3.5 text-[13px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
              >
                {t("orgPage")}
              </Link>
            </section>
            {!ownerView && !preview && <ReportButton kind="공고" targetId={posting.postingId} targetLabel={posting.title} />}
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="mt-10 border-t border-hair pt-7 sm:mt-12 sm:pt-8">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div>
                <h2 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{t("similar")}</h2>
                <p className="mt-1.5 text-[15px] text-dim">
                  {t("similarDesc", { game: L(posting.gameTitle), positions: positions.map(L).join(" · ") })}
                </p>
              </div>
              <Link href={positionHref} className="ml-auto text-[15px] font-semibold text-accent">
                {t("more")}
              </Link>
            </div>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))]">
              {similar.map((p) => {
                const sd = ddayLabel(p);
                const pro = p.level === "PRO";
                return (
                  <Link
                    key={p.postingId}
                    href={`/postings/${p.postingId}`}
                    className="flex flex-col gap-3 rounded-card border border-hair bg-surface p-[18px] shadow-card transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill dark:shadow-card-dark"
                  >
                    <div className="flex items-center gap-2.5">
                      <EntityAvatar className="flex h-9 w-9 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[13px] font-semibold text-dim" src={p.org.logoUrl} game={p.gameTitle} fallback={p.org.name.slice(0, 3).toUpperCase()} />
                      <span className="flex min-w-0 flex-1 items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-dim">{p.org.name}</span>
                        {p.org.verified && (
                          <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                            {t("verified")}
                          </span>
                        )}
                      </span>
                      <Badge tone={ddayTone[sd.tone]} className="flex-none">
                        {L(sd.label)}
                      </Badge>
                    </div>
                    <strong className="text-[17px] font-bold leading-snug text-ink [text-wrap:pretty]">{p.title}</strong>
                    <div className="mt-auto flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                          pro ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                        }`}
                      >
                        {L(pro ? "프로" : "아마추어")}
                      </span>
                      {p.requiredTier && <Badge>{L(p.requiredTier)}</Badge>}
                      <Badge>{L(p.region)}</Badge>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
      {/* 좁은 화면(1024px 미만)은 지원 카드가 본문 아래에 있어서, 바닥에 바로가기 띠를 붙입니다 */}
      {!ownerView && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hair bg-bg px-4 py-3 lg:hidden">
          {/* 띠 높이만큼 페이지 바닥(푸터)을 올려 가려지지 않게 합니다 */}
          <style>{"@media (max-width: 1023px) { body { padding-bottom: 68px; } }"}</style>
          <div className="mx-auto flex max-w-[1280px] items-center gap-3">
            <Badge tone={ddayTone[dday.tone]} className="flex-none">
              {L(dday.label)}
            </Badge>
            <span className="min-w-0 flex-1 truncate text-[13px] text-dim">{org.name}</span>
            <button
              type="button"
              onClick={() => document.getElementById("apply")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="inline-flex h-11 flex-none items-center rounded-control bg-accent-fill px-5 text-[15px] font-bold text-accent-fill-ink"
            >
              {shownView === "PLAYER" && myApplied ? t("viewApplication") : external && !(closed || dday.tone === "closed") ? t("goApply") : closed || dday.tone === "closed" ? t("closedInfo") : t("apply")}
            </button>
          </div>
        </div>
      )}

      {applyOpen && (
        <ApplyDialog
          posting={posting}
          applicant={{ ...applicant, discordLinked: preview ? true : discordLinked }}
          preview={!!preview}
          onClose={() => setApplyOpen(false)}
          onApplied={(res) => {
            setApplyOpen(false);
            setApplied(res);
            say(t("appliedToast"));
          }}
          onLinkDiscord={() => {
            // 서버 모드: 디스코드 승인 → 설정 화면으로 돌아옵니다
            if (viewer) {
              window.location.href = discordConnectUrl();
              return;
            }
            setDiscordLinked(true);
            say(t("discordLinked"));
          }}
        />
      )}

      {guestOpen && <GuestApplyDialog posting={posting} onClose={() => setGuestOpen(false)} />}

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 lg:bottom-7">
          <div
            className="flex items-center gap-2 rounded-control bg-ink px-4 py-3 text-[15px] font-semibold text-bg shadow-[0_12px_32px_rgba(16,16,16,.25)]"
            style={{ animation: "lf-fade-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <span className="block h-2 w-2 rounded-full bg-accent-fill" />
            {toast}
          </div>
        </div>
      )}
    </>
  );
}

