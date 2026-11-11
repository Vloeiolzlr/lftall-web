import { toPayload } from "@/lib/apply-questions";
import { isRichEmpty } from "@/lib/rich-text";
import { CAREERS } from "@/lib/postings";
import { EmploymentType, GameTitle, JobPostingDetail, Organization, PostingSection } from "@/lib/types";
import type { PostingFormValues } from "@/components/postings/PostingForm";

/** 미리보기 창에 보여 줄 구단 — 로고 · 인증 배지 · 지역 · 종목 (없으면 이름만) */
export type PreviewOrg = Partial<Pick<Organization, "orgId" | "logoUrl" | "verified" | "region" | "gameTitles" | "founded" | "roster" | "titles">>;

/** 폼 블록 → 상세 화면 sections — 비어 있는 블록은 빼요 (서버 저장과 같은 기준) */
function toSections(blocks: PostingFormValues["blocks"]): PostingSection[] {
  const out: PostingSection[] = [];
  for (const b of blocks) {
    const heading = b.heading.trim();
    if (!heading) continue;
    if (b.kind === "text") {
      if (!isRichEmpty(b.body)) out.push({ heading, kind: "text", body: b.body });
    } else if (b.kind === "image") {
      // 아직 안 올린 사진은 브라우저 안 주소(objectURL) 그대로 보여 줘요
      if (b.imageUrl) out.push({ heading, kind: "image", imageUrl: b.imageUrl, caption: b.caption?.trim() || undefined });
    } else {
      const items = b.items.map((i) => i.trim()).filter(Boolean);
      if (items.length) out.push({ heading, kind: "list", items });
    }
  }
  return out;
}

/** 작성 중인 폼 값 → 공고 상세 응답 모양. 「지원자 화면 미리보기」 창 전용이라 서버로 보내지 않아요 */
export function toPreviewPosting(
  v: PostingFormValues,
  ctx: { orgName: string; org?: PreviewOrg; postingId?: string; createdAt?: string }
): JobPostingDetail {
  const staff = v.kind === "STAFF";
  const now = new Date().toISOString();
  return {
    postingId: ctx.postingId ?? "preview",
    title: v.title.trim() || "공고 제목이 여기에 표시됩니다",
    gameTitle: (v.game === "all" ? "게임 미정" : v.game) as GameTitle,
    kind: v.kind,
    position: v.positions[0] ?? (staff ? "직무 미정" : "포지션 미정"),
    positions: v.positions.length ? v.positions : [staff ? "직무 미정" : "포지션 미정"],
    // 선수는 티어 이름, 스태프는 "경력 3년 이상" (무관이면 비움)
    requiredTier: staff ? (v.career === CAREERS[0] ? undefined : `경력 ${v.career}`) : v.tier === "all" ? undefined : v.tier,
    employmentType: v.employmentType as EmploymentType,
    employmentDetail: v.employmentType === "기타" ? v.employmentDetail.trim() || undefined : undefined,
    level: v.level,
    region: v.region === "all" ? "지역 미정" : v.region,
    description: "",
    status: "OPEN",
    deadline: v.always || !v.deadline ? undefined : v.deadline,
    createdAt: ctx.createdAt ?? now,
    org: {
      orgId: ctx.org?.orgId ?? "preview",
      name: ctx.orgName,
      gameTitles: ctx.org?.gameTitles ?? [],
      region: ctx.org?.region ?? (v.region === "all" ? "" : v.region),
      logoUrl: ctx.org?.logoUrl,
      verified: ctx.org?.verified ?? false,
      founded: ctx.org?.founded,
      roster: ctx.org?.roster,
      titles: ctx.org?.titles,
      discord: v.discord.trim() || undefined,
      email: v.email.trim() || undefined,
    },
    sections: toSections(v.blocks),
    views: 0,
    // 새 질문은 id 가 비어 있어요 → 화면 key 로 임시 id
    questions: toPayload(v.questions).map((q, i) => ({ ...q, id: q.id || `preview-${v.questions[i].key}` })),
    otherPostings: [],
  };
}
