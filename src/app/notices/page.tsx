import Link from "next/link";
import { getPublicNotices } from "@/lib/api";
import { dotDate, isNewNotice, NOTICE_KIND, NOTICE_KIND_TABS, NoticeKindCode, noticeOrder } from "@/lib/notices";

export const metadata = { title: "공지사항 · LFTALL" };

const KIND_CODES = NOTICE_KIND_TABS.map(([v]) => v);

export default async function NoticesPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind: raw } = await searchParams;
  const kind = (KIND_CODES.includes(raw as NoticeKindCode) ? raw : "ALL") as "ALL" | NoticeKindCode;
  const all = await getPublicNotices();
  const list = all.filter((n) => kind === "ALL" || n.kind === kind).sort(noticeOrder);

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-8 pt-10 sm:px-6">
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-ink">공지사항</h1>
          <p className="mt-2 text-[15px] text-dim">점검·업데이트·정책 변경 소식을 알려드려요.</p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-6 sm:px-6">
        <div className="grid max-w-[880px] gap-4">
          <nav aria-label="공지 종류" className="flex flex-wrap gap-1.5">
            {NOTICE_KIND_TABS.map(([v, label]) => {
              const on = kind === v;
              return (
                <Link
                  key={v}
                  href={v === "ALL" ? "/notices" : `/notices?kind=${v}`}
                  aria-current={on ? "page" : undefined}
                  scroll={false}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
                  }`}
                >
                  {label}
                  <span className="tabular text-[13px] font-bold opacity-80">{all.filter((n) => v === "ALL" || n.kind === v).length}</span>
                </Link>
              );
            })}
          </nav>

          <div className="overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark">
            {list.map((n, i) => {
              const k = NOTICE_KIND[n.kind];
              return (
                <Link
                  key={`${kind}-${n.noticeId}`}
                  href={`/notices/${n.noticeId}`}
                  className={`flex min-w-0 items-center gap-2.5 px-4 py-3.5 transition-[background-color] sm:gap-3 sm:px-5 sm:py-4 duration-200 ease-lfall hover:bg-surface ${i ? "border-t border-hair" : ""}`}
                  style={{
                    animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both",
                    animationDelay: `${Math.min(i, 8) * 28}ms`,
                    background: n.pinned ? "color-mix(in srgb, var(--accent-fill) 5%, var(--bg))" : undefined,
                  }}
                >
                  {n.pinned && <span className="flex-none text-[13px] font-extrabold text-accent">고정</span>}
                  <span className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-bold ${k.cls}`}>{k.label}</span>
                  <span className={`min-w-0 flex-1 truncate text-[17px] text-ink ${n.pinned ? "font-bold" : "font-semibold"}`}>{n.title}</span>
                  {isNewNotice(n) && (
                    <span aria-label="새 글" className="flex-none rounded-badge bg-accent-fill px-1.5 py-px text-[13px] font-extrabold text-accent-fill-ink">
                      N
                    </span>
                  )}
                  <span className="tabular flex-none text-[13px] text-dim max-sm:hidden">{dotDate(n.publishedAt)}</span>
                </Link>
              );
            })}
            {list.length === 0 && <div className="px-5 py-10 text-center text-[15px] text-dim">이 종류의 공지가 아직 없어요.</div>}
          </div>
          <p className="text-[13px] text-dim">
            새 글(N)은 게시 3일 이내 공지입니다. 중요한 공지는 이메일·디스코드 DM으로도 보내드려요 — 설정에서 받을 수단을 고를 수 있습니다.
          </p>
        </div>
      </section>
    </>
  );
}
