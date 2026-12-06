"use client";

import { useTranslations } from "next-intl";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { GameTile } from "@/lib/home";
import { EMPTY_FILTERS, POSITIONS, PostingFilters, toQueryString } from "@/lib/postings";

const GAP = 16;
const linkFor = (patch: Partial<PostingFilters>) => `/postings${toQueryString({ ...EMPTY_FILTERS, ...patch })}`;

const navBtn =
  "inline-flex h-10 w-10 items-center justify-center rounded-control border border-hair bg-bg text-[17px] text-ink transition-[border-color,background-color,opacity] duration-200 ease-lfall enabled:hover:border-accent-fill enabled:hover:bg-surface-2 disabled:cursor-default disabled:opacity-40";

// 게임별 카드 레일 — 뷰포트 폭에 따라 3 / 2 / 1장씩 보이고 화살표로 한 장씩 넘깁니다.
export function GameRail({ tiles }: { tiles: GameTile[] }) {
  const t = useTranslations("home");
  const L = useLabel();
  const viewport = useRef<HTMLDivElement>(null);
  const [per, setPer] = useState(3);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      setPer(w >= 860 ? 3 : w >= 560 ? 2 : 1);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  const max = Math.max(tiles.length - per, 0);
  const at = Math.min(idx, max);
  const basis = `calc((100% - ${(per - 1) * GAP}px) / ${per})`;

  return (
    <section className="mx-auto w-full max-w-[1280px] px-4 pt-10 sm:px-6 sm:pt-12">
      <div data-reveal className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <h2 className="text-[22px] font-extrabold tracking-tight sm:text-[26px] text-ink">{t("gameRailTitle")}</h2>
          <p className="mt-1.5 text-[15px] text-dim">{t("gameRailDesc")}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" aria-label={t("prevGame")} disabled={at === 0} onClick={() => setIdx(at - 1)} className={navBtn}>
            ‹
          </button>
          <button type="button" aria-label={t("nextGame")} disabled={at >= max} onClick={() => setIdx(at + 1)} className={navBtn}>
            ›
          </button>
        </div>
      </div>

      {/* 카드 호버의 그림자·이동이 잘리지 않게 여백을 둡니다 */}
      <div ref={viewport} data-reveal className="-m-2 overflow-hidden p-2">
        <div
          className="flex gap-4 transition-transform duration-[450ms] ease-lfall"
          style={{ transform: `translateX(calc(-${at} * (${basis} + ${GAP}px)))` }}
        >
          {tiles.map((g) => (
            <div
              key={g.abbr}
              style={{ flex: `0 0 ${basis}` }}
              className="flex min-w-0 flex-col overflow-hidden rounded-card border border-hair bg-surface shadow-card transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill dark:shadow-card-dark"
            >
              <div className="relative aspect-video overflow-hidden border-b border-hair bg-white">
                <div
                  role="img"
                  aria-label={L(g.name)}
                  className="absolute inset-0 bg-contain bg-center bg-no-repeat"
                  style={{ margin: g.logoInset, backgroundImage: `url(${g.logo})` }}
                />
              </div>

              <div className="px-[18px] pb-5 pt-[18px]">
                {g.comingSoon || !g.game ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[17px] font-extrabold tracking-tight text-ink">{L(g.name)}</strong>
                      <span className="inline-flex flex-none items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                        {t("comingSoon")}
                      </span>
                    </div>
                    <p className="mt-3 text-[13px] leading-normal text-dim">{t("comingSoonDesc")}</p>
                  </>
                ) : (
                  <>
                    <Link href={linkFor({ game: g.game })} className="flex items-center justify-between gap-2">
                      <strong className="text-[17px] font-extrabold tracking-tight text-ink">{L(g.name)}</strong>
                      <span className="text-[15px] font-semibold text-accent">{t("all")}</span>
                    </Link>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {POSITIONS[g.game].map((p) => (
                        <Link
                          key={p}
                          href={linkFor({ game: g.game, position: p })}
                          className="inline-flex h-8 items-center rounded-badge border border-hair bg-bg px-3 text-[13px] font-semibold text-ink transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill hover:bg-accent-soft hover:text-accent"
                        >
                          {L(p)}
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
