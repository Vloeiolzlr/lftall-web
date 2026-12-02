"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, tournaments, uploadFile, USE_MOCK } from "@/lib/api";
import { readSession } from "@/lib/session";
import { richLength } from "@/lib/rich-text";
import { GAME_LABEL, TournamentDetail, TournamentForm, TournamentGame, TOURNAMENT_ERRORS, TOURNAMENT_GAMES, TOURNAMENT_MAX } from "@/lib/tournaments";
import { RichTextEditor } from "@/components/RichTextEditor";
import { DateTimeField, timeValid } from "@/components/ui/DateTimeField";

// 대회 올리기 · 수정 (#122, 서버 lftall-api #146). 시간은 보는 사람 시간대로 고르고 서버에는 UTC ISO 로 보내요
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const IMAGE_MAX = 10 * 1024 * 1024;

type Values = {
  title: string;
  game: TournamentGame | "";
  gameName: string;
  hostName: string;
  sourceUrl: string;
  signupUrl: string;
  /** "YYYY-MM-DDTHH:mm" (보는 사람 시간대), 비우면 "" */
  signupEndsAt: string;
  startsAt: string;
  endsAt: string;
  prize: string;
  conditions: string;
  body: string;
  posterUrl: string;
};
type Errors = Partial<Record<keyof Values, string>>;

/** 화면 위에서 아래 순서 — 막히면 첫 칸으로 부드럽게 올라가요 */
const FIELD_ORDER: (keyof Values)[] = ["title", "game", "gameName", "hostName", "sourceUrl", "signupUrl", "signupEndsAt", "startsAt", "endsAt", "prize", "conditions", "body", "posterUrl"];
const TEXT_FIELDS: (keyof Values)[] = ["title", "gameName", "hostName", "sourceUrl", "signupUrl"];

function scrollToFirst(e: Errors) {
  const k = FIELD_ORDER.find((f) => e[f]);
  if (!k) return;
  requestAnimationFrame(() => {
    const box = document.querySelector<HTMLElement>(`[data-f~="${k}"]`);
    if (!box) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    if (TEXT_FIELDS.includes(k)) document.getElementById(`t-${k}`)?.focus({ preventScroll: true });
  });
}

