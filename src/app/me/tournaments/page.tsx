import { getTranslations } from "next-intl/server";
import { MyTournamentsBoard } from "@/components/tournaments/MyTournamentsBoard";

export async function generateMetadata() {
  const t = await getTranslations("myTournaments");
  return { title: t("metaTitle"), robots: { index: false } };
}

// /me 아래라 로그인은 middleware 가 먼저 확인해요. 목록은 화면에서 GET /api/tournaments/me
export default function MyTournamentsPage() {
  return <MyTournamentsBoard />;
}
