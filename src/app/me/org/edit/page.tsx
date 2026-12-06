import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { toOrgFormValues } from "@/lib/orgs";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { OrgOnboardingForm } from "@/components/me/OrgOnboardingForm";
import { ApiError, OrgVerification, USE_MOCK, auth, orgs } from "@/lib/api";
import { mockOrgProfile } from "@/lib/mock-org-profile";
import { OrgProfile } from "@/lib/types";

export async function generateMetadata() {
  const t = await getTranslations("orgForm.editPage");
  return { title: t("metaTitle") };
}

// ORG 소유자 전용 화면입니다. 로그인 쿠키가 없으면 middleware.ts 가 먼저 /login 으로 보냅니다.
// 서버 모드: GET /api/orgs/me (OrgSummary — id · 인증 상태) → GET /api/orgs/{id} (OrgProfile) 를 초기값으로.
// /api/orgs/me 는 프로필이 아니라 요약을 주므로 프로필은 진짜 id 로 받습니다.
// 쿠키 만료 → 로그인, 구단 계정이 아니거나 등록 전 → 구단 계정 만들기
const VERIFICATIONS: OrgVerification[] = ["NONE", "PENDING", "VERIFIED", "REJECTED"];

async function loadOrg(mockStatus?: string): Promise<{ org: OrgProfile; verification: OrgVerification }> {
  // 목업: ?status=PENDING · REJECTED · NONE 으로 인증 칸 상태를 바꿔 볼 수 있습니다 (기본 VERIFIED)
  if (USE_MOCK) {
    const v = VERIFICATIONS.find((s) => s === mockStatus) ?? "VERIFIED";
    return { org: { ...mockOrgProfile, verified: v === "VERIFIED" }, verification: v };
  }
  const locale = (await getLocale()) as Locale;
  const who = await auth.me().catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/me/org/edit", locale))}`, locale));
    throw e;
  });
  if (who.role !== "ORG") redirect(localePath("/me/org/new", locale));
  const summary = await orgs.me();
  // 활동 지역은 등록할 때 꼭 넣는 값 — 없으면 아직 등록 전
  if (!summary.region) redirect(localePath("/me/org/new", locale));
  const org = await orgs.get(summary.orgId);
  return { org, verification: summary.verification };
}

export default async function EditOrgPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { org, verification: verifyStatus } = await loadOrg((await searchParams).status);
  const t = await getTranslations("orgForm.editPage");
  const badge = t(verifyStatus);

  return (
    <>
      <FormTitleBand>
        <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
          <Link href="/me/org" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
            {t("crumb")}
          </Link>
          <span>›</span>
          <span className="text-ink">{t("title")}</span>
        </nav>

        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-0">
            <span
              className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                verifyStatus === "VERIFIED" || verifyStatus === "PENDING"
                  ? "bg-accent-soft text-accent"
                  : verifyStatus === "REJECTED"
                    ? "border border-danger bg-danger-soft text-danger"
                    : "border border-hair bg-surface-2 text-dim"
              }`}
            >
              {badge}
            </span>
            <h1 className="mt-3 text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{t("title")}</h1>
            <p className="mt-1.5 text-[15px] leading-relaxed text-dim">
              {t("lead")}
            </p>
          </div>
          <Link
            href={`/orgs/${org.orgId}`}
            className="ml-auto inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            style={GLASS_BG}
          >
            {t("viewPublic")}
          </Link>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">

        <OrgOnboardingForm
          mode="edit"
          orgId={org.orgId}
          verifyStatus={verifyStatus}
          initial={toOrgFormValues(org)}
        />
      </main>
    </>
  );
}
