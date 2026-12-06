import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { ApiError, auth, tournaments, USE_MOCK } from "@/lib/api";
import { TournamentFormView } from "@/components/tournaments/TournamentFormView";

export async function generateMetadata() {
  const t = await getTranslations("tournamentForm");
  return { title: t("metaEdit"), robots: { index: false } };
}

// 등록자만 — 남의 글이면 404 (서버도 404)
export default async function TournamentEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = (await getLocale()) as Locale;
  if (!USE_MOCK) {
    await auth.me().catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath(`/tournaments/${id}/edit`, locale))}`, locale));
      throw e;
    });
  }
  const t = await tournaments.get(id).catch((e: unknown) => {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  });
  if (!t || !t.mine) notFound();
  return <TournamentFormView initial={t} />;
}
