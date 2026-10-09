import { Suspense } from "react";
import { SettingsView } from "@/components/me/SettingsView";

export const metadata = { title: "설정 · LFTALL" };

// 로그인한 사용자 전용 화면입니다.
// TODO: 세션이 없으면 /login?next=/me/settings 로 보내세요 (미들웨어 또는 서버에서 판정).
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
