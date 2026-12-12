"use client";

import { isRichEmpty } from "@/lib/rich-text";
import { RichText } from "@/components/RichText";
import { AwardRow, HistoryRow, LinkRow } from "./ProfileEditor";
import { GameCharacter, PostingKind, PostingLevel } from "@/lib/types";
import { CharacterChips } from "@/components/CharacterChips";
import { EntityAvatar } from "@/components/EntityAvatar";
import { useTranslations } from "next-intl";
import { useLabel } from "@/i18n/labels";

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
  rank = {},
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
  /** 주요 캐릭터 (#151) */
  picks: GameCharacter[];
  level: PostingLevel;
  game: string;
  position: string;
  /** 가능 포지션 (발로란트 · 롤) — 태그에 "감시자 (전략가 가능)" 로 붙여요 */
  subPositions?: string[];
  /** 단계까지 붙은 표시용 티어 (예: "그랜드마스터 4") */
  tier: string;
  /** 티어 뒤에 붙는 랭크 점수 · 서버 (players.ts › rankExtras 결과, #174) */
  rank?: { points?: string; server?: string };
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
  // 문구는 messages profilePreview, 편집 화면과 같은 말은 profileEditor 를 같이 씁니다 (L-3b, #141)
  const t = useTranslations("profilePreview");
  const pe = useTranslations("profileEditor");
  const L = useLabel();
  const tags = [
    { label: L(level === "PRO" ? "프로" : "아마추어"), tone: "fill" as const },
    { label: game === "all" ? pe("gameUnset") : L(game), tone: "soft" as const },
    ...(roles.includes("PLAYER")
      ? [
          {
            label: position === "all" ? pe("positionUnset") : subPositions.length ? t("withSubs", { pos: L(position), subs: subPositions.map(L).join(" · ") }) : L(position),
            tone: "plain" as const,
          },
          { label: tier === "all" ? pe("tierUnset") : L(tier), tone: "plain" as const },
        ]
      : []),
    ...(roles.includes("STAFF")
      ? [{ label: staffPosition === "all" ? pe("staffUnset") : L(staffPosition), tone: "soft" as const }]
      : []),
    {
      label: openToOffers ? pe("offersOnTag") : pe("offersOffTag"),
      tone: openToOffers ? ("soft" as const) : ("plain" as const),
    },
  ];
  const tagClass = {
    fill: "bg-accent-fill text-accent-fill-ink",
    soft: "bg-accent-soft text-accent",
    plain: "border border-hair bg-surface-2 text-dim",
  } as const;

  const picksLabel =
    game === "발로란트" ? pe("picksVal") : game === "리그 오브 레전드" ? pe("picksLol") : pe("picksOw");

  // 비워두면 노출하지 않습니다
  const facts = [
    ...(roles.includes("PLAYER")
      ? [
          { label: subTiers.length || position !== "all" ? pe("subTier", { pos: position === "all" ? pe("mainPosition") : L(position) }) : pe("currentTier"), value: tier === "all" ? t("unset") : [L(tier), rank.points, rank.server && L(rank.server)].filter(Boolean).join(" · ") },
          ...subTiers.map((x) => ({ label: pe("subTier", { pos: L(x.position) }), value: L(x.text) })),
        ]
      : []),
    ...(roles.includes("PLAYER") && picks.length ? [{ label: picksLabel, value: <CharacterChips small list={picks} /> }] : []),
    ...(roles.includes("STAFF") && staffNote.trim() ? [{ label: pe("duties"), value: staffNote }] : []),
    ...(roles.includes("STAFF")
      ? [{ label: pe("roleStaff"), value: `${staffPosition === "all" ? pe("staffUnset") : L(staffPosition)} · ${L(staffCareer)}` }]
      : []),
    { label: t("region"), value: region === "all" ? t("unset") : L(region) },
    { label: t("age"), value: birthYear.trim() ? t("ageValue", { n: new Date().getFullYear() - Number(birthYear) }) : t("agePrivate") },
    { label: pe("history"), value: t("historyCount", { n: history.length }) },
  ];

  const contactBody = openToOffers
    ? discord.trim() || email.trim()
      ? t("contactOpen", { channels: [discord.trim() && t("chDiscord"), email.trim() && t("chEmail")].filter(Boolean).join(" · ") })
      : t("contactNone")
    : t("contactHidden");

  const emptyBox = "m-0 rounded-control border border-dashed border-hair p-3.5 text-sm text-dim";

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[rgba(16,16,16,.55)] px-4 py-4 sm:py-8">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative w-full max-w-[760px] overflow-hidden rounded-card border border-hair bg-bg shadow-[0_24px_64px_rgba(16,16,16,.28)]">
        <div className="sticky top-0 z-[1] flex flex-wrap items-center gap-3 border-b border-hair bg-surface px-5 py-3.5">
          <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
            {t("badge")}
          </span>
          <span className="text-sm text-dim">{t("note")}</span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex h-9 items-center rounded-control border border-hair px-3.5 text-sm font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            {t("back")}
          </button>
        </div>

        <div className="grid gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap gap-[18px]">
            <EntityAvatar className="tabular flex h-16 w-16 flex-none items-center justify-center rounded-card border border-hair bg-surface-2 text-xl sm:h-20 sm:w-20 font-semibold text-dim" game={game} fallback={(nickname.trim() || "??").slice(0, 2).toUpperCase()} />
            <div className="min-w-0 flex-1 max-sm:basis-full">
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag.label}
                    className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${tagClass[tag.tone]}`}
                  >
                    {tag.label}
                  </span>
                ))}
              </div>
              <h2
                className={`text-[26px] font-extrabold tracking-tighter ${nickname.trim() ? "text-ink" : "text-dim"}`}
              >
                {nickname.trim() || pe("nicknameShown")}
              </h2>
              {/* 공개 프로필과 같이 서식 그대로 (#111) */}
              {isRichEmpty(bio) ? (
                <p className="mt-2 text-[15px] leading-[1.7] text-dim">{t("bioEmpty")}</p>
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
            <h3 className="mb-2.5 text-[17px] font-bold text-ink">{pe("history")}</h3>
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
                        {L(h.role)}
                      </span>
                    )}
                    {h.current && (
                      <span className="rounded-badge bg-accent-soft px-[7px] py-0.5 text-[12px] font-semibold text-accent">
                        {pe("current")}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 text-sm text-dim">{h.note}</span>
                    <span className="tabular flex-none text-[13px] text-dim">{h.period}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={emptyBox}>{t("historyEmpty")}</p>
            )}
          </div>

          <div>
            <h3 className="mb-2.5 text-[17px] font-bold text-ink">{pe("awards")}</h3>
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
                      <span className="mt-0.5 block text-sm text-dim">{a.team || t("solo")}</span>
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
              <p className={emptyBox}>{t("awardsEmpty")}</p>
            )}
          </div>

          <div>
            <h3 className="mb-2.5 text-[17px] font-bold text-ink">{pe("highlight")}</h3>
            {links.length > 0 ? (
              <div className="grid gap-2">
                {links.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center gap-2.5 rounded-control border border-hair bg-surface px-3.5 py-3"
                  >
                    <span className="flex-none rounded-badge border border-hair bg-surface-2 px-2 py-[3px] text-[12px] font-semibold text-dim">
                      {L(l.kind)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                      {l.label.trim() || l.url}
                    </span>
                    <span className="flex-none text-sm text-dim">↗</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={emptyBox}>{t("linksEmpty")}</p>
            )}
          </div>

          <div className="rounded-control border border-hair bg-surface p-4">
            <div className="text-[15px] font-bold text-ink">
              {openToOffers ? t("contactTitle") : t("offersOffTitle")}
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
            {t("keepEditing")}
          </button>
          <button
            type="button"
            onClick={onSave}
            className="inline-flex h-10 items-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            {t("saveAsIs")}
          </button>
        </div>
      </div>
    </div>
  );
}
