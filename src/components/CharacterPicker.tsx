"use client";

// 주요 요원 · 영웅 · 챔피언 고르기 (lftall-web #151, lftall-api #163) — 검색창 + 칩, 최대 3개.
// 한글 · 영어 · 초성("ㅋㄹㅋ")으로 찾고 띄어쓰기 · 점은 무시. 오버워치 · 발로란트는 칸을 누르면 전체 목록, LoL 은 글자를 쳐야 후보.
// 고른 칩은 입력칸 앞에 붙고 × 로 빼요. 빈 칸에서 Backspace = 마지막 칩 빼기, ↑↓ Enter = 후보 고르기, Esc = 닫기
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { characters as characterApi } from "@/lib/api";
import { MAX_CHARACTERS, SHOW_ALL_ON_FOCUS, characterName, searchCharacters } from "@/lib/characters";
import { GameCharacter, GameTitle } from "@/lib/types";

/** 한 번에 보여 줄 후보 수 (오버워치 54 · 발로란트 28 은 다 보이게) */
const MAX_OPTIONS = 60;

export function CharacterPicker({
  id,
  game,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  game: GameTitle;
  value: GameCharacter[];
  onChange: (next: GameCharacter[]) => void;
  placeholder: string;
}) {
  const t = useTranslations("characterPicker");
  const locale = useLocale();
  const listId = useId();
  const [all, setAll] = useState<GameCharacter[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // 게임이 바뀌면 그 게임 목록을 다시 받아요
  useEffect(() => {
    let alive = true;
    setAll(null);
    setLoadError(false);
    characterApi
      .list(game)
      .then((list) => alive && setAll(list))
      .catch(() => alive && setLoadError(true));
    return () => {
      alive = false;
    };
  }, [game]);

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const full = value.length >= MAX_CHARACTERS;
  const picked = useMemo(() => new Set(value.map((c) => c.id)), [value]);
  const options = useMemo(() => {
    if (!all) return [];
    if (!query.trim() && !SHOW_ALL_ON_FOCUS[game]) return [];
    return searchCharacters(all, query)
      .filter((c) => !picked.has(c.id))
      .slice(0, MAX_OPTIONS);
  }, [all, query, game, picked]);
  const needsTyping = !query.trim() && !SHOW_ALL_ON_FOCUS[game];

  const add = (c: GameCharacter) => {
    if (full || picked.has(c.id)) return;
    onChange([...value, c]);
    setQuery("");
    setActive(0);
    if (value.length + 1 >= MAX_CHARACTERS) setOpen(false);
    inputRef.current?.focus();
  };
  const remove = (cid: string) => {
    onChange(value.filter((c) => c.id !== cid));
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
      return;
    }
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (!options.length) return;
      setActive((i) => (e.key === "ArrowDown" ? (i + 1) % options.length : (i - 1 + options.length) % options.length));
      return;
    }
    if (e.key === "Enter") {
      // 폼 제출 막기 — 후보가 열려 있으면 그 줄을 고름
      e.preventDefault();
      if (open && options[active]) add(options[active]);
    }
  };

  const showList = open && !full;

  return (
    <div ref={boxRef} className="relative">
      <div
        className={`flex min-h-11 w-full flex-wrap items-center gap-1.5 rounded-control border bg-bg px-2 py-1.5 transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
          showList ? "border-accent-fill" : "border-hair"
        }`}
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((c) => (
          <span
            key={c.id}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-accent-soft pl-3 pr-1 text-[14px] font-semibold text-accent"
          >
            {characterName(c, locale)}
            <button
              type="button"
              aria-label={t("remove", { name: characterName(c, locale) })}
              onClick={(e) => {
                e.stopPropagation();
                remove(c.id);
              }}
              className="grid h-6 w-6 place-items-center rounded-full text-[15px] leading-none hover:bg-accent-fill hover:text-accent-fill-ink"
            >
              ×
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={full}
          value={query}
          maxLength={30}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={full ? t("full") : value.length ? t("addMore") : placeholder}
          className="h-8 min-w-[8rem] flex-1 bg-transparent px-1 text-[15px] text-ink outline-none placeholder:text-dim disabled:cursor-not-allowed"
        />
      </div>

      {showList && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-control border border-hair bg-surface p-1 shadow-lg"
        >
          {loadError ? (
            <div className="px-3 py-2.5 text-[14px] text-danger">{t("loadError")}</div>
          ) : !all ? (
            <div className="px-3 py-2.5 text-[14px] text-dim">{t("loading")}</div>
          ) : needsTyping ? (
            <div className="px-3 py-2.5 text-[14px] text-dim">{t("typeToSearch")}</div>
          ) : !options.length ? (
            <div className="px-3 py-2.5 text-[14px] text-dim">{t("empty")}</div>
          ) : (
            options.map((c, i) => (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(c)}
                className={`flex w-full items-center justify-between rounded-[6px] px-3 py-2 text-left text-[15px] ${
                  i === active ? "bg-surface-2 text-ink" : "text-ink"
                }`}
              >
                <span className="font-medium">{characterName(c, locale)}</span>
                <span className="text-[13px] text-dim">{locale === "en" ? c.name : c.nameEn}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
