import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicNotice, getPublicNotices } from "@/lib/api";
import { dotDate, NOTICE_KIND } from "@/lib/notices";
import { LinkText } from "@/components/LinkText";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = await getPublicNotice(id);
  return { title: n ? `${n.title} · 공지사항 · LFTALL` : "공지사항 · LFTALL" };
}

export default async function NoticeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [notice, all] = await Promise.all([getPublicNotice(id), getPublicNotices()]);
  if (!notice) notFound();

  // 이전·다음 글은 게시일 순 (고정 여부와 무관)
  const order = [...all].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const i = order.findIndex((n) => n.noticeId === notice.noticeId);
  const newer = order[i - 1];
  const older = order[i + 1];
  const kind = NOTICE_KIND[notice.kind];

  return (
    <>
      <div className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-8 sm:px-6" style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}>
        <article className="max-w-[880px]">
          <nav aria-label="경로" className="flex items-center gap-1.5 text-[13px] text-dim">
            <Link href="/notices" className="hover:text-ink">
              공지사항
            </Link>
            <span aria-hidden>›</span>
            <Link href={`/notices?kind=${notice.kind}`} className="hover:text-ink">
              {kind.label}
            </Link>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${kind.cls}`}>{kind.label}</span>
            {notice.pinned && <span className="text-[13px] font-extrabold text-accent">고정 공지</span>}
          </div>
          <h1 className="mt-3 text-[24px] font-extrabold leading-[1.3] sm:text-[32px] tracking-[-0.03em] text-ink [text-wrap:pretty]">{notice.title}</h1>
          <div className="tabular mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 border-b border-hair pb-5 text-[13px] text-dim">
            <span>{dotDate(notice.publishedAt)} 게시</span>
            <span>LFTALL 운영팀</span>
          </div>

          {notice.info?.length ? (
            <dl className="mt-6 grid gap-2 rounded-card bg-surface-2 px-[18px] py-4">
              {notice.info.map((f) => (
                <div key={f.k} className="flex gap-3 text-[15px]">
                  <dt className="w-14 flex-none font-bold text-dim">{f.k}</dt>
                  <dd className="tabular text-ink">{f.v}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="mt-6 whitespace-pre-line text-[16px] leading-[1.8] sm:text-[17px] text-ink [text-wrap:pretty]">
            <LinkText text={notice.body} />
          </div>

          <div className="mt-10 grid border-t border-hair">
            {(
              [
                ["다음 글", newer],
                ["이전 글", older],
              ] as const
            ).map(([label, n]) =>
              n ? (
                <Link
                  key={label}
                  href={`/notices/${n.noticeId}`}
                  className="flex min-w-0 items-center gap-3.5 border-b border-hair px-1 py-3.5 transition-[background-color] duration-200 ease-lfall hover:bg-surface"
                >
                  <span className="w-12 flex-none text-[13px] font-bold text-dim">{label}</span>
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{n.title}</span>
                  <span className="tabular flex-none text-[13px] text-dim">{dotDate(n.publishedAt)}</span>
                </Link>
              ) : null
            )}
          </div>

          <Link
            href="/notices"
            className="mt-6 inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
          >
            목록으로
          </Link>
        </article>
      </div>
    </>
  );
}
