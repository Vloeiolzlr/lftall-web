import { notFound } from "next/navigation";
import { PostingDetail, PostingViewer } from "@/components/postings/PostingDetail";
import { PostingJsonLd } from "@/components/postings/PostingJsonLd";
import { ApiError, auth, orgs, players as playersApi, postings as postingsApi, USE_MOCK } from "@/lib/api";
import { mockPostings } from "@/lib/mock-data";
import { mockPostingDetail } from "@/lib/mock-posting-detail";
import { mockManagedPosting } from "@/lib/admin-managed";
import { EMPTY_FILTERS, pickSimilar } from "@/lib/postings";
import { JobPosting, JobPostingDetail, PlayerProfile } from "@/lib/types";
import { joinDot, pageMeta, snippet } from "@/lib/seo";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { labelOf } from "@/i18n/labels";
import { overlay, wantsEnglish } from "@/lib/translation";

/** 검색 · 공유 미리보기 — 공고 제목 · 구단 · 게임 · 포지션 · 고용 형태 · 지역 · 설명 앞부분 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  // 화면 본문과 같은 요청이라 Next 가 한 번만 부릅니다 (조회수도 한 번)
  const p = USE_MOCK ? await mockShown(id) : await postingsApi.get(id, { translate: true }).catch(() => null);
  const locale = (await getLocale()) as Locale;
  const L = (v: string) => labelOf(v, locale);
  if (!p) return { title: (await getTranslations("posting"))("metaFallback") };
  const body = p.description || p.sections.map((s) => s.body ?? s.items?.join(" ") ?? "").join(" ");
  return pageMeta({
    title: `${p.title} · ${p.org.name} · LFTALL`,
    description: joinDot(p.org.name, joinDot(L(p.gameTitle), L(p.position)), L(p.employmentType), L(p.region), snippet(body, 100)),
    path: `/postings/${p.postingId}`,
    image: p.org.logoUrl,
    locale,
  });
}

// 목업: 상세 목업이 있는 공고는 그 값을, 나머지는 목록 항목으로 상세 모양을 채웁니다.
function mockDetail(id: string): JobPostingDetail | null {
  if (id === mockPostingDetail.postingId) return mockPostingDetail;
  // 대신 올린 공고 (mp1 · mp2) — 배지 · 지원하러 가기 확인용
  const managed = mockManagedPosting(id);
  if (managed) return managed.posting;
  const p = mockPostings.find((x) => x.postingId === id);
  if (!p) return null;
  return {
    ...p,
    org: { ...p.org, gameTitles: [p.gameTitle], region: p.region },
    sections: p.description ? [{ heading: "상세 설명", body: p.description }] : [],
    views: 0,
    // 상시 모집 p4 는 지원서 질문이 있는 공고로 — 비회원 지원 · 지원 링크 확인용 (#231)
    ...(p.postingId === "p4" ? { questions: mockPostingDetail.questions } : {}),
    otherPostings: mockPostings
      .filter((o) => o.org.orgId === p.org.orgId && o.postingId !== p.postingId)
      .slice(0, 3),
  } as JobPostingDetail;
}

/** 목업 화면용 — 영어 화면이면 목업 번역본(p1)으로 글자를 바꿔요 (#194) */
async function mockShown(id: string): Promise<JobPostingDetail | null> {
  const p = mockDetail(id);
  return p && (await wantsEnglish()) ? overlay(p) : p;
}

/** 지원에 필요한데 비어 있는 프로필 항목 — 서버의 PROFILE_INCOMPLETE 규칙과 같게 (lftall-api ApplicationService.snapshot) */
function missingFields(me: PlayerProfile, kind: "PLAYER" | "STAFF"): string[] {
  const roles = me.roles ?? ["PLAYER"];
  const out: string[] = [];
  if (!me.gameTitle) out.push("게임");
  if (!me.level) out.push("레벨");
  if (!me.region) out.push("지역");
  if (roles.includes("PLAYER")) {
    if (!me.position) out.push("포지션");
    if (!me.currentTier) out.push("현재 티어");
  }
  if (roles.includes("STAFF") && !me.staffPosition) out.push("스태프 직무");
  if (!roles.includes(kind)) out.push(kind === "STAFF" ? "스태프 역할" : "선수 역할");
  return out;
}

/** 서버 모드: 로그인 쿠키로 보는 사람을 판정합니다 (비로그인 · 선수 · 다른 구단 · 작성 구단) */
async function resolveViewer(posting: JobPostingDetail): Promise<PostingViewer> {
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  });
  if (!who) return { view: "GUEST" };

  if (who.role === "ORG") {
    const org = await orgs.me("").catch(() => null);
    return { view: org?.orgId === posting.org.orgId ? "ORG" : "OTHER_ORG" };
  }
  if (who.role !== "PLAYER") return { view: "OTHER_ORG" };

  const me = await playersApi.get("me").catch(() => null);
  if (!me) return { view: "PLAYER_INCOMPLETE", missingFields: ["프로필"] };
  const kind = posting.kind ?? "PLAYER";
  const staff = kind === "STAFF";
  const missing = missingFields(me, kind);
  return {
    view: missing.length ? "PLAYER_INCOMPLETE" : "PLAYER",
    missingFields: missing,
    // 지원 창에 보여 줄 프로필 — 스태프 공고면 서버처럼 포지션 = 스태프 직무, 티어 = 스태프 경력
    applicant: {
      playerId: me.playerId,
      nickname: me.nickname,
      gameTitle: me.gameTitle,
      position: (staff ? me.staffPosition : me.position) ?? "",
      currentTier: (staff ? me.staffCareer : me.currentTier) ?? "",
      region: me.region ?? "",
      level: me.level,
      discord: me.discord,
      email: who.user.email,
      discordLinked: !!me.discord,
    },
  };
}

export default async function PostingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ apply?: string }>;
}) {
  const { id } = await params;
  // 지원 링크 /postings/{id}/apply (#231) 가 apply=1 로 불러요 — 들어오자마자 지원 창
  const autoApply = (await searchParams)?.apply === "1";

  let posting: JobPostingDetail | null;
  let similar: JobPosting[] = [];
  // 목업은 화면 위 데모 스위치로 보는 사람을 바꿔 봅니다 (viewer 없음)
  let viewer: PostingViewer | undefined;

  if (USE_MOCK) {
    posting = await mockShown(id);
    if (posting) similar = pickSimilar(mockPostings, posting);
  } else {
    try {
      // 보는 화면이라 영어 화면이면 AI 번역본 (#194)
      posting = await postingsApi.get(id, { translate: true });
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
      throw e;
    }
    viewer = await resolveViewer(posting);
    // TODO: 서버에 excludeOrg · limit 파라미터가 생기면 그쪽으로 넘기고 pickSimilar 는 정렬만 맡깁니다
    try {
      const page = await postingsApi.list(
        { ...EMPTY_FILTERS, kind: posting.kind ?? "PLAYER", game: posting.gameTitle },
        0,
        12
      );
      similar = pickSimilar(page.content, posting);
    } catch {
      similar = [];
    }
  }

  if (!posting) notFound();

  return (
    <>
      <PostingDetail posting={posting} similar={similar} viewer={viewer} autoApply={autoApply} />
      <PostingJsonLd posting={posting} />
    </>
  );
}
