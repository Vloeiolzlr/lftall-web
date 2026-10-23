import Link from "next/link";
import { JobPosting } from "@/lib/types";
import { ddayLabel, postingPositions } from "@/lib/postings";
import { Badge } from "./ui/Badge";
import { EntityAvatar } from "@/components/EntityAvatar";

const ddayTone = { urgent: "danger", closed: "neutral", neutral: "neutral" } as const;

export function JobCard({ posting }: { posting: JobPosting }) {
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
              인증
            </span>
          )}
          {posting.org.managed && (
            <span className="flex-none rounded-badge border border-hair bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold text-dim">
              운영자 등록
            </span>
          )}
        </span>
        <span className="mb-2 block text-[15px] text-dim">{posting.org.name}</span>
        <span className="flex flex-wrap gap-1.5">
          {/* 좁은 화면(640px 미만)은 오른쪽 마감 칸을 숨기고 D-day 를 배지 줄 맨 앞에 둡니다 */}
          <Badge tone={ddayTone[dday.tone]} className="sm:hidden">
            {dday.label}
          </Badge>
          <span
            className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
              pro ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
            }`}
          >
            {pro ? "프로" : "아마추어"}
          </span>
          <Badge tone="accent">{posting.gameTitle}</Badge>
          {postingPositions(posting).map((p) => (
            <Badge key={p}>{p}</Badge>
          ))}
          {posting.requiredTier && <Badge>{posting.requiredTier}</Badge>}
          <Badge>{posting.region}</Badge>
          <Badge>{posting.employmentType}</Badge>
        </span>
      </span>

      <span className="hidden flex-none flex-col items-end gap-2 text-right sm:flex">
        <Badge tone={ddayTone[dday.tone]}>{dday.label}</Badge>
        <span className="text-[13px] text-dim">
          {posting.deadline ? `${posting.deadline} 마감` : "#OPEN"}
        </span>
      </span>
    </Link>
  );
}
