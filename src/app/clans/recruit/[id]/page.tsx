import { notFound } from "next/navigation";
import { RecruitDetailView } from "@/components/clans/RecruitDetailView";
import { getRecruit } from "@/lib/api";
import { joinDot, pageMeta, snippet } from "@/lib/seo";
import type { Metadata } from "next";

/** 검색 · 공유 미리보기 — 모집 글 제목 · 클랜 · 게임 · 활동 · 본문 앞부분, 모집 사진이 있으면 첫 장(대표)으로 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  // 화면 본문과 같은 요청이라 Next 가 한 번만 부릅니다
  const r = await getRecruit(null, id).catch(() => null);
  if (!r) return { title: "클랜원 모집 · LFTALL" };
  return pageMeta({
    title: `${r.title} · [${r.tag}] ${r.name} · LFTALL`,
    description: joinDot(`[${r.tag}] ${r.name}`, r.games.join(", "), r.activities.join(", "), snippet(r.body, 100)),
    path: `/clans/recruit/${r.recruitId}`,
    image: r.images[0]?.url,
    imageWide: true,
  });
}

// 목업 확인: /clans/recruit/rc1?as=owner 로 클랜장 · 운영진 시점
export default async function RecruitDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ as?: string }> }) {
  const [{ id }, { as }] = await Promise.all([params, searchParams]);
  const recruit = await getRecruit(null, id, as === "owner");
  if (!recruit) notFound();
  return <RecruitDetailView recruit={recruit} />;
}
