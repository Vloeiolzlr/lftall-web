import Link from "next/link";
import { JobCard } from "@/components/JobCard";
import { BandCarousel } from "@/components/home/BandCarousel";
import { GameRail } from "@/components/home/GameRail";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { IntroSplash, INTRO_SCRIPT } from "@/components/home/IntroSplash";
import { ScrollReveal } from "@/components/home/ScrollReveal";
import { HeroEntrance } from "@/components/home/HeroEntrance";
import { NoticeStrip } from "@/components/home/NoticeStrip";
import { getBanners, getPublicNotices, postings as postingsApi, USE_MOCK } from "@/lib/api";
import { ACCENT_CTA_SHADOW, GAME_TILES, glow, HERO_GAMES } from "@/lib/home";
import { mockPostings } from "@/lib/mock-data";
import { byDeadline, EMPTY_FILTERS, PostingFilters, STAFF_POSITIONS, toQueryString } from "@/lib/postings";
import { JobPosting } from "@/lib/types";
import { pageMeta } from "@/lib/seo";
import { SITE_DESCRIPTION } from "@/lib/site";

export const metadata = pageMeta({
  title: "LFTALL — 오버워치 2 · 발로란트 · 롤 클랜 · 프로팀 구인구직",
  description: SITE_DESCRIPTION,
  path: "/",
});

// 마감 임박 · 스태프 채용은 GET /api/postings 에서 받습니다.
// 서버 목록은 열린 공고만, 마감 가까운 순(상시모집은 뒤)이라 앞에서 몇 개만 받아 7일 안의 것만 남깁니다.
// 지표(진행 중 공고 수·인증 구단 수 등)는 서비스 안정화 후 노출 예정입니다.
// 히어로 칩·보조 버튼 — 패턴이 비치도록 반투명 surface
const GLASS = { background: "color-mix(in srgb, var(--surface) 80%, transparent)" } as const;

const linkFor = (patch: Partial<PostingFilters>) =>
  `/postings${toQueryString({ ...EMPTY_FILTERS, ...patch })}`;

const URGENT_DAYS = 7;

