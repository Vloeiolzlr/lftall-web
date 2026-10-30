import { notFound } from "next/navigation";
import { ProfileEditor } from "@/components/me/ProfileEditor";
import { ApiError, getManagedPlayer } from "@/lib/api";
import { emptyPlayerProfile } from "@/lib/mock-player";
import { PlayerProfile } from "@/lib/types";

export const metadata = { title: "대신 등록한 선수 수정 · 관리자 · LFTALL" };

// 대신 올리기 · 선수 (lftall-api #126) — 대신 등록한 프로필 수정. 회원 프로필 · 없는 id 는 404
export default async function AdminManagedPlayerEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getManagedPlayer(null, id).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  // 서버는 빈 값을 빼고 내려줘서, 내 프로필 화면처럼 빈 프로필 위에 덮어써요 (me/profile/page.tsx › withEditorDefaults 와 같음)
  const filled = Object.fromEntries(Object.entries(m.player).filter(([, v]) => v !== null && v !== undefined));
  const player = { ...emptyPlayerProfile(m.player.nickname), ...filled, isNew: false } as PlayerProfile;
  return <ProfileEditor player={player} managed={{ id, contact: m.player.contact ?? "", permissionNote: m.permissionNote }} />;
}
