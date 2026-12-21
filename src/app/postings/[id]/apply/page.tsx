import type { Metadata } from "next";
import PostingPage, { generateMetadata as postingMetadata } from "../page";

/**
 * 공고 지원 링크 (#231) — 구단이 커뮤니티 · 디스코드에 붙이는 주소. 공고 화면 그대로 열고 지원 창을 바로 띄워요
 * (선수 = 지원 창, 비로그인 = 비회원 지원 창, 질문 없는 공고 = 지원 카드). 미리보기는 공고와 같게 제목 · 구단 이름,
 * 검색에는 공고 주소(canonical)로 잡혀요.
 */
export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return postingMetadata(props);
}

export default async function PostingApplyPage({ params }: { params: Promise<{ id: string }> }) {
  return PostingPage({ params, searchParams: Promise.resolve({ apply: "1" }) });
}
