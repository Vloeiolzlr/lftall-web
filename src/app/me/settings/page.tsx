import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SettingsView } from "@/components/me/SettingsView";

export async function generateMetadata() {
  const t = await getTranslations("settings");
  return { title: t("metaTitle") };
}

// 로그인한 사용자 전용 화면입니다. 쿠키가 없으면 middleware 가, 세션이 끝났으면(401) SettingsView 가 /login?next=/me/settings 로 보냅니다.
// 디스코드 연결에서 돌아오면 ?discord=connected | error&code=… 를 안내하고 주소에서 지웁니다.
// 목업 확인: /me/settings?role=ORG · ?login=DISCORD
export default function SettingsPage() {
  return (
    <>
      {/* useSearchParams 를 쓰는 클라이언트 컴포넌트라 Suspense 로 감쌉니다 */}
      <Suspense>
        <SettingsView />
      </Suspense>
    </>
  );
}
