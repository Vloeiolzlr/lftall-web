import { notFound } from "next/navigation";
import { OrgProfileView } from "@/components/orgs/OrgProfileView";
import { mockOrgProfile, mockOrgPostings } from "@/lib/mock-org-profile";

// TODO: GET /api/orgs/{id} + GET /api/orgs/{id}/postings
// 비로그인 응답에서는 discord·email 을 제외해서 내려주세요(README 의 게이팅 계약 참고).
export default async function OrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // 목업 단계에서는 o1 만 존재합니다.
  if (id !== mockOrgProfile.orgId) notFound();

  return (
    <>
      <OrgProfileView org={mockOrgProfile} postings={mockOrgPostings} />
    </>
  );
}
