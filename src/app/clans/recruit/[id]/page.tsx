import { notFound } from "next/navigation";
import { RecruitDetailView } from "@/components/clans/RecruitDetailView";
import { getRecruit } from "@/lib/api";

export const metadata = { title: "클랜원 모집 · LFTALL" };

// 목업 확인: /clans/recruit/rc1?as=owner 로 클랜장 · 운영진 시점
export default async function RecruitDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ as?: string }> }) {
  const [{ id }, { as }] = await Promise.all([params, searchParams]);
  const recruit = await getRecruit(null, id, as === "owner");
  if (!recruit) notFound();
  return <RecruitDetailView recruit={recruit} />;
}
