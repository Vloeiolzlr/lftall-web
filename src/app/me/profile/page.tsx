import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { ProfileEditor } from "@/components/me/ProfileEditor";
import { ApiError, USE_MOCK, players as playersApi } from "@/lib/api";
import { emptyPlayerProfile, mockPlayer } from "@/lib/mock-player";
import { PlayerProfile } from "@/lib/types";

export async function generateMetadata() {
  const t = await getTranslations("profileEditor");
  return { title: t("metaTitle") };
}

// ?next= 검증 — 같은 사이트의 절대 경로만 허용합니다 (lib/session.ts › safeNextPath 와 같은 규칙, 서버에서 실행)
function safeNext(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/") && !s.startsWith("//") ? s : undefined;
}

/** 서버는 비어 있는 값을 아예 빼고 내려줍니다(가입 직후엔 포지션 · 티어 · 지역 · 레벨이 없음).
 *  편집 화면은 "all"(미선택) 같은 기본값을 기대하므로 빈 프로필 위에 덮어씁니다. */
function withEditorDefaults(p: PlayerProfile): PlayerProfile {
  const base = emptyPlayerProfile(p.nickname);
  const filled = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== undefined));
  return { ...base, ...filled, isNew: p.isNew ?? false } as PlayerProfile;
}

// PLAYER 권한 전용 화면입니다. 로그인 쿠키가 없으면 middleware.ts 가 먼저 /login 으로 보냅니다.
export default async function MyProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const locale = (await getLocale()) as Locale;
  // 아직 프로필이 없으면(404) 빈 프로필로 시작합니다. 목업에서는 /me/profile?new=1 로 확인할 수 있습니다.
  const player: PlayerProfile = USE_MOCK
    ? sp.new === "1"
      ? emptyPlayerProfile()
      : mockPlayer
    : await playersApi.get("me").then(withEditorDefaults, (e: unknown) => {
        // 쿠키가 만료됐으면 로그인으로, 선수 프로필이 없는 계정(구단 등)이면 빈 프로필
        if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/me/profile", locale))}`, locale));
        if (e instanceof ApiError && e.status === 404) return emptyPlayerProfile();
        throw e;
      });

  return (
    <>
      {/* 제목 띠 · 본문 폭은 ProfileEditor 가 그립니다 */}
      <ProfileEditor player={player} returnTo={safeNext(sp.next)} />
    </>
  );
}
