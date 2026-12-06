import { CharactersBoard } from "@/components/admin/CharactersBoard";

export const metadata = { title: "캐릭터 관리 · 관리자 · LFTALL" };

// 선수 프로필 「주요 영웅 · 요원 · 챔피언」 목록 (#151, 서버 #163). 목록은 매일 자동으로 갱신되고, 여기서 추가 · 삭제
export default function AdminCharactersPage() {
  return (
    <main className="w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <CharactersBoard />
    </main>
  );
}
