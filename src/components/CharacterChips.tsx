"use client";

// 주요 요원 · 영웅 · 챔피언 칩 (lftall-web #151, lftall-api #163) — 프로필 · 선수 찾기 카드 · 미리보기.
// 영어 화면은 nameEn. 서버는 선수 줄에 늘 characters 를 주고, 목업(characters 없음)은 예전 picks 글을 목업 목록과 맞춰 칩으로 보여 줘요
import { useLocale } from "next-intl";
import { characterName, mockCharacters } from "@/lib/characters";
import { GameCharacter, GameTitle } from "@/lib/types";

/** characters 가 있으면 그대로, 없으면(목업) picks "라인하르트 · 시그마" 를 목록 이름과 맞춤 */
export function charactersOf(game: GameTitle, characters?: GameCharacter[], picks?: string): GameCharacter[] {
  if (characters) return characters;
  if (!picks?.trim()) return [];
  const list = mockCharacters(game) ?? [];
  return picks
    .split(/\s*[·,]\s*/)
    .filter(Boolean)
    .map((name) => list.find((c) => c.name === name) ?? { id: name, name, nameEn: name });
}

export function CharacterChips({
  list,
  small = false,
  oneLine = false,
}: {
  list: GameCharacter[];
  small?: boolean;
  /** 한 줄로만 — 칸이 좁으면 칩마다 글자를 줄여 … (선수 찾기 카드) */
  oneLine?: boolean;
}) {
  const locale = useLocale();
  if (!list.length) return null;
  return (
    <span className={`flex items-center gap-1 ${oneLine ? "min-w-0 flex-nowrap overflow-hidden" : "flex-wrap"}`}>
      {list.map((c) => (
        <span
          key={c.id}
          title={characterName(c, locale)}
          className={`items-center rounded-full bg-accent-soft font-semibold text-accent ${
            oneLine ? "min-w-0 shrink truncate" : "inline-flex"
          } ${small ? "px-2 py-0.5 text-[13px]" : "px-2.5 py-0.5 text-[14px]"}`}
        >
          {characterName(c, locale)}
        </span>
      ))}
    </span>
  );
}
