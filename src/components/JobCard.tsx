import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import { formatFullDay } from "@/i18n/format";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { JobPosting } from "@/lib/types";
import { ddayLabel, postingPositions } from "@/lib/postings";
import { Badge } from "./ui/Badge";
import { EntityAvatar } from "@/components/EntityAvatar";
import { TranslationBadge } from "@/components/TranslationNote";
import { overlay } from "@/lib/translation";

const ddayTone = { urgent: "danger", closed: "neutral", neutral: "neutral" } as const;

export function JobCard({ posting: raw }: { posting: JobPosting }) {
  const t = useTranslations("postings");
  const locale = useLocale() as Locale;
  // 영어 화면이면 AI 번역 제목 (#194). 서버 모드는 api 가 이미 바꿔서 오고, 목업은 여기서 바꿔요 (두 번 해도 같음)
  const posting = locale === "en" ? overlay(raw) : raw;
  const L = useLabel();
  const dday = ddayLabel(posting);
  const pro = posting.level === "PRO";

  return (
    <Link
      href={`/postings/${posting.postingId}`}
      className="flex gap-3 border-b border-hair p-4 transition-[background-color] duration-200 ease-lfall last:border-b-0 hover:bg-surface-2 sm:gap-3.5"
    >
      <EntityAvatar className="flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[12px] font-semibold text-dim" src={posting.org.logoUrl} game={posting.gameTitle} fallback={posting.org.name.slice(0, 3).toUpperCase()} />

      <span className="min-w-0 flex-1">
        <span className="mb-1 flex items-center gap-1.5">
          <strong className="truncate text-[16px] font-bold text-ink sm:text-[17px]">{posting.title}</strong>
          {posting.org.verified && (
            <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent">
              {t("verified")}
            </span>
          )}
          <TranslationBadge value={posting} />
        </span>
        <span className="mb-2 block text-[15px] text-dim">{posting.org.name}</span>
        <span className="flex flex-wrap gap-1.5">
          {/* 좁은 화면(640px 미만)은 오른쪽 마감 칸을 숨기고 D-day 를 배지 줄 맨 앞에 둡니다 */}
          <Badge tone={ddayTone[dday.tone]} className="sm:hidden">
            {L(dday.label)}
          </Badge>
          <span
            className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
              pro ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
            }`}
          >
            {L(pro ? "프로" : "아마추어")}
          </span>
          <Badge tone="accent">{L(posting.gameTitle)}</Badge>
          {postingPositions(posting).map((p) => (
            <Badge key={p}>{L(p)}</Badge>
          ))}
          {posting.requiredTier && <Badge>{L(posting.requiredTier)}</Badge>}
          <Badge>{L(posting.region)}</Badge>
          <Badge>{L(posting.employmentType)}</Badge>
        </span>
      </span>

      <span className="hidden flex-none flex-col items-end gap-2 text-right sm:flex">
        <Badge tone={ddayTone[dday.tone]}>{L(dday.label)}</Badge>
        <span className="text-[13px] text-dim">
          {posting.deadline ? t("closesOn", { date: locale === "ko" ? posting.deadline : formatFullDay(`${posting.deadline}T00:00:00`, locale) }) : "#OPEN"}
        </span>
      </span>
    </Link>
  );
}
