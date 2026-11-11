"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, saveManagedClan } from "@/lib/api";
import { isWebUrl, ManagedClanForm as FormValues } from "@/lib/admin-managed";
import { ASIA_OF, CLAN_SERVERS, ClanServer, isClanTag } from "@/lib/clans";
import { LIST_GAMES, ListGame } from "@/lib/clan-list";
import { ClanLogoPicker } from "@/components/clans/ClanLogoPicker";

const card = "grid gap-[18px] rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark";
const h2 = "text-[17px] font-bold tracking-[-0.02em] text-ink";
const label = "text-[15px] font-semibold text-ink";
const field =
  "w-full rounded-control border bg-bg px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const chipCls = (on: boolean) =>
  `inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
  }`;

export const EMPTY_MANAGED_CLAN: FormValues = { name: "", tag: "", intro: "", divisions: [{ game: "오버워치 2", server: "KR" }], externalJoinUrl: "", logoUrl: "" };

type Err = Partial<Record<"name" | "tag" | "divisions" | "url", string>>;

/** 서버 에러 코드 → 칸 */
const FIELD_OF: Record<string, keyof Err> = { INVALID_CLAN_TAG: "tag", CLAN_TAG_TAKEN: "tag" };

/** 클랜 대신 만들기 · 수정 (lftall-api #112) — 이름 · 태그 · 소개 · 게임 팀(1~3) · 가입 링크 · 로고(#118, "" = 없음 · 지움).
 *  디스코드 서버 인증 · 심사 없이 바로 "운영자 등록" 클랜이 돼요 */
