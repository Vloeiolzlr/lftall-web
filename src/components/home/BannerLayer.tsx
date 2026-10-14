import { Banner } from "@/lib/home";

// 캐러셀 한 장. 활성 장만 보이고 나머지는 겹쳐서 페이드합니다.
export function BannerLayer({ banner, active }: { banner: Banner; active: boolean }) {
  const body = banner.src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <>
      {/* 테마 클래스(html.dark)로 갈아 끼워서 서버 렌더와 어긋나지 않아요 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.srcLight ?? banner.src} alt={banner.alt} className="h-full w-full object-cover dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.src} alt="" aria-hidden className="hidden h-full w-full object-cover dark:block" />
    </>
  ) : (
    <div className="flex h-full w-full items-center justify-center bg-surface-2 px-6 text-center text-[13px] leading-snug text-dim">
      {banner.placeholder}
    </div>
  );

  return (
    <div
      aria-hidden={!active}
      className={`absolute inset-0 transition-opacity duration-500 ease-lfall ${
        active ? "pointer-events-auto z-[2] opacity-100" : "pointer-events-none z-[1] opacity-0"
      }`}
    >
      {banner.href ? (
        <a
          href={banner.href}
          target={banner.newTab ? "_blank" : undefined}
          rel={banner.newTab ? "noopener noreferrer" : undefined}
          tabIndex={active ? 0 : -1}
          className="block h-full w-full"
        >
          {body}
        </a>
      ) : (
        body
      )}
    </div>
  );
}
