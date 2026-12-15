"use client";

import { useTranslations } from "next-intl";
import { JobPosting, JobPostingDetail, PostingSection } from "@/lib/types";
import { CAREERS, GAMES, STAFF_POSITIONS } from "@/lib/postings";
import { toIso } from "@/components/ui/DatePicker";
import { toDrafts } from "@/lib/apply-questions";
import { PostingForm, PostingFormValues } from "./PostingForm";
import type { PreviewOrg } from "@/lib/posting-preview";

/** 상세 응답의 sections[] 를 폼 블록으로 되돌립니다 */
function toBlocks(sections: PostingSection[] | undefined): PostingFormValues["blocks"] | null {
  if (!sections || sections.length === 0) return null;
  return sections.map((s, i) => ({
    id: i + 1,
    kind: s.kind ?? (s.imageUrl ? "image" : s.items ? "list" : "text"),
    heading: s.heading,
    body: s.body ?? "",
    items: s.items ?? [""],
    imageUrl: s.imageUrl,
    caption: s.caption,
  }));
}

/** GET /api/postings/{id} 응답 → 폼 초기값 */
export function toFormValues(posting: JobPosting | JobPostingDetail): PostingFormValues {
  // 서버는 kind 를 줍니다. 목업 중 kind 가 없는 공고는 직무 이름으로 판단
  const isStaff = posting.kind ? posting.kind === "STAFF" : STAFF_POSITIONS.includes(posting.position);
  const game = GAMES.includes(posting.gameTitle) ? posting.gameTitle : "all";
  const tierText = posting.requiredTier ?? "";
  // 스태프 공고는 requiredTier 자리에 경력이 들어옵니다 ("경력 3년 이상")
  const career = isStaff ? CAREERS.find((c) => tierText.includes(c)) ?? CAREERS[0] : CAREERS[0];

  return {
    title: posting.title,
    level: posting.level,
    game,
    kind: isStaff ? "STAFF" : "PLAYER",
    // 예전 응답 · 목업은 positions 가 없어요 → [position]
    positions: posting.positions?.length ? posting.positions : posting.position ? [posting.position] : [],
    tier: isStaff ? "all" : tierText.replace(/\s*이상$/, "") || "all",
    career,
    employmentType: posting.employmentType,
    employmentDetail: posting.employmentDetail ?? "",
    region: posting.region,
    deadline: posting.deadline ?? "",
    always: !posting.deadline,
    // 연락처는 상세 응답(Organization)에만 있어요
    discord: ("discord" in posting.org ? posting.org.discord : undefined) ?? "",
    email: ("email" in posting.org ? posting.org.email : undefined) ?? "",
    blocks:
      toBlocks((posting as JobPostingDetail).sections) ?? [
        { id: 1, kind: "list", heading: "이런 선수를 찾습니다", body: "", items: ["", ""] },
        { id: 2, kind: "text", heading: "전형 절차", body: "", items: [""] },
      ],
    questions: toDrafts((posting as JobPostingDetail).questions),
    translateEn: (posting as JobPostingDetail).translateEn ?? false,
  };
}

/** managed = 대신 올린 공고 (lftall-api #110) — 관리자 수정 화면. 지원 링크 · 원문은 상세 응답에서, 허락 메모는 따로 받아요 */
export function PostingEditor({ posting, managed }: { posting: JobPosting | JobPostingDetail; managed?: { permissionNote: string } }) {
  const d = posting as JobPostingDetail;
  return (
    <PostingForm
      mode="edit"
      postingId={posting.postingId}
      orgName={posting.org.name}
      orgGames={"gameTitles" in posting.org ? posting.org.gameTitles : undefined}
      org={posting.org}
      initialStatus={posting.status === "CLOSED" ? "CLOSED" : "OPEN"}
      initial={toFormValues(posting)}
      managed={
        managed && {
          extra: { externalApplyUrl: d.externalApplyUrl ?? "", sourceUrl: d.sourceUrl ?? "", permissionNote: managed.permissionNote },
        }
      }
    />
  );
}

/** "복제해서 새 공고" — 내 공고 내용을 채운 등록 폼. 제목 뒤에 (복사), 마감일은 3주 뒤로 새로 잡습니다 */
export function PostingCopyForm({ posting, orgName, orgGames, org }: { posting: JobPosting | JobPostingDetail; orgName: string; orgGames?: string[]; org?: PreviewOrg }) {
  const t = useTranslations("postingForm");
  const base = toFormValues(posting);
  return (
    <PostingForm
      mode="create"
      orgName={orgName}
      orgGames={orgGames}
      org={org}
      initial={{
        ...base,
        title: `${base.title}${t("copySuffix")}`,
        deadline: base.always ? "" : toIso(new Date(Date.now() + 21 * 86400000)),
      }}
    />
  );
}