/** ISO → 날짜 칸 값 (보는 사람 시간대) */
function toLocal(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
/** 날짜 칸 값 → UTC ISO (빈 값은 undefined) */
const toIso = (v: string) => (v ? new Date(v).toISOString() : undefined);
const isHttps = (v: string) => /^https:\/\/[^\s]+\.[^\s]+$/i.test(v.trim());

function valuesOf(t?: TournamentDetail): Values {
  return {
    title: t?.title ?? "",
    game: t?.game ?? "",
    gameName: t?.gameName ?? "",
    hostName: t?.hostName ?? "",
    sourceUrl: t?.sourceUrl ?? "",
    signupUrl: t?.signupUrl ?? "",
    signupEndsAt: toLocal(t?.signupEndsAt),
    startsAt: toLocal(t?.startsAt),
    endsAt: toLocal(t?.endsAt),
    prize: t?.prize ?? "",
    conditions: t?.conditions ?? "",
    body: t?.body ?? "",
    posterUrl: t?.posterUrl ?? "",
  };
}

const field =
  "w-full rounded-control border bg-bg px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const label = "mb-1.5 flex items-baseline justify-between gap-2 text-[15px] font-semibold text-ink";
const hint = "mt-1.5 text-[13px] leading-relaxed text-dim";
const err = "mt-1.5 text-[13px] font-semibold text-danger";

export function TournamentFormView({ initial }: { initial?: TournamentDetail }) {
  const editing = !!initial;
  const [v, setV] = useState<Values>(() => valuesOf(initial));
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState<{ id: string } | null>(null);
  // 주최자는 처음 올릴 때 주최 이름을 계정 이름으로 채워 둬요 (첫 그림은 서버와 같게 빈 값)
  useEffect(() => {
    const s = readSession();
    if (!editing && s?.role === "HOST" && s.user?.displayName) setV((x) => (x.hostName ? x : { ...x, hostName: s.user!.displayName }));
  }, [editing]);

  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  // 공개된 글의 원문 · 신청 링크를 바꾸면 다시 승인 대기 (반려 글은 고치면 늘 다시 대기)
  const linksChanged = editing && (v.sourceUrl.trim() !== (initial.sourceUrl ?? "") || v.signupUrl.trim() !== (initial.signupUrl ?? ""));

  const pickPoster = async (file?: File) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setErrors((e) => ({ ...e, posterUrl: "PNG · JPG · WEBP 이미지만 올릴 수 있어요" }));
    if (file.size > IMAGE_MAX) return setErrors((e) => ({ ...e, posterUrl: "10MB 이하 이미지만 올릴 수 있어요" }));
    setUploading(true);
    try {
      set("posterUrl", await uploadFile(readSession()?.accessToken ?? null, file, "TOURNAMENT_POSTER"));
    } catch (e) {
      setErrors((x) => ({ ...x, posterUrl: e instanceof ApiError ? e.message : "포스터를 올리지 못했어요. 잠시 후 다시 시도해 주세요" }));
    } finally {
      setUploading(false);
    }
  };

  function check(): Errors {
    const e: Errors = {};
    const need = (k: keyof Values, msg: string) => !String(v[k]).trim() && (e[k] = msg);
    need("title", "대회 이름을 넣어 주세요");
    if (!v.game) e.game = "게임을 골라 주세요";
    if (v.game === "ETC") need("gameName", "게임 이름을 넣어 주세요");
    need("hostName", "주최를 넣어 주세요");
    if (!v.sourceUrl.trim()) e.sourceUrl = "원문 링크를 넣어 주세요";
    else if (!isHttps(v.sourceUrl)) e.sourceUrl = "https:// 로 시작하는 주소만 넣을 수 있어요";
    if (v.signupUrl.trim() && !isHttps(v.signupUrl)) e.signupUrl = "https:// 로 시작하는 주소만 넣을 수 있어요";
    if (!v.signupEndsAt) e.signupEndsAt = "신청 마감을 골라 주세요";
    else if (!timeValid(v.signupEndsAt)) e.signupEndsAt = "시각은 23:59 처럼 넣어 주세요";
    else if ((!editing || v.signupEndsAt !== toLocal(initial.signupEndsAt)) && new Date(v.signupEndsAt) <= new Date()) e.signupEndsAt = "신청 마감은 지금 이후여야 해요";
    if (!timeValid(v.startsAt)) e.startsAt = "시각은 19:00 처럼 넣어 주세요";
    if (!timeValid(v.endsAt)) e.endsAt = "시각은 19:00 처럼 넣어 주세요";
    else if (v.startsAt && v.endsAt && new Date(v.endsAt) < new Date(v.startsAt)) e.endsAt = "종료는 시작 이후여야 해요";
    if (richLength(v.body) > TOURNAMENT_MAX.body) e.body = `본문은 ${TOURNAMENT_MAX.body}자까지 쓸 수 있어요`;
    return e;
  }

  const submit = async () => {
    const e = check();
    setErrors(e);
    setServerError(null);
    if (Object.values(e).some(Boolean)) return scrollToFirst(e);
    const form: TournamentForm = {
      title: v.title.trim(),
      game: v.game as TournamentGame,
      gameName: v.game === "ETC" ? v.gameName.trim() : undefined,
      hostName: v.hostName.trim(),
      sourceUrl: v.sourceUrl.trim(),
      signupUrl: v.signupUrl.trim() || undefined,
      signupEndsAt: toIso(v.signupEndsAt)!,
      startsAt: toIso(v.startsAt),
      endsAt: toIso(v.endsAt),
      prize: v.prize.trim() || undefined,
      conditions: v.conditions.trim() || undefined,
      body: v.body || undefined,
      posterUrl: v.posterUrl || undefined,
    };
    setBusy(true);
    try {
      const token = readSession()?.accessToken ?? null;
      if (editing) {
        await tournaments.update(token, initial.id, form);
        window.location.assign(`/tournaments/${initial.id}`);
        return;
      }
      setDone(await tournaments.create(token, form));
    } catch (x) {
      if (x instanceof ApiError) setServerError(TOURNAMENT_ERRORS[x.code ?? ""] ?? x.message);
      else setServerError("서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const admin = readSession()?.role === "ADMIN";
    return (
      <main className="mx-auto grid w-full max-w-[720px] gap-4 px-4 pb-24 pt-10 sm:px-6">
        <div className="rounded-card border border-hair bg-surface p-6">
          <h1 className="text-[22px] font-extrabold tracking-tight text-ink">{admin ? "대회를 올렸어요" : "대회를 올렸어요. 확인 중이에요"}</h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-dim">
            {admin
              ? "관리자 글은 바로 공개돼요."
              : "운영팀이 원문 링크를 확인한 뒤 공개해요. 승인 · 반려되면 알림으로 알려 드려요."}
            {USE_MOCK && " (목업이라 실제로 저장되지는 않아요)"}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {!USE_MOCK && (
              <Link href={`/tournaments/${done.id}`} className="inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink">
                올린 글 보기
              </Link>
            )}
            <Link href="/tournaments" className="inline-flex h-11 items-center rounded-control border border-hair bg-bg px-5 text-[15px] font-bold text-ink">
              대회 목록
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const text = (k: keyof Values, max: number, placeholder: string, type = "text") => (
    <>
      <input
        id={`t-${k}`}
        type={type}
        value={v[k]}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => set(k, e.target.value)}
        className={`${field} h-11 ${errors[k] ? "border-danger" : "border-hair"}`}
      />
      {errors[k] && <p className={err}>{errors[k]}</p>}
    </>
  );
  const count = (k: keyof Values, max: number) => (
    <span className="tabular text-[13px] font-normal text-dim">
      {v[k].length}/{max}
    </span>
  );

  return (
    <main className="mx-auto grid w-full max-w-[720px] content-start gap-6 px-4 pb-28 pt-6 sm:px-6">
      <div>
        <nav aria-label="경로" className="text-[13px] text-dim">
          <Link href="/tournaments" className="hover:text-ink">
            대회
          </Link>{" "}
          › {editing ? "수정" : "올리기"}
        </nav>
        <h1 className="mt-2 text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{editing ? "대회 글 수정" : "대회 올리기"}</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-dim">
          운영팀이 원문 링크를 열어 확인한 뒤 공개해요. 참가 신청은 사이트 안에서 받지 않고 원문 · 신청 링크로 보내요.
        </p>
      </div>

      {editing && initial.status === "REJECTED" && (
        <p className="rounded-control border border-danger bg-danger-soft px-3.5 py-3 text-[15px] text-danger">
          반려 사유: {initial.rejectReason ?? "-"} · 고쳐서 저장하면 다시 승인 대기가 돼요.
        </p>
      )}

      <div data-f="title">
        <label htmlFor="t-title" className={label}>
          <span>대회 이름</span>
          {count("title", TOURNAMENT_MAX.title)}
        </label>
        {text("title", TOURNAMENT_MAX.title, "예) 윈터 오버워치 2 아마추어 컵")}
      </div>

      <div data-f="game gameName">
        <span className={label}>게임</span>
        <div className="flex flex-wrap gap-1.5">
          {TOURNAMENT_GAMES.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={v.game === g}
              onClick={() => set("game", g)}
              className={`inline-flex h-10 items-center rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                v.game === g ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
              }`}
            >
              {GAME_LABEL[g]}
            </button>
          ))}
        </div>
        {errors.game && <p className={err}>{errors.game}</p>}
        {v.game === "ETC" && <div className="mt-2.5">{text("gameName", TOURNAMENT_MAX.gameName, "게임 이름 (예: 배틀그라운드)")}</div>}
      </div>

      <div data-f="hostName">
        <label htmlFor="t-hostName" className={label}>
          <span>주최</span>
          {count("hostName", TOURNAMENT_MAX.hostName)}
        </label>
        {text("hostName", TOURNAMENT_MAX.hostName, "대회를 여는 팀 · 단체 · 개인")}
      </div>

      <div data-f="sourceUrl">
        <label htmlFor="t-sourceUrl" className={label}>
          원문 링크 (필수)
        </label>
        {text("sourceUrl", TOURNAMENT_MAX.url, "https:// 공식 공지 · 홈페이지 · SNS 글 주소", "url")}
        <p className={hint}>운영팀이 이 링크를 열어 대회가 진짜인지 확인해요.</p>
      </div>

      <div data-f="signupUrl">
        <label htmlFor="t-signupUrl" className={label}>
          참가 신청 링크 (선택)
        </label>
        {text("signupUrl", TOURNAMENT_MAX.url, "https:// 구글 폼 · 신청 페이지 (없으면 원문으로 보내요)", "url")}
        {linksChanged && initial?.status === "APPROVED" && (
          <p className="mt-1.5 text-[13px] font-semibold text-danger">링크를 바꾸면 운영팀이 다시 확인할 때까지 목록에서 빠져요.</p>
        )}
      </div>

      <div data-f="signupEndsAt">
        <span className={label}>신청 마감 (필수)</span>
        <DateTimeField value={v.signupEndsAt} onChange={(x) => set("signupEndsAt", x)} placeholder="날짜 고르기" white defaultTime="23:59" />
        {errors.signupEndsAt && <p className={err}>{errors.signupEndsAt}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div data-f="startsAt">
          <span className={label}>대회 시작 (선택)</span>
          <DateTimeField value={v.startsAt} onChange={(x) => set("startsAt", x)} placeholder="날짜 고르기" white defaultTime="19:00" />
          {errors.startsAt && <p className={err}>{errors.startsAt}</p>}
        </div>
        <div data-f="endsAt">
          <span className={label}>대회 종료 (선택)</span>
          <DateTimeField value={v.endsAt} onChange={(x) => set("endsAt", x)} placeholder="날짜 고르기" white defaultTime="23:00" />
          {errors.endsAt && <p className={err}>{errors.endsAt}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="t-prize" className={label}>
          <span>상금 · 보상 (선택)</span>
          {count("prize", TOURNAMENT_MAX.prize)}
        </label>
        {text("prize", TOURNAMENT_MAX.prize, "예) 총상금 100만 원 · 기념품")}
      </div>

      <div>
        <label htmlFor="t-conditions" className={label}>
          <span>참가 조건 (선택)</span>
          {count("conditions", TOURNAMENT_MAX.conditions)}
        </label>
        <textarea
          id="t-conditions"
          rows={3}
          value={v.conditions}
          maxLength={TOURNAMENT_MAX.conditions}
          placeholder="예) 다이아몬드 이하 5인 팀 · 예비 1명까지"
          onChange={(e) => set("conditions", e.target.value)}
          className={`${field} resize-y border-hair py-2.5 leading-relaxed`}
        />
      </div>

      <div data-f="body">
        <span className={label}>소개 (선택)</span>
        <RichTextEditor value={v.body} onChange={(html) => set("body", html)} maxLength={TOURNAMENT_MAX.body} placeholder="대회 방식 · 일정 · 진행 방법 등" minHeight={200} showCount />
        {errors.body && <p className={err}>{errors.body}</p>}
      </div>

      <div>
        <span className={label}>포스터 (선택 · 1장)</span>
        {v.posterUrl ? (
          <div className="flex flex-wrap items-end gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.posterUrl} alt="포스터 미리보기" className="max-h-[240px] max-w-full rounded-control border border-hair object-contain" />
            <button type="button" onClick={() => set("posterUrl", "")} className="inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-dim hover:border-danger hover:text-danger">
              빼기
            </button>
          </div>
        ) : (
          <label className={`inline-flex h-10 cursor-pointer items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink hover:border-accent-fill ${uploading ? "opacity-60" : ""}`}>
            {uploading ? "올리는 중…" : "이미지 고르기"}
            <input
              type="file"
              accept={IMAGE_TYPES.join(",")}
              disabled={uploading}
              className="sr-only"
              onChange={(e) => {
                void pickPoster(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
        <p className={hint}>PNG · JPG · WEBP, 10MB 까지</p>
        {errors.posterUrl && <p className={err}>{errors.posterUrl}</p>}
      </div>

      {serverError && <div className="rounded-control border border-danger bg-danger-soft px-3.5 py-3 text-[15px] font-semibold text-danger">{serverError}</div>}

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={busy || uploading}
          onClick={submit}
          className="inline-flex h-11 items-center rounded-control bg-accent-fill px-6 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-60"
        >
          {busy ? "저장 중…" : editing ? "저장" : "올리기"}
        </button>
        <Link href={editing ? `/tournaments/${initial.id}` : "/tournaments"} className="inline-flex h-11 items-center rounded-control border border-hair bg-bg px-5 text-[15px] font-bold text-ink">
          취소
        </Link>
      </div>
    </main>
  );
}
