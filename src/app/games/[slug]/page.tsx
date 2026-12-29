import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { labelOf } from "@/i18n/labels";
import type { Locale } from "@/i18n/config";
import { JobCard } from "@/components/JobCard";
import { getRecruits, postings as postingsApi, USE_MOCK } from "@/lib/api";
import type { RecruitListItem } from "@/lib/clan-recruit";
import { GAME_PAGES, gamePageCopy, gamePageOf } from "@/lib/game-pages";
import { mockPostings } from "@/lib/mock-data";
import { GAME_CODE, PostingFilters } from "@/lib/postings";
import { pageMeta } from "@/lib/seo";
import type { JobPosting } from "@/lib/types";

// 게임별 소개 페이지 /games/overwatch · /games/valorant · /games/lol (8-11 검색 키워드, #83)
// "오버워치 2 클랜" · "발로 클랜" · "롤 클랜" 같은 검색어가 제목 · 큰 제목 · 본문에 보이게 하고,
// 그 게임의 클랜원 모집 글 · 구인공고를 몇 개씩 보여 줍니다. 문구는 src/lib/game-pages.ts 에서 고쳐요.

/** 화면에 보여 줄 개수 */
const SHOW = 6;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return GAME_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const page = gamePageOf((await params).slug);
  if (!page) return {};
  const locale = (await getLocale()) as Locale;
  const c = gamePageCopy(page, locale);
  return pageMeta({ title: c.title, description: c.description, path: `/games/${page.slug}`, locale });
}

export default async function GamePage({ params }: Props) {
  const page = gamePageOf((await params).slug);
  if (!page) notFound();
  const code = GAME_CODE[page.game];
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("gamePage");
  const c = gamePageCopy(page, locale);
  const L = (v: string) => labelOf(v, locale);
  const game = L(page.game);

  // 열린 선수 공고 중 이 게임 것만 (목록 실패해도 소개 글은 나가게)
  const filters: PostingFilters = {
    query: "", kind: "PLAYER", level: "all", game: page.game, position: "all", region: "all", types: [], includeClosed: false,
  };
  const [postings, recruits] = await Promise.all([
    USE_MOCK
      ? Promise.resolve(mockPostings.filter((p) => p.gameTitle === page.game && p.status !== "CLOSED").slice(0, SHOW))
      : postingsApi.list(filters, 0, SHOW).then((r) => r.content).catch((): JobPosting[] => []),
    getRecruits()
      .then((list) => list.filter((r) => r.games.includes(page.game)).slice(0, SHOW))
      .catch((): RecruitListItem[] => []),
  ]);

  const links = [
    { href: "/clans/recruit", label: t("linkRecruits", { game }) },
    { href: "/clans", label: t("linkClans", { game }) },
    { href: `/postings?game=${code}`, label: t("linkPostings", { game }) },
    { href: `/players?game=${code}`, label: t("linkPlayers", { game }) },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-8 pt-10 sm:px-6">
          <p className="text-[14px] font-semibold text-accent">{[game, ...c.aliases].join(" · ")}</p>
          <h1 className="mt-1 text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{c.heading}</h1>
          {c.intro.map((p) => (
            <p key={p} className="mt-3 max-w-[760px] text-[15px] leading-[1.7] text-dim [text-wrap:pretty]">
              {p}
            </p>
          ))}
          <div className="mt-5 flex flex-wrap gap-2">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex h-9 items-center rounded-control border border-hair bg-surface px-3.5 text-[14px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* grid-cols-1: 긴 공고 제목(truncate)이 칸을 넓혀 모바일 가로 스크롤이 생기던 것 막기 (#208) */}
      <section className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-8 px-4 pb-24 pt-8 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-[20px] font-extrabold tracking-tight text-ink">{t("recruitsTitle", { game })}</h2>
          <div className="overflow-hidden rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark">
            {recruits.length === 0 ? (
              <p className="p-5 text-[15px] text-dim">{t("recruitsEmpty")}</p>
            ) : (
              recruits.map((r) => (
                <Link
                  key={r.recruitId}
                  href={`/clans/recruit/${r.recruitId}`}
                  className="block border-b border-hair p-4 transition-[background-color] duration-200 ease-lfall last:border-b-0 hover:bg-surface-2"
                >
                  <span className="block truncate text-[16px] font-bold text-ink">{r.title}</span>
                  <span className="mt-1 block truncate text-[13px] text-dim">
                    [{r.tag}] {r.name} · {r.activities.map(L).join(" · ")}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div>
          <h2 className="mb-3 text-[20px] font-extrabold tracking-tight text-ink">{t("postingsTitle", { game })}</h2>
          <div className="overflow-hidden rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark">
            {postings.length === 0 ? (
              <p className="p-5 text-[15px] text-dim">{t("postingsEmpty")}</p>
            ) : (
              postings.map((p) => <JobCard key={p.postingId} posting={p} />)
            )}
          </div>
        </div>
      </section>
    </>
  );
}
