import { Banner } from "@/lib/home";

/** 띠 · 목록 배너가 모바일 이미지로 바뀌는 폭 (Tailwind sm 640px 미만) */
const MOBILE_MEDIA = "(max-width: 639px)";

/**
 * 이미지 한 장. mobile 이면 640px 미만에서 mobileSrc (3:1), 없으면 PC 이미지를 잘리지 않게 (object-contain)
 * mobile 이 아니면 (히어로) 예전 그대로 object-cover
 */
function Pic({ src, mobileSrc, mobile, alt, className }: { src: string; mobileSrc?: string; mobile: boolean; alt: string; className: string }) {
  const fit = mobile && !mobileSrc ? "object-cover max-sm:object-contain" : "object-cover";
  return (
    <picture className={className}>
      {mobile && mobileSrc && <source media={MOBILE_MEDIA} srcSet={mobileSrc} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} aria-hidden={alt ? undefined : true} className={`h-full w-full ${fit}`} />
    </picture>
  );
}

// 캐러셀 한 장. 활성 장만 보이고 나머지는 겹쳐서 페이드합니다.
// mobile = 띠 · 목록 배너 (640px 미만에서 모바일 이미지, 7-15-6)
export function BannerLayer({ banner, active, mobile = false }: { banner: Banner; active: boolean; mobile?: boolean }) {
  const body = banner.src ? (
    <>
      {/* 테마 클래스(html.dark)로 갈아 끼워서 서버 렌더와 어긋나지 않아요 */}
      <Pic
        src={banner.srcLight ?? banner.src}
        mobileSrc={banner.mobileSrcLight ?? banner.mobileSrc}
        mobile={mobile}
        alt={banner.alt}
        className="block h-full w-full dark:hidden"
      />
      <Pic src={banner.src} mobileSrc={banner.mobileSrc} mobile={mobile} alt="" className="hidden h-full w-full dark:block" />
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
