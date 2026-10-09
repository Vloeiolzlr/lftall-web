import Link from "next/link";
import { OrgTier } from "@/lib/orgs";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { OrgOnboardingForm, OrgFormValues } from "@/components/me/OrgOnboardingForm";
import { mockOrgProfile } from "@/lib/mock-org-profile";
import { GameTitle } from "@/lib/types";
import { GAMES } from "@/lib/postings";

export const metadata = { title: "구단 정보 수정 · LFTALL" };

// ORG 소유자 전용 화면입니다.
// TODO: 세션 orgId 로 GET /api/orgs/{id} 를 받아 초기값으로 넘기고,
//       권한이 없으면 /login?next=/me/org/edit 로 보내세요.
function toFormValues(): OrgFormValues {
  const o = mockOrgProfile;
  return {
    name: o.name,
    level: o.level,
    game: (GAMES.includes(o.gameTitle) ? o.gameTitle : "all") as "all" | GameTitle,
    // 예전 데이터(실제 리그 이름)는 프로 → 1부, 아마추어 → 아마추어로 맞춥니다
    league: (["TIER1", "TIER2", "AMATEUR"].includes(o.league) ? o.league : o.level === "PRO" ? "TIER1" : "AMATEUR") as OrgTier,
    region: o.region || "all",
    founded: o.founded.replace(/[^0-9]/g, ""),
    intro: o.intro,
    discord: o.discord ?? "",
    email: o.email ?? "",
    links: o.links.map((l, i) => ({ id: i + 1, kind: l.kind, url: l.url ?? "" })),
    verify: "LATER",
    verifyRef: "",
  };
}

export default function EditOrgPage() {
  const org = mockOrgProfile;
  const verifyStatus = org.verified ? "VERIFIED" : "NONE";

  return (
    <>
      <FormTitleBand>
        <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
          <Link href="/me/org" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
            구단 관리
          </Link>
          <span>›</span>
          <span className="text-ink">구단 정보 수정</span>
        </nav>

        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-0">
            <span
              className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                org.verified
                  ? "bg-accent-soft text-accent"
                  : "border border-hair bg-surface-2 text-dim"
              }`}
            >
              {org.verified ? "인증 구단" : "미인증"}
            </span>
            <h1 className="mt-3 text-[32px] font-extrabold tracking-tighter text-ink">구단 정보 수정</h1>
            <p className="mt-1.5 text-[15px] leading-relaxed text-dim">
              여기서 고친 내용이 구단 프로필과 공고의 구단 정보에 함께 반영됩니다.
            </p>
          </div>
          <Link
            href={`/orgs/${org.orgId}`}
            className="ml-auto inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            style={GLASS_BG}
          >
            공개 프로필 보기
          </Link>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-6 pb-24 pt-7">

        <OrgOnboardingForm
          mode="edit"
          orgId={org.orgId}
          verifyStatus={verifyStatus}
          initial={toFormValues()}
        />
      </main>
    </>
  );
}
