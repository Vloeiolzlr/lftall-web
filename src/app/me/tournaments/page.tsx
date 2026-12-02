import { MyTournamentsBoard } from "@/components/tournaments/MyTournamentsBoard";

export const metadata = { title: "내 대회 글 · LFTALL", robots: { index: false } };

// /me 아래라 로그인은 middleware 가 먼저 확인해요. 목록은 화면에서 GET /api/tournaments/me
export default function MyTournamentsPage() {
  return <MyTournamentsBoard />;
}
