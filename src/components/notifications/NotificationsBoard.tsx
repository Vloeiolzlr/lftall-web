"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useLocaleRouter } from "@/i18n/navigation";
import { AppNotification, NOTIFICATION_KIND, NotificationKind, notificationGroup, notificationTime } from "@/lib/notifications";
import { loadMore, markAllRead, markRead, useNotifications } from "@/lib/notification-store";
import { NotificationTile } from "./NotificationBell";

type Filter = "ALL" | "UNREAD" | NotificationKind;
const EASE = "cubic-bezier(0.4,0,0.2,1)";

export function NotificationsBoard() {
  const { items, unread, hasMore, loadingMore } = useNotifications();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [tick, setTick] = useState(0);
  const router = useLocaleRouter();
  const t = useTranslations("notifications");
  const locale = useLocale() as "ko" | "en";

  const match = (n: AppNotification, f: Filter) => f === "ALL" || (f === "UNREAD" ? n.unread : n.kind === f);
  const list = items.filter((n) => match(n, filter));
  const groups: { label: ReturnType<typeof notificationGroup>; items: AppNotification[] }[] = [];
  list.forEach((n) => {
    const g = notificationGroup(n.at);
    let G = groups.find((x) => x.label === g);
    if (!G) groups.push((G = { label: g, items: [] }));
    G.items.push(n);
  });
  const chips: [Filter, string][] = [
    ["ALL", t("all")],
    ["UNREAD", t("unread")],
    ...(Object.keys(NOTIFICATION_KIND) as NotificationKind[]).map((k) => [k, t(`kind.${k}`)] as [Filter, string]),
  ];
  const anim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`;

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 14%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto flex w-full max-w-[1280px] flex-wrap items-end gap-4 px-4 pb-[26px] pt-8 sm:px-6">
          <div className="min-w-0 flex-1 max-sm:basis-full">
            <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-ink">{t("title")}</h1>
            <p className="mt-2 text-[15px] text-dim">{t("subtitle")}</p>
          </div>
          <Link
            href="/me/settings?tab=notifications"
            className="inline-flex h-11 items-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
          >
            {t("settings")}
          </Link>
        </div>
      </section>

      <main className="mx-auto grid w-full max-w-[960px] content-start gap-4 px-4 pb-24 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map(([v, label]) => {
            const on = filter === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (on) return;
                  setFilter(v);
                  setTick((t) => t + 1);
                }}
                className={`inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{items.filter((n) => match(n, v)).length}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={markAllRead}
            disabled={!unread}
            className="ml-auto inline-flex h-[34px] items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill disabled:cursor-default disabled:text-dim"
          >
            {t("readAll")}
          </button>
        </div>

        {groups.map((g) => (
          <section key={`${g.label}-${tick}`} className="grid gap-2" style={{ animation: anim }}>
            <h2 className="mt-1.5 text-[13px] font-extrabold text-dim">{t(`group.${g.label}`)}</h2>
            <div className="overflow-hidden rounded-card border border-hair bg-surface">
              {g.items.map((n, i) => (
                <div
                  key={n.id}
                  className={`grid grid-cols-[40px_minmax(0,1fr)_auto] items-start gap-3.5 px-[18px] py-3.5 transition-colors duration-200 ease-lfall ${i ? "border-t border-hair" : ""} ${
                    n.unread ? "bg-[color-mix(in_srgb,var(--accent-fill)_6%,var(--surface))]" : ""
                  }`}
                >
                  <NotificationTile n={n} size="lg" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-badge border border-hair px-1.5 text-[13px] font-bold text-dim">{t(`kind.${n.kind}`)}</span>
                      {n.unread && <span className="text-[13px] font-extrabold text-accent">{t("new")}</span>}
                      <span className="tabular ml-auto text-[13px] text-dim">{notificationTime(n.at, new Date(), locale)}</span>
                    </div>
                    <div className={`mt-1 text-[15px] leading-normal text-ink [overflow-wrap:anywhere] ${n.unread ? "font-bold" : "font-medium"}`}>{n.title}</div>
                    {n.body && <div className="mt-0.5 text-[13px] leading-[1.55] text-dim [overflow-wrap:anywhere]">{n.body}</div>}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          markRead(n.id);
                          router.push(n.href);
                        }}
                        className="inline-flex h-[34px] items-center rounded-control bg-accent-fill px-3 text-[13px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                      >
                        {n.cta}
                      </button>
                      {n.unread && (
                        <button
                          type="button"
                          onClick={() => markRead(n.id)}
                          className="inline-flex h-[34px] items-center rounded-control border border-hair px-2.5 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                        >
                          {t("markRead")}
                        </button>
                      )}
                      {n.dm && <span className="text-[13px] text-dim">{t("dmSent")}</span>}
                    </div>
                  </div>
                  {n.unread && <span aria-hidden className="mt-2 h-2 w-2 rounded-full bg-accent-fill" />}
                </div>
              ))}
            </div>
          </section>
        ))}

        {hasMore && (
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="inline-flex h-11 items-center justify-center rounded-control border border-hair bg-bg px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill disabled:cursor-default disabled:text-dim"
          >
            {loadingMore ? t("loading") : t("more")}
          </button>
        )}

        {list.length === 0 && !hasMore && (
          <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
            <div className="text-[17px] font-extrabold text-ink">{filter === "UNREAD" ? t("emptyUnread") : t("empty")}</div>
            <p className="mt-1.5 text-[15px] text-dim">{t("keep")}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2 rounded-control bg-surface-2 px-3.5 py-3 text-[13px] leading-[1.6] text-ink">
          <strong className="flex-none font-extrabold">{t("whereTitle")}</strong>
          <span>
            {t.rich("whereBody", {
              link: (c) => (
                <Link href="/me/settings?tab=notifications" className="font-bold text-accent">
                  {c}
                </Link>
              ),
            })}
          </span>
        </div>
      </main>
    </>
  );
}
