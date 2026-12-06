"use client";

// 관리자 「캐릭터 관리」 (#151, 서버 #163) — 게임별 영웅 · 요원 · 챔피언 목록.
// 매일 04:20(한국)에 공식 목록에서 새 캐릭터가 자동으로 들어와요. 잘못 들어간 건 지우고(자동 갱신이 다시 넣지 않음),
// 빠진 건 직접 추가해요. 지운 캐릭터는 「다시 추가」로 되살려요. 처리마다 처리 기록에 남아요
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ApiError, characters as characterApi } from "@/lib/api";
import { GAME_LIST } from "@/lib/games";
import { searchCharacters } from "@/lib/characters";
import { GameCharacter, GameTitle } from "@/lib/types";

const ghost =
  "inline-flex h-10 items-center rounded-control border border-hair bg-bg px-4 text-[15px] font-bold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-accent-fill";
const primary =
  "inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-50";
const input =
  "h-10 w-full rounded-control border border-hair bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall placeholder:text-dim hover:border-accent-fill";

const WORD: Record<GameTitle, string> = { "오버워치 2": "영웅", 발로란트: "요원", "리그 오브 레전드": "챔피언" };

const ERRORS: Record<string, string> = {
  CHARACTER_EXISTS: "이미 목록에 있는 캐릭터예요. 이름을 확인해 주세요.",
  VALIDATION_FAILED: "이름을 확인해 주세요. 한국어 · 영어 이름 모두 1~30자예요.",
  NOT_FOUND: "이미 지운 캐릭터예요. 목록을 다시 불러왔어요.",
};
const errorText = (e: unknown) =>
  e instanceof ApiError && e.code && ERRORS[e.code] ? ERRORS[e.code] : "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.";

export function CharactersBoard() {
  const [game, setGame] = useState<GameTitle>(GAME_LIST[0]);
  const [list, setList] = useState<GameCharacter[] | null>(null);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);

  const load = (g: GameTitle) => {
    setList(null);
    characterApi
      .adminList(null, g)
      .then(setList)
      .catch(() => setNotice({ ok: false, text: "목록을 불러오지 못했어요. 새로고침해 주세요." }));
  };
  useEffect(() => load(game), [game]);

  const live = useMemo(() => (list ?? []).filter((c) => !c.deleted), [list]);
  const deleted = useMemo(() => (list ?? []).filter((c) => c.deleted), [list]);
  const shown = useMemo(() => searchCharacters(live, query), [live, query]);
  const word = WORD[game];

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !nameEn.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const c = await characterApi.add(null, game, name.trim(), nameEn.trim());
      setName("");
      setNameEn("");
      setNotice({ ok: true, text: `${c.name}을(를) 추가했어요. 선수들이 바로 고를 수 있어요.` });
      load(game);
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: GameCharacter) => {
    setBusy(true);
    setNotice(null);
    try {
      await characterApi.remove(null, game, c.id);
      setConfirmId(null);
      setNotice({ ok: true, text: `${c.name}을(를) 지웠어요. 이미 고른 선수는 다음에 프로필을 저장할 때 빠져요.` });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
      load(game);
    }
  };

  const revive = async (c: GameCharacter) => {
    setBusy(true);
    setNotice(null);
    try {
      await characterApi.add(null, game, c.name, c.nameEn, c.id);
      setNotice({ ok: true, text: `${c.name}을(를) 다시 추가했어요.` });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
      load(game);
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="게임">
        {GAME_LIST.map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={game === g}
            onClick={() => {
              setGame(g);
              setQuery("");
              setConfirmId(null);
              setNotice(null);
            }}
            className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
              game === g ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <p className="m-0 text-[15px] text-dim">
        선수 프로필에서 고르는 {word} 목록이에요. 매일 새벽 4시 20분에 공식 목록에서 새 {word}이(가) 자동으로 들어와요. 잘못 들어간 건
        지우면 다시 들어오지 않고, 빠진 건 아래에서 직접 추가해요.
      </p>

      {notice && (
        <div
          role="status"
          className={`rounded-control border px-3 py-2.5 text-[15px] font-medium ${
            notice.ok ? "border-accent-fill bg-accent-soft text-accent" : "border-danger bg-danger-soft text-danger"
          }`}
        >
          {notice.text}
        </div>
      )}

      <form onSubmit={add} className="grid gap-3 rounded-card border border-hair bg-surface p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="grid gap-1.5">
          <span className="text-[15px] font-semibold text-ink">한국어 이름</span>
          <input className={input} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="예: 제트팩 캣" />
        </label>
        <label className="grid gap-1.5">
          <span className="text-[15px] font-semibold text-ink">영어 이름</span>
          <input className={input} value={nameEn} maxLength={30} onChange={(e) => setNameEn(e.target.value)} placeholder="예: Jetpack Cat" />
        </label>
        <button type="submit" disabled={busy || !name.trim() || !nameEn.trim()} className={primary}>
          {word} 추가
        </button>
      </form>

      <section className="rounded-card border border-hair bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="m-0 text-[17px] font-bold text-ink">
            {word} <span className="tabular text-dim">{list ? live.length : "…"}</span>
          </h2>
          <input
            className={`${input} sm:ml-auto sm:max-w-[260px]`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름 · 초성으로 찾기"
            aria-label={`${word} 찾기`}
          />
        </div>
        {!list ? (
          <p className="m-0 text-[15px] text-dim">불러오는 중…</p>
        ) : !shown.length ? (
          <p className="m-0 text-[15px] text-dim">{query ? "찾는 캐릭터가 없어요." : `아직 ${word}이(가) 없어요. 자동 갱신을 기다리거나 직접 추가해 주세요.`}</p>
        ) : (
          <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => (
              <li key={c.id} className="flex min-h-11 items-center gap-2 rounded-control border border-hair bg-bg px-3 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{c.name}</span>
                  <span className="block truncate text-[13px] text-dim">{c.nameEn}</span>
                </span>
                {confirmId === c.id ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => remove(c)} className="h-8 rounded-control bg-danger px-2.5 text-[13px] font-bold text-white disabled:opacity-50">
                      지우기
                    </button>
                    <button type="button" onClick={() => setConfirmId(null)} className="h-8 px-1.5 text-[13px] font-bold text-dim hover:text-ink">
                      취소
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmId(c.id)} className="h-8 px-1.5 text-[13px] font-bold text-dim hover:text-danger">
                    삭제
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {deleted.length > 0 && (
        <section className="rounded-card border border-hair bg-surface p-4">
          <button type="button" onClick={() => setShowDeleted((v) => !v)} className={ghost} aria-expanded={showDeleted}>
            지운 {word} {deleted.length} {showDeleted ? "접기" : "보기"}
          </button>
          {showDeleted && (
            <ul className="m-0 mt-3 grid list-none gap-1.5 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {deleted.map((c) => (
                <li key={c.id} className="flex min-h-11 items-center gap-2 rounded-control border border-dashed border-hair px-3 py-1.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-dim line-through">{c.name}</span>
                    <span className="block truncate text-[13px] text-dim">{c.nameEn}</span>
                  </span>
                  <button type="button" disabled={busy} onClick={() => revive(c)} className="h-8 px-1.5 text-[13px] font-bold text-accent disabled:opacity-50">
                    다시 추가
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