export function ManagedClanForm({ initial = EMPTY_MANAGED_CLAN, clanId }: { initial?: FormValues; clanId?: string }) {
  const router = useRouter();
  const [v, setV] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Err>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof FormValues>(k: K, val: FormValues[K], err?: keyof Err) => {
    setV((x) => ({ ...x, [k]: val }));
    if (err) setErrors((e) => ({ ...e, [err]: undefined }));
    setSaved(false);
  };
  const games = v.divisions.map((d) => d.game);
  const toggleGame = (g: ListGame) =>
    set(
      "divisions",
      games.includes(g) ? v.divisions.filter((d) => d.game !== g) : [...v.divisions, { game: g, server: "KR" }],
      "divisions"
    );
  const setServer = (g: string, s: ClanServer) => set("divisions", v.divisions.map((d) => (d.game === g ? { ...d, server: s } : d)));

  function check(): Err {
    const e: Err = {};
    if (!v.name.trim()) e.name = "클랜 이름을 입력해 주세요";
    if (!isClanTag(v.tag)) e.tag = "태그는 영문 · 숫자 2~5자예요";
    if (v.divisions.length === 0) e.divisions = "게임을 하나 이상 골라 주세요";
    if (!isWebUrl(v.externalJoinUrl)) e.url = "가입 링크를 https:// 주소로 넣어 주세요 (디스코드 초대 · 카카오톡 오픈채팅)";
    return e;
  }

  async function onSave() {
    if (busy) return;
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setSaveError(null);
    try {
      await saveManagedClan(
        null,
        {
          name: v.name.trim(),
          tag: v.tag.trim().toUpperCase(),
          intro: v.intro.trim(),
          divisions: v.divisions,
          externalJoinUrl: v.externalJoinUrl.trim(),
          logoUrl: v.logoUrl ?? "",
        },
        clanId
      );
      setSaved(true);
      // 만들기 · 수정 모두 저장 뒤 대신 올리기 클랜 탭으로 (#105)
      setTimeout(() => router.push("/admin/managed?tab=clans"), clanId ? 1200 : 700);
    } catch (err) {
      const code = err instanceof ApiError ? err.code ?? "" : "";
      const msg = err instanceof ApiError ? err.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요";
      if (FIELD_OF[code]) setErrors((x) => ({ ...x, [FIELD_OF[code]]: msg }));
      else setSaveError(msg);
    } finally {
      setBusy(false);
    }
  }

  const errText = (k: keyof Err) => errors[k] && <p className="mt-1.5 text-[13px] font-semibold text-danger">{errors[k]}</p>;

  return (
    <div className="grid max-w-[760px] grid-cols-1 gap-5">
      <section className={card}>
        <h2 className={h2}>클랜 정보</h2>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
          <label className="block">
            <span className={`${label} mb-1.5 block`}>
              클랜 이름 <span className="text-danger">*</span>
            </span>
            <input
              value={v.name}
              maxLength={30}
              onChange={(e) => set("name", e.target.value, "name")}
              placeholder="예) Nova Squad"
              className={`${field} h-11 ${errors.name ? "border-danger" : "border-hair"}`}
            />
            {errText("name")}
          </label>
          <label className="block">
            <span className={`${label} mb-1.5 block`}>
              태그 <span className="text-danger">*</span>
            </span>
            <input
              value={v.tag}
              maxLength={5}
              onChange={(e) => set("tag", e.target.value, "tag")}
              placeholder="예) NVS"
              className={`${field} h-11 uppercase ${errors.tag ? "border-danger" : "border-hair"}`}
            />
            {errText("tag")}
          </label>
        </div>
        <label className="block">
          <span className="mb-1.5 flex items-baseline">
            <span className={label}>소개</span>
            <span className="tabular ml-auto text-[13px] text-dim">{v.intro.length} / 500</span>
          </span>
          <textarea
            value={v.intro}
            rows={3}
            onChange={(e) => set("intro", e.target.value.slice(0, 500))}
            placeholder="클랜이 올린 소개를 그대로 옮겨 주세요."
            className={`${field} block resize-y border-hair py-3 leading-[1.7]`}
          />
        </label>
        <div>
          <span className={`${label} mb-2 block`}>
            게임 팀 <span className="text-danger">*</span>
            <span className="ml-2 text-[13px] font-normal text-dim">레이팅 · 리그 · 클랜대전 없이 게임만 표시돼요</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {LIST_GAMES.map((g) => (
              <button key={g} type="button" aria-pressed={games.includes(g)} onClick={() => toggleGame(g)} className={chipCls(games.includes(g))}>
                {g}
              </button>
            ))}
          </div>
          {v.divisions.length > 0 && (
            <div className="mt-3 grid gap-2">
              {v.divisions.map((d) => (
                <div key={d.game} className="flex flex-wrap items-center gap-2">
                  <span className="w-[120px] flex-none text-[15px] font-bold text-ink">{d.game}</span>
                  {CLAN_SERVERS.map((s) => (
                    <button key={s} type="button" aria-pressed={d.server === s} onClick={() => setServer(d.game, s)} className={chipCls(d.server === s)}>
                      {s === "ASIA" ? `ASIA (${ASIA_OF[d.game as ListGame]})` : s}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
          {errText("divisions")}
        </div>
        <ClanLogoPicker
          value={v.logoUrl || null}
          onChange={(url) => set("logoUrl", url ?? "")}
          game={v.divisions[0]?.game}
          tag={v.tag.trim().toUpperCase()}
          hint="클랜이 쓰는 로고를 허락받고 올려 주세요 · PNG · JPG · WEBP 5MB 이하. 없으면 게임 로고가 보여요."
        />
      </section>

      <section className={card}>
        <div>
          <h2 className={h2}>가입 링크</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-dim">
            사이트 안 가입 신청 대신 &quot;가입하러 가기&quot; 버튼이 이 링크로 보내요. 디스코드 초대 · 카카오톡 오픈채팅 주소를 넣어 주세요.
          </p>
        </div>
        <label className="block">
          <span className={`${label} mb-1.5 block`}>
            가입 링크 <span className="text-danger">*</span>
          </span>
          <input
            value={v.externalJoinUrl}
            maxLength={500}
            onChange={(e) => set("externalJoinUrl", e.target.value, "url")}
            placeholder="https://open.kakao.com/o/… 또는 https://discord.gg/…"
            className={`${field} h-11 ${errors.url ? "border-danger" : "border-hair"}`}
          />
          {errText("url")}
        </label>
      </section>

      {saveError && (
        <section role="alert" className="rounded-card border border-danger bg-danger-soft px-5 py-4 text-[15px] font-semibold text-danger">
          {saveError}
        </section>
      )}
      {saved && !saveError && (
        <section role="status" className="rounded-card border border-accent-fill bg-accent-soft px-5 py-4 text-[15px] font-extrabold text-accent">
          {clanId ? "저장했어요 · 대신 올리기로 돌아가는 중…" : "클랜을 만들었어요 · 대신 올리기로 이동해요"}
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => void onSave()}
          className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
          style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
        >
          {busy ? "저장 중…" : clanId ? "변경사항 저장" : "클랜 만들기"}
        </button>
        <Link href="/admin/managed?tab=clans" className="ml-auto text-[13px] font-semibold text-dim">
          대신 올리기로
        </Link>
      </div>
    </div>
  );
}
