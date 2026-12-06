import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { RecruitForm } from "@/components/clans/RecruitForm";
import { ApiError, getRecruitClan } from "@/lib/api";

export async function generateMetadata() {
  const t = await getTranslations("recruitForm");
  return { title: t("metaNew") };
}

// 클랜장 · 운영진만 — 로그인이 풀렸으면 /login, 관리하는 인증 클랜이 없으면(서버 404) /me/clan 안내로
export default async function RecruitNewPage() {
  const locale = (await getLocale()) as Locale;
  const clan = await getRecruitClan(null).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/clans/recruit/new", locale))}`, locale));
    if (e instanceof ApiError && e.status === 404) redirect(localePath("/me/clan", locale));
    throw e;
  });
  return <RecruitForm clan={clan} />;
}
