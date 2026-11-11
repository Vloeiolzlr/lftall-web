"use client";

import { isRichEmpty } from "@/lib/rich-text";
import { RichText } from "@/components/RichText";
import { AwardRow, HistoryRow, LinkRow } from "./ProfileEditor";
import { PostingKind, PostingLevel } from "@/lib/types";
import { EntityAvatar } from "@/components/EntityAvatar";

// 저장하지 않은 편집 내용을 "구단이 보는 화면"으로 보여주는 모달.
// 페이지를 떠나지 않으므로 편집 상태가 유지됩니다.
export function ProfilePreviewModal({
  onClose,
  onSave,
  nickname,
  bio,
  roles,
  staffPosition,
  staffCareer,
  staffNote,
  picks,
  level,
  game,
  position,
  subPositions = [],
  tier,
  subTiers = [],
  region,
  birthYear,
  openToOffers,
  discord,
  email,
  history,
  awards,
  links,
}: {
  onClose: () => void;
  onSave: () => void;
  nickname: string;
  bio: string;
  roles: PostingKind[];
  staffPosition: string;
  staffCareer: string;
  staffNote: string;
  picks: string;
  level: PostingLevel;
  game: string;
  position: string;
  /** 가능 포지션 (발로란트 · 롤) — 태그에 "감시자 (전략가 가능)" 로 붙여요 */
  subPositions?: string[];
  /** 단계까지 붙은 표시용 티어 (예: "그랜드마스터 4") */
  tier: string;
  /** 다른 포지션 티어 (오버워치) */
  subTiers?: { position: string; text: string }[];
  region: string;
  birthYear: string;
  openToOffers: boolean;
  discord: string;
  email: string;
  history: HistoryRow[];
  awards: AwardRow[];
  links: LinkRow[];
}) {
  const tags = [
    { label: level === "PRO" ? "프로" : "아마추어", tone: "fill" as const },
    { label: game === "all" ? "게임 미정" : game, tone: "soft" as const },
    ...(roles.includes("PLAYER")
      ? [
          {
            label: position === "all" ? "포지션 미정" : subPositions.length ? `${position} (${subPositions.join(" · ")} 가능)` : position,
            tone: "plain" as const,
          },
          { label: tier === "all" ? "티어 미정" : tier, tone: "plain" as const },
        ]
      : []),
    ...(roles.includes("STAFF")
      ? [{ label: staffPosition === "all" ? "직무 미정" : staffPosition, tone: "soft" as const }]
      : []),
    {
      label: openToOffers ? "제안 받는 중" : "제안 받지 않음",
      tone: openToOffers ? ("soft" as const) : ("plain" as const),
    },
  ];
  const tagClass = {
    fill: "bg-accent-fill text-accent-fill-ink",
    soft: "bg-accent-soft text-accent",
    plain: "border border-hair bg-surface-2 text-dim",
  } as const;

  const picksLabel =
    game === "발로란트" ? "주요 요원" : game === "리그 오브 레전드" ? "주요 챔피언" : "주요 영웅";

  // 비워두면 노출하지 않습니다
  const facts = [
    ...(roles.includes("PLAYER")
      ? [
          { label: subTiers.length || position !== "all" ? `${position === "all" ? "주 포지션" : position} 티어` : "현재 티어", value: tier === "all" ? "미정" : tier },
          ...subTiers.map((x) => ({ label: `${x.position} 티어`, value: x.text })),
        ]
      : []),
    ...(roles.includes("PLAYER") && picks.trim() ? [{ label: picksLabel, value: picks }] : []),
    ...(roles.includes("STAFF") && staffNote.trim() ? [{ label: "주요 업무", value: staffNote }] : []),
    ...(roles.includes("STAFF")
      ? [{ label: "스태프", value: `${staffPosition === "all" ? "직무 미정" : staffPosition} · ${staffCareer}` }]
      : []),
    { label: "지역", value: region === "all" ? "미정" : region },
    { label: "나이", value: birthYear.trim() ? `${new Date().getFullYear() - Number(birthYear)}세` : "비공개" },
    { label: "소속 이력", value: `${history.length}팀` },
  ];

  const contactBody = openToOffers
    ? discord.trim() || email.trim()
      ? `구단에게 ${[discord.trim() && "디스코드", email.trim() && "이메일"].filter(Boolean).join(" · ")} 채널이 공개됩니다.`
      : "연락 채널을 채우지 않으면 구단이 연락할 방법이 없습니다."
    : "선수 찾기 목록에서 숨겨지고 연락 채널도 가려집니다.";

  const emptyBox = "m-0 rounded-control border border-dashed border-hair p-3.5 text-sm text-dim";

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[rgba(16,16,16,.55)] px-4 py-4 sm:py-8">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative w-full max-w-[760px] overflow-hidden rounded-card border border-hair bg-bg shadow-[0_24px_64px_rgba(16,16,16,.28)]">
        <div className="sticky top-0 z-[1] flex flex-wrap items-center gap-3 border-b border-hair bg-surface px-5 py-3.5">
          <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
            미리보기
          </span>
          <span className="text-sm text-dim">저장하지 않은 내용까지 반영된 화면입니다</span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex h-9 items-center rounded-control border border-hair px-3.5 text-sm font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            편집으로 돌아가기
          </button>
        </div>

        <div className="grid gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap gap-[18px]">
            <EntityAvatar className="tabular flex h-16 w-16 flex-none items-center justify-center rounded-card border border-hair bg-surface-2 text-xl sm:h-20 sm:w-20 font-semibold text-dim" game={game} fallback={(nickname.trim() || "??").slice(0, 2).toUpperCase()} />
            <div className="min-w-0 flex-1 max-sm:basis-full">
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t.label}
                    className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${tagClass[t.tone]}`}
                  >
                    {t.label}
                  </span>
                ))}
              </div>
              <h2
                className={`text-[26px] font-extrabold tracking-tighter ${nickname.trim() ? "text-ink" : "text-dim"}`}
              >
                {nickname.trim() || "닉네임"}
              </h2>
              {/* 공개 프로필과 같이 서식 그대로 (#111) */}
              {isRichEmpty(bio) ? (
                <p className="mt-2 text-[15px] leading-[1.7] text-dim">자기소개를 채우면 이 자리에 표시됩니다.</p>
              ) : (
                <RichText text={bio} className="mt-2 text-[15px] leading-[1.7] text-dim" />
              )}
              <div className="mt-3.5 flex flex-wrap gap-2">
                {facts.map((q) => (
                  <span
                    key={q.label}
                    className="flex items-baseline gap-1.5 rounded-control border border-hair bg-surface px-3 py-[7px]"
                  >
                    <span className="text-[13px] text-dim">{q.label}</span>
                    <span className="tabular text-sm font-semibold text-ink">{q.value}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-2.5 text-[17px] font-bold text-ink">소속 이력</h3>
            {history.length > 0 ? (
              <div className="border-t border-hair">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-baseline gap-2.5 border-b border-hair py-[11px]"
                  >
                    <strong className="text-[15px] font-bold text-ink">{h.teamName}</strong>
                    {h.role && (
                      <span
                        className={`rounded-badge px-2 py-0.5 text-[12px] font-semibold ${
                          h.role === "선수"
                            ? "border border-hair bg-surface-2 text-dim"
                            : "bg-accent-soft text-accent"
                        }`}
                      >
                        {h.role}
                      </span>
                    )}
                    {h.current && (
                      <span className="rounded-badge bg-accent-soft px-[7px] py-0.5 text-[12px] font-semibold text-accent">
                        현 소속
                      </span>
                    )}
                    <span className="min-w-0 flex-1 text-sm text-dim">{h.note}</span>
                    <span className="tabular flex-none text-[13px] text-dim">{h.period}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={emptyBox}>아직 소속 이력이 없습니다 — 채우면 이 자리에 표시됩니다.</p>
            )}
          </div>

          <div>
            <h3 className="mb-2.5 text-[17px] font-bold text-ink">주요 성적</h3>
            {awards.length > 0 ? (
              <div className="border-t border-hair">
                {awards.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-baseline gap-2.5 border-b border-hair py-[11px]"
                  >
                    <span className="tabular w-11 flex-none text-sm text-dim">{a.year || "—"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-ink">{a.event}</span>
                      <span className="mt-0.5 block text-sm text-dim">{a.team || "개인"}</span>
                    </span>
                    <span
                      className={`inline-flex flex-none items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                        a.highlight ? "bg-accent-soft text-accent" : "border border-hair bg-surface-2 text-dim"
                      }`}
                    >
                      {a.result}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={emptyBox}>아직 등록한 성적이 없습니다 — 스카우트가 가장 먼저 확인하는 항목입니다.</p>
            )}
          </div>

          <div>
            <h3 className="mb-2.5 text-[17px] font-bold text-ink">하이라이트</h3>
            {links.length > 0 ? (
              <div className="grid gap-2">
                {links.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center gap-2.5 rounded-control border border-hair bg-surface px-3.5 py-3"
                  >
                    <span className="flex-none rounded-badge border border-hair bg-surface-2 px-2 py-[3px] text-[12px] font-semibold text-dim">
                      {l.kind}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                      {l.label.trim() || l.url}
                    </span>
                    <span className="flex-none text-sm text-dim">↗</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={emptyBox}>아직 링크가 없습니다 — 하이라이트가 있는 프로필이 훨씬 많이 열립니다.</p>
            )}
          </div>

          <div className="rounded-control border border-hair bg-surface p-4">
            <div className="text-[15px] font-bold text-ink">
              {openToOffers ? "영입 문의" : "지금은 영입 제안을 받지 않습니다"}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">{contactBody}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 border-t border-hair bg-surface px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-bold text-accent-fill-ink"
          >
            편집 계속하기
          </button>
          <button
            type="button"
            onClick={onSave}
            className="inline-flex h-10 items-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            이대로 저장
          </button>
        </div>
      </div>
    </div>
  );
}
