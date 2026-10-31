import { ProfileEditor } from "@/components/me/ProfileEditor";
import { emptyPlayerProfile } from "@/lib/mock-player";

export const metadata = { title: "선수 대신 등록 · 관리자 · LFTALL" };

// 대신 올리기 · 선수 (lftall-api #126) — 계정 없는 선수 프로필을 만들어요. 본인에게 허락받은 경우만 · 만 14세 이상만.
// 내 프로필 화면(ProfileEditor)을 대신 등록 모드로 열어요: 연락처 · 허락 메모 · 만 14세 확인, 저장하면 선수 탭으로
export default function AdminManagedPlayerNewPage() {
  return <ProfileEditor player={emptyPlayerProfile()} managed={{ contact: "", permissionNote: "" }} />;
}
