import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileEditor } from "@/components/me/ProfileEditor";
import { OrgOnboardingForm } from "@/components/me/OrgOnboardingForm";
import { OrgHidePanel } from "@/components/admin/OrgHidePanel";
import { ApiError, getMemberProfile } from "@/lib/api";
import { toOrgFormValues } from "@/lib/orgs";

export const metadata = { title: "회원 프로필 수정 · 관리자 · LFTALL" };

// 회원 관리 → "프로필 수정" (lftall-api #100). 회원이 쓰는 수정 화면을 관리자 모드로 그대로 엽니다.
// 서버 모드: GET /api/admin/members/{id}/profile → 선수면 ProfileEditor, 구단이면 구단 수정 폼.
// 저장은 PATCH 같은 주소 (사유 필수 · 처리 기록 · 회원 알림). 없는 회원 · 관리자 계정은 404
// 구단이면 위에 숨기기 · 다시 보이기 칸 (lftall-api #193). 목업은 ?hidden=1 이면 숨긴 구단
export default async function AdminMemberProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ hidden?: string }>;
}) {
  const { id } = await params;
  const { hidden } = await searchParams;
  const profile = await getMemberProfile(null, id, hidden === "1").catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });

  if (profile.kind === "PLAYER" && profile.player) {
    return <ProfileEditor player={profile.player} adminMemberId={id} />;
  }
  if (!profile.org) notFound();
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
      <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
        <Link href="/admin/members" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
          회원 관리
        </Link>
        <span>›</span>
        <span className="text-ink">구단 정보 수정</span>
      </nav>
      <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">구단 정보 수정</h1>
      <p className="mb-6 mt-1.5 text-[15px] leading-relaxed text-dim">
        관리자 모드 · 저장하면 처리 기록에 남고 회원에게 알림이 가요. 로고는 지우기만 할 수 있어요.
      </p>
      <OrgHidePanel memberId={id} orgName={profile.org.name} hidden={profile.orgHidden} />
      <OrgOnboardingForm mode="edit" orgId={profile.org.orgId} initial={toOrgFormValues(profile.org)} adminMemberId={id} />
    </main>
  );
}
