"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePlainPathname } from "@/i18n/navigation";
import { badgeOf, Translation } from "@/lib/translation";
import { KoreanOriginalLink } from "./KoreanOriginalLink";

// AI 번역 라벨 (#194) — 영어 화면에서만 보여요. 한국어 화면은 아무것도 안 그려요.
// 번역됨: "AI translation · View Korean original" (누르면 같은 화면의 한국어 주소로)
// 번역 없음: "Korean only" — 글쓴이가 한국어로만 올린 글
export function TranslationNote({ value, className = "" }: { value: { translation?: Translation }; className?: string }) {
  const t = useTranslations("translation");
  const english = useLocale() === "en";
  const path = usePlainPathname();
  const badge = badgeOf(value, english);
  if (!badge) return null;
  if (badge === "KO_ONLY") {
    return (
      <span className={`inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2 py-0.5 text-[12px] font-semibold text-dim ${className}`}>
        {t("koOnly")}
      </span>
    );
  }
  return (
    <p className={`text-[13px] text-dim ${className}`}>
      <span className="font-semibold">{t("ai")}</span>
      {" · "}
      <KoreanOriginalLink href={path}>{t("original")}</KoreanOriginalLink>
    </p>
  );
}

/** 목록 카드용 작은 배지 — 번역됨 "AI translated" / 번역 없음 "Korean only" */
export function TranslationBadge({ value }: { value: { translation?: Translation } }) {
  const t = useTranslations("translation");
  const badge = badgeOf(value, useLocale() === "en");
  if (!badge) return null;
  return (
    <span className="flex-none rounded-badge border border-hair bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold text-dim">
      {t(badge === "AI" ? "aiShort" : "koOnly")}
    </span>
  );
}