const daysLeft = (deadline: string) => {
  const [y, m, d] = deadline.split("-").map(Number);
  const now = new Date();
  return Math.round((+new Date(y, m - 1, d) - +new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
};

const isUrgent = (p: JobPosting) => p.status !== "CLOSED" && !!p.deadline && daysLeft(p.deadline) <= URGENT_DAYS;

/** 메인 공고 두 칸 — 목업은 mockPostings 에서 거르고, 서버는 kind 별로 열린 공고를 마감 가까운 순으로 받습니다. 실패하면 빈 칸 */
async function homePostings(): Promise<{ urgent: JobPosting[]; staff: JobPosting[] }> {
  if (USE_MOCK) {
    const isStaff = (p: JobPosting) => STAFF_POSITIONS.includes(p.position);
    return {
      urgent: mockPostings.filter((p) => !isStaff(p) && isUrgent(p)).sort(byDeadline).slice(0, 4),
      staff: mockPostings.filter((p) => p.status !== "CLOSED" && isStaff(p)).slice(0, 2),
    };
  }
  const [players, staffs] = await Promise.all([
    postingsApi.list({ ...EMPTY_FILTERS, kind: "PLAYER" }, 0, 4).then((p) => p.content, () => []),
    postingsApi.list({ ...EMPTY_FILTERS, kind: "STAFF" }, 0, 2).then((p) => p.content, () => []),
  ]);
  return { urgent: players.filter(isUrgent), staff: staffs };
}

export default async function HomePage() {
  // 배너는 관리자 › 배너 관리에서 노출 중인 것 (없으면 기본 배너)
  const [notices, heroSlides, bandBanners, { urgent, staff }] = await Promise.all([
    getPublicNotices().catch(() => []),
    getBanners("hero"),
    getBanners("band"),
    homePostings(),
  ]);

  return (
    <>
      {/* 첫 페인트 전에 인트로를 켭니다 — 홈을 새로 불러올 때마다 재생, 사이트 안 이동으로 돌아오면 생략 */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <IntroSplash />
      {/* data-reveal · data-reveal-group 요소를 화면에 들어올 때 한 번 올라오며 나타나게 합니다 */}
      <ScrollReveal />
      {/* 히어로 카피 · 배너가 막이 걷히기 시작할 때 차례로 들어옵니다 */}
      <HeroEntrance />

      {/* 2a — accent 글로우 위에 카피와 슬라이드 배너 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={glow("50% 90% at 12% 0%", "45% 80% at 85% 60%")} />
        <div className="relative mx-auto grid w-full max-w-[1280px] items-center gap-8 px-4 py-10 sm:px-6 lg:gap-10 lg:py-16 [grid-template-columns:repeat(auto-fit,minmax(min(100%,440px),1fr))]">
          <div>
            <span data-hero-in="0" className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
              e스포츠 커리어 플랫폼
            </span>
            <h1 data-hero-in="1" className="mt-[18px] text-[30px] font-extrabold sm:text-[38px] lg:text-[44px] leading-[1.18] tracking-[-0.035em] text-ink [text-wrap:pretty]">
              팀을 찾는 선수와
              <br />
              선수를 찾는 팀, 여기서 만납니다
            </h1>
            <p data-hero-in="2" className="mt-4 max-w-[520px] text-[15px] leading-relaxed sm:text-[17px] text-dim">
              프로 로스터부터 아마추어 클럽, 코칭스태프 채용까지 — 게임과 포지션으로 정확하게 좁혀보세요.
            </p>

            <div data-hero-group="3" className="mt-7 flex flex-wrap gap-2.5">
              {HERO_GAMES.map((g) => (
                <Link key={g} href={linkFor({ game: g })} className="inline-flex h-11 items-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill" style={GLASS}>
                  {g}
                </Link>
              ))}
              <Link href="/postings" className="inline-flex h-11 items-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill" style={GLASS}>
                전체 게임
              </Link>
            </div>

            <div data-hero-in="7" className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/postings"
                className="inline-flex h-12 items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                style={{ boxShadow: ACCENT_CTA_SHADOW }}
              >
                공고 둘러보기
              </Link>
              <Link
                href="/postings/new"
                className="inline-flex h-12 items-center rounded-control border border-hair px-[22px] text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                style={GLASS}
              >
                공고 등록하기
              </Link>
            </div>
          </div>

          <HeroCarousel slides={heroSlides} />
        </div>
      </section>

      <section data-reveal className="mx-auto w-full max-w-[1280px] px-4 pt-6 sm:px-6 sm:pt-8">
        <BandCarousel banners={bandBanners} />
      </section>

      {/* 한 줄 공지 — 상단 띠에 떠 있는 공지는 빼고 최신 3개 */}
      <NoticeStrip notices={notices} />

      <GameRail tiles={GAME_TILES} />

      <main>
        <section className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
          <div data-reveal className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <h2 className="text-[22px] font-extrabold tracking-tight sm:text-[26px] text-ink">마감 임박 공고</h2>
              <p className="mt-1.5 text-[15px] text-dim">7일 안에 마감되는 모집입니다.</p>
            </div>
            <Link href="/postings" className="ml-auto text-[15px] font-semibold text-accent">
              전체 보기 →
            </Link>
          </div>
          <div data-reveal-group className="overflow-hidden rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark">
            {urgent.map((p) => (
              <JobCard key={p.postingId} posting={p} />
            ))}
            {urgent.length === 0 && (
              <p className="px-6 py-10 text-center text-[15px] text-dim">7일 안에 마감되는 공고가 없어요.</p>
            )}
          </div>
        </section>

        <section className="border-y border-hair bg-surface">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
          <h2 data-reveal className="mb-4 text-[22px] font-extrabold tracking-tight sm:text-[26px] text-ink">이렇게 진행됩니다</h2>
          <div data-reveal-group className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
            <div className="rounded-card border border-hair bg-bg p-6 shadow-card dark:shadow-card-dark">
              <span className="inline-flex items-center rounded-badge bg-accent-fill px-2.5 py-1 text-[13px] font-semibold text-accent-fill-ink">
                선수 · 스태프
              </span>
              <h3 className="mt-3.5 text-[17px] font-bold tracking-tight text-ink">프로필 하나로 지원을 끝냅니다</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-dim">
                티어·주요 챔피언·수상 이력·팀 이력을 한 번 적어두면 구단이 먼저 찾아옵니다. 선수와 코칭스태프를
                겸해도 한 프로필에 담을 수 있습니다.
              </p>
              <div className="mt-[18px] flex gap-2.5">
                <Link
                  href="/me/profile"
                  className="inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-semibold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                >
                  프로필 만들기
                </Link>
                <Link
                  href={USE_MOCK ? "/players/pl-204" : "/players"}
                  className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  예시 보기
                </Link>
              </div>
            </div>

            <div className="rounded-card border border-hair bg-bg p-6 shadow-card dark:shadow-card-dark">
              <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                구단
              </span>
              <h3 className="mt-3.5 text-[17px] font-bold tracking-tight text-ink">필요한 포지션만 정확히 모읍니다</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-dim">
                게임·포지션·요구 티어를 지정해 공고를 올리면 조건에 맞는 지원만 들어옵니다. 감독·코치·분석가 등
                스태프 채용도 같은 흐름입니다.
              </p>
              <div className="mt-[18px] flex gap-2.5">
                <Link
                  href="/postings/new"
                  className="inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-semibold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                >
                  공고 등록
                </Link>
                <Link
                  href="/me/org"
                  className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  구단 관리
                </Link>
              </div>
            </div>
          </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
          <div data-reveal className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <h2 className="text-[22px] font-extrabold tracking-tight sm:text-[26px] text-ink">코칭스태프 채용</h2>
              <p className="mt-1.5 text-[15px] text-dim">감독 · 코치 · 분석가 · 매니저 모집입니다.</p>
            </div>
            <Link href={linkFor({ kind: "STAFF" })} className="ml-auto text-[15px] font-semibold text-accent">
              스태프 공고 전체 →
            </Link>
          </div>
          <div data-reveal-group className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
            {staff.map((p) => (
              <Link
                key={p.postingId}
                href={`/postings/${p.postingId}`}
                className="block rounded-card border border-hair bg-surface p-5 shadow-card transition-[border-color] duration-200 ease-lfall hover:border-accent-fill dark:shadow-card-dark"
              >
                <div className="mb-1 flex items-center gap-1.5">
                  <strong className="text-[17px] font-bold text-ink">{p.title}</strong>
                  {p.org.verified && (
                    <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                      인증
                    </span>
                  )}
                </div>
                <div className="mb-3 text-[15px] text-dim">{p.org.name}</div>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                      p.level === "PRO"
                        ? "bg-accent-fill text-accent-fill-ink"
                        : "border border-hair bg-surface-2 text-dim"
                    }`}
                  >
                    {p.level === "PRO" ? "프로" : "아마추어"}
                  </span>
                  <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                    {p.gameTitle}
                  </span>
                  <span className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                    {p.position}
                  </span>
                </div>
              </Link>
            ))}
            {staff.length === 0 && (
              <p className="rounded-card border border-hair bg-surface px-6 py-10 text-center text-[15px] text-dim">
                지금 모집 중인 스태프 공고가 없어요.
              </p>
            )}
          </div>
        </section>

        {/* 하단 CTA — 히어로와 같은 글로우 */}
        <section className="mx-auto w-full max-w-[1280px] px-4 pb-16 sm:px-6 sm:pb-24">
          <div data-reveal className="relative overflow-hidden rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={glow("45% 120% at 0% 0%", "40% 120% at 100% 100%")}
            />
            <div className="relative flex flex-wrap items-center gap-6 p-6 sm:p-10">
              <div className="min-w-[min(100%,260px)] flex-1">
                <h2 className="text-[22px] font-extrabold tracking-tight sm:text-[26px] text-ink [text-wrap:pretty]">
                  다음 시즌 로스터, 지금 시작하세요
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-dim">선수는 프로필 하나로, 구단은 공고 하나로 시작합니다.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/me/profile"
                  className="inline-flex h-12 items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  style={{ boxShadow: ACCENT_CTA_SHADOW }}
                >
                  프로필 만들기
                </Link>
                <Link
                  href="/me/org/new"
                  className="inline-flex h-12 items-center rounded-control border border-hair bg-bg px-[22px] text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
                >
                  구단으로 시작하기
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

    </>
  );
}
