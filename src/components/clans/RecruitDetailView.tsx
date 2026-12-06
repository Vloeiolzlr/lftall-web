"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { ApiError, cancelRecruitJoin, closeRecruit, deleteRecruit, sendRecruitJoin } from "@/lib/api";
import { readSession } from "@/lib/session";
import { RECRUIT_CONDS, RecruitDetail, RecruitImage } from "@/lib/clan-recruit";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { ReportButton } from "@/components/ReportButton";
import { EntityAvatar } from "@/components/EntityAvatar";
import { RichText } from "@/components/RichText";

const dotDate = (iso: string) => iso.slice(0, 10).replaceAll("-", ".");
const dLeftOf = (closesAt: string | null) => {
  if (!closesAt) return null;
  const [y, m, d] = closesAt.split("-").map(Number);
  const t = new Date();
  return Math.max(0, Math.round((+new Date(y, m - 1, d) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000));
};
const ghost =
  "inline-flex h-11 items-center justify-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";

/** 사진 1장이면 그 사진만, 여러 장이면 큰 사진 + 아래 작은 사진 줄 (← → 로 넘겨 보기) */
function RecruitGallery({ images, name }: { images: RecruitImage[]; name: string }) {
  const t = useTranslations("recruit");
  const [cur, setCur] = useState(0);
  const n = images.length;
  const m = images[Math.min(cur, n - 1)];
  const go = (d: number) => setCur((c) => (c + d + n) % n);
  const navBtn =
    "absolute top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-hair bg-surface text-[17px] font-bold text-ink shadow-card transition-[border-color] duration-200 ease-lfall hover:border-accent-fill";
  return (
    <section
      aria-label={t("photosLabel", { name })}
      className="grid w-full max-w-[720px] gap-2.5"
      onKeyDown={(e) => {
        if (n < 2) return;
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
    >
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={m.url}
          src={m.url}
          alt={`${t("photosLabel", { name })}${n > 1 ? ` ${cur + 1}` : ""}`}
          width={m.width}
          height={m.height}
          className="block h-auto w-full rounded-card border border-hair bg-surface"
          style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}
        />
        {n > 1 && (
          <>
            <button type="button" aria-label={t("prevPhoto")} onClick={() => go(-1)} className={`${navBtn} left-2.5`}>
              ←
            </button>
            <button type="button" aria-label={t("nextPhoto")} onClick={() => go(1)} className={`${navBtn} right-2.5`}>
              →
            </button>
            <span className="tabular absolute bottom-2.5 right-2.5 rounded-badge bg-black/60 px-2 py-0.5 text-[13px] font-bold text-white">
              {cur + 1} / {n}
            </span>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((x, i) => (
            <button
              key={x.url}
              type="button"
              aria-label={t("photoN", { n: i + 1 })}
              aria-current={i === cur}
              onClick={() => setCur(i)}
              className={`block h-14 w-20 flex-none overflow-hidden rounded-md border-2 bg-surface transition-[border-color,opacity] duration-200 ease-lfall ${
                i === cur ? "border-accent-fill" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.url} alt="" className="block h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function RecruitDetailView({ recruit }: { recruit: RecruitDetail }) {
  // 문구는 messages/*.json 의 "recruit" (L-2b 영어 버전, #137). 게임 · 활동 · 조건 이름은 labels.ts
  const t = useTranslations("recruit");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const r = recruit;
  const [sent, setSent] = useState(r.myRequestPending);
  // 운영자가 대신 올린 글 (lftall-api #112) — 사이트 안 가입 신청 대신 클랜의 가입 링크로
  const join = r.managed ? r.externalJoinUrl : undefined;
  const [open, setOpen] = useState(false);
  const [interest, setInterest] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const token = () => readSession()?.accessToken ?? null;
  const say = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      // 로그인이 풀렸거나 안 했으면 로그인 뒤 이 글로 돌아오기
      if (e instanceof ApiError && e.status === 401) {
        window.location.assign(localePath(`/login?next=${encodeURIComponent(localePath(`/clans/recruit/${r.recruitId}`, locale))}`, locale));
        return;
      }
      // 409 DISCORD_NOT_LINKED · ALREADY_CLAN_MEMBER · RECRUIT_NOT_OPEN 등은 서버 문구 그대로
      say(e instanceof ApiError ? e.message : t("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const dLeft = closed ? 0 : dLeftOf(r.closesAt);
  const soon = dLeft !== null && dLeft <= 7;
  const conds = RECRUIT_CONDS.filter(([v]) => r.conditions.includes(v)).map(([, l]) => L(l));
  const facts: [string, string][] = [
    [t("factGame"), r.games.map((g) => L(g)).join(" · ")],
    ...(r.extraGames.length ? ([[t("factExtraGames"), r.extraGames.join(" · ")]] as [string, string][]) : []),
    [t("factActivities"), r.activities.map((a) => L(a)).join(" · ") || "—"],
    [t("factConditions"), conds.join(" · ") || t("none")],
    [t("factCloses"), closed ? t("closedDone") : r.closesAt ? t("until", { date: dotDate(r.closesAt) }) : t("alwaysOpen")],
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in srgb, var(--accent-fill) 18%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-6 sm:px-6">
          <nav aria-label={t("crumbLabel")} className="flex gap-1.5 text-[13px] text-dim">
            <Link href="/clans/recruit" className="hover:text-ink">
              {t("crumbRecruit")}
            </Link>
            <span aria-hidden>›</span>
            <span className="text-ink">
              [{r.tag}] {r.name}
            </span>
          </nav>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{r.tag}]</span>
            <span className="text-[15px] font-bold text-ink">{r.name}</span>
            {r.verified && <span className="rounded-badge bg-accent-soft px-[7px] py-px text-[13px] font-bold text-accent">{t("verified")}</span>}
            <span className={`tabular rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${closed ? "bg-surface-2 text-dim" : soon ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}>
              {closed ? t("closed") : dLeft === null ? t("always") : `D-${dLeft}`}
            </span>
          </div>
          <h1 className="mt-2.5 text-[26px] font-extrabold sm:text-[32px] tracking-[-0.03em] text-ink [text-wrap:pretty]">{r.title}</h1>
          {r.managed && (
            <p className="mt-2 text-[13px] text-dim">
              {t("managedNote")}
              {r.sourceUrl && (
                <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-1.5 font-semibold text-accent underline underline-offset-[3px]">
                  {t("source")} ↗
                </a>
              )}
            </p>
          )}
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {r.activities.map((a) => (
              <span key={a} className="rounded-badge border border-hair bg-bg px-[9px] py-[3px] text-[13px] font-bold text-ink">
                {L(a)}
              </span>
            ))}
            {conds.map((c) => (
              <span key={c} className="rounded-badge bg-surface-2 px-[9px] py-[3px] text-[13px] font-bold text-dim">
                {c}
              </span>
            ))}
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pt-7">
        <div className="grid items-start gap-8 min-[1100px]:grid-cols-[minmax(0,1fr)_360px]">
          <article className="grid min-w-0 gap-6">
            {/* 홍보 사진 — 올린 원본 비율 그대로. 없으면 칸 자체를 그리지 않습니다 */}
            {r.images.length > 0 && <RecruitGallery images={r.images} name={r.name} />}

            <section>
              <h2 className="mb-2.5 text-[17px] font-extrabold tracking-[-0.02em] text-ink">{t("infoTitle")}</h2>
              <dl className="tabular grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex gap-3 border-b border-hair py-3">
                    <dt className="w-[84px] flex-none text-[13px] text-dim">{k}</dt>
                    <dd className="min-w-0 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {r.body && (
              <section>
                <h2 className="mb-2.5 text-[17px] font-extrabold tracking-[-0.02em] text-ink">{t("aboutTitle")}</h2>
                <RichText text={r.body} className="text-[15px] leading-[1.8] text-ink [text-wrap:pretty]" />
              </section>
            )}

            <div className="flex flex-wrap items-center gap-2.5 border-t border-hair pt-4 text-[13px] text-dim">
              <span className="tabular">
                {t("postedViews", { date: dotDate(r.postedAt), views: r.views.toLocaleString(locale === "en" ? "en-US" : "ko-KR") })}
              </span>
              {!r.owner && (
                <span className="ml-auto">
                  <ReportButton kind="모집" targetId={r.recruitId} targetLabel={r.title} />
                </span>
              )}
            </div>
          </article>

          <aside id="join" className="grid min-w-0 scroll-mt-[88px] gap-3 min-[1100px]:sticky min-[1100px]:top-[88px]">
            <div className="grid gap-3.5 rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
              <div className="flex items-center gap-3">
                <EntityAvatar
                  src={r.logoUrl}
                  fallback={r.tag}
                  className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-card border border-hair bg-bg text-[15px] font-black text-accent"
                />
                <div className="min-w-0">
                  <div className="text-[17px] font-extrabold text-ink">{r.name}</div>
                  <div className="tabular text-[13px] text-dim">
                    {r.teams.length > 1 ? t("multiGame") : t("singleGame")}
                    {!r.managed && ` · ${t("membersFounded", { n: r.members, founded: L(r.founded) })}`}
                  </div>
                </div>
              </div>
              <div className="grid gap-1.5">
                {r.teams.map((team) => (
                  <div key={team.game} className="flex items-center gap-2.5 rounded-control border border-hair bg-bg px-2.5 py-2">
                    <span className="block h-7 w-7 flex-none rounded-md border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat" style={{ backgroundImage: `url(${team.logo})` }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold text-ink">{L(team.game)}</span>
                      <span className="tabular block text-[13px] text-dim">
                        {team.server}
                        {!r.managed && ` · ${t("record", { w: team.record.w, l: team.record.l })}`}
                      </span>
                    </span>
                    {team.league && <span className="flex-none rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-ink">{L(team.league)}</span>}
                  </div>
                ))}
              </div>

              {r.owner ? (
                <div className="grid gap-2">
                  <span className="text-[13px] font-bold text-accent">{t("ownPost")}{r.joinCount ? ` · ${t("joinCount", { n: r.joinCount })}` : ""}</span>
                  <Link href={`/clans/recruit/${r.recruitId}/edit`} className={ghost}>
                    {t("edit")}
                  </Link>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy || closed}
                      onClick={() =>
                        run(async () => {
                          await closeRecruit(token(), r.clanId, r.recruitId);
                          setClosed(true);
                          say(t("toastClosed"));
                        })
                      }
                      className="h-10 flex-1 rounded-control border border-hair text-[13px] font-bold text-ink hover:border-accent-fill disabled:opacity-45"
                    >
                      {closed ? t("closedDone") : t("closeNow")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await deleteRecruit(token(), r.clanId, r.recruitId);
                          window.location.href = localePath("/clans/recruit", locale);
                        })
                      }
                      className="h-10 flex-1 rounded-control border border-hair text-[13px] font-bold text-dim hover:border-danger hover:text-danger disabled:opacity-45"
                    >
                      {t("delete")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-2">
                  {closed ? (
                    <div className="rounded-control bg-surface-2 px-3.5 py-3 text-[15px] font-bold text-dim">{t("closedPost")}</div>
                  ) : join ? (
                    <a
                      href={join}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 w-full items-center justify-center rounded-control bg-accent-fill text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                      style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
                    >
                      {t("goJoin")} ↗
                    </a>
                  ) : sent ? (
                    <div className="grid gap-2">
                      <div className="flex items-center gap-2 rounded-control bg-accent-soft px-3.5 py-3">
                        <strong className="text-[15px] font-extrabold text-accent">{t("sent")}</strong>
                        <span className="text-[13px] text-ink">{t("sentHint")}</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            await cancelRecruitJoin(token(), r.recruitId);
                            setSent(false);
                            say(t("toastCanceled"));
                          })
                        }
                        className="justify-self-start text-[13px] font-bold text-dim hover:text-danger"
                      >
                        {t("cancelRequest")}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setInterest([]);
                        setMsg("");
                        setOpen(true);
                      }}
                      className="inline-flex h-12 w-full items-center justify-center rounded-control bg-accent-fill text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                      style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
                    >
                      {t("join")}
                    </button>
                  )}
                  <Link href={`/clans/${r.clanId}`} className={ghost}>
                    {t("viewClan")}
                  </Link>
                </div>
              )}
            </div>
            <p className="px-1 text-[13px] leading-relaxed text-dim">
              {join
                ? t("hintExternal")
                : t("hintJoin")}
            </p>
          </aside>
        </div>
      </main>

      {/* 좁은 화면(1100px 미만)은 가입 카드가 본문 아래에 있어서, 바닥에 바로가기 띠를 붙입니다 */}
      {!r.owner && !closed && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hair bg-bg px-4 py-3 min-[1100px]:hidden">
          {/* 띠 높이만큼 페이지 바닥(푸터)을 올려 가려지지 않게 합니다 */}
          <style>{"@media (max-width: 1099px) { body { padding-bottom: 68px; } }"}</style>
          <div className="mx-auto flex max-w-[1280px] items-center gap-3">
            <span className={`tabular flex-none rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${soon ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}>
              {dLeft === null ? t("always") : `D-${dLeft}`}
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] text-dim">
              [{r.tag}] {r.name}
            </span>
            {join ? (
              <a href={join} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 flex-none items-center rounded-control bg-accent-fill px-5 text-[15px] font-bold text-accent-fill-ink">
                {t("goJoin")} ↗
              </a>
            ) : (
            <button
              type="button"
              onClick={() => {
                if (sent) {
                  document.getElementById("join")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  return;
                }
                setInterest([]);
                setMsg("");
                setOpen(true);
              }}
              className="inline-flex h-11 flex-none items-center rounded-control bg-accent-fill px-5 text-[15px] font-bold text-accent-fill-ink"
            >
              {sent ? t("viewRequest") : t("join")}
            </button>
            )}
          </div>
        </div>
      )}

      {open && (
        <Dialog onClose={() => setOpen(false)} maxWidth={500} label={t("join")}>
          <h2 className="text-[17px] font-extrabold text-ink">
            {t("dialogTitle", { clan: `[${r.tag}] ${r.name}` })}
          </h2>
          <span className="mb-1.5 mt-4 block text-[13px] font-semibold text-dim">
            {t("interestGames")} <span className="font-medium">· {t("optional")}</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {r.games.map((g) => {
              const on = interest.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setInterest((xs) => (on ? xs.filter((x) => x !== g) : [...xs, g]))}
                  className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-surface text-ink"
                  }`}
                >
                  {L(g)}
                </button>
              );
            })}
          </div>
          <label className="mt-3.5 block">
            <span className="mb-1.5 flex items-baseline">
              <span className="text-[13px] font-semibold text-dim">{t("message")}</span>
              <span className="tabular ml-auto text-[13px] text-dim">{msg.length} / 150</span>
            </span>
            <textarea
              value={msg}
              onChange={(e) => setMsg(e.target.value.slice(0, 150))}
              rows={3}
              placeholder={t("messagePlaceholder")}
              className="block w-full resize-y rounded-control border border-hair bg-surface px-3 py-3 text-[15px] leading-relaxed text-ink outline-none placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
            />
          </label>
          <p className="mt-3.5 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-[1.55] text-ink">
            {t.rich("dcVisible", { b: (chunks) => <strong>{chunks}</strong> })}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await sendRecruitJoin(token(), r.recruitId, { interestGames: interest, message: msg.trim() });
                  setOpen(false);
                  setSent(true);
                  say(t("toastSent", { name: r.name }));
                })
              }
              className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
            >
              {busy ? t("sending") : t("send")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className={ghost}>
              {t("cancel")}
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} pos={!r.owner && !closed ? "bottom-24 min-[1100px]:bottom-7" : undefined} />
    </>
  );
}
