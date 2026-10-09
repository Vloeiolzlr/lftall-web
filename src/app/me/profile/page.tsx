import { ProfileEditor } from "@/components/me/ProfileEditor";
import { USE_MOCK, players as playersApi } from "@/lib/api";
import { emptyPlayerProfile, mockPlayer } from "@/lib/mock-player";
import { PlayerProfile } from "@/lib/types";

export const metadata = { title: "내 프로필 · LFTALL" };

// ?next= 검증 — 같은 사이트의 절대 경로만 허용합니다 (lib/session.ts › safeNextPath 와 같은 규칙, 서버에서 실행)
function safeNext(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/") && !s.startsWith("//") ? s : undefined;
}

// PLAYER 권한 전용 화면입니다.
// TODO: 세션에서 playerId 를 읽어 조회하고, role !== "PLAYER" 이면 /login?next=/me/profile 로 리다이렉트
export default async function MyProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  // 아직 프로필이 없으면(404) 빈 프로필로 시작합니다. 목업에서는 /me/profile?new=1 로 확인할 수 있습니다.
  const player: PlayerProfile = USE_MOCK
    ? sp.new === "1"
      ? emptyPlayerProfile()
      : mockPlayer
    : await playersApi.get("me").catch((e: { status?: number }) => {
        if (e?.status === 404) return emptyPlayerProfile();
        throw e;
      });

  return (
    <>
      {/* 제목 띠 · 본문 폭은 ProfileEditor 가 그립니다 */}
      <ProfileEditor player={player} returnTo={safeNext(sp.next)} />
    </>
  );
}
