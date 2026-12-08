// 프로필 사진 · 구단 로고 자리.
// 우선순위: ① 올린 이미지(src) → ② 관리자면 LFTALL 마크 → ③ 해당 게임 로고 → ④ 글자(fallback)
// 게임 로고는 흰 배경 PNG 라 라이트·다크 공통 흰 바탕에 여백을 두고 맞춥니다.
import { HTMLAttributes } from "react";
import { GAME_TILES } from "@/lib/home";

const GAME_LOGO: Record<string, string> = Object.fromEntries(GAME_TILES.map((g) => [g.name, g.logo]));
export const gameLogoOf = (game?: string | null) => (game ? GAME_LOGO[game] : undefined);

type Props = HTMLAttributes<HTMLSpanElement> & {
  /** 사용자가 올린 사진·로고 */
  src?: string | null;
  /** 이미지가 없을 때 쓸 게임 (예: "오버워치 2") */
  game?: string | null;
  /** 운영자·관리자 — 항상 LFTALL 마크 */
  admin?: boolean;
  /** 이미지도 게임도 없을 때 보여줄 글자 */
  fallback: string;
  /** 올린 이미지(src)의 대체 텍스트 — 옆에 이름이 없는 포스터 등에만 (#172). 기본은 꾸밈 그림이라 "" */
  alt?: string;
};

export function EntityAvatar({ src, game, admin, fallback, alt = "", className = "", ...rest }: Props) {
  if (src) {
    return (
      <span {...rest} className={`${className} overflow-hidden !p-0`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      </span>
    );
  }
  // 관리자: 파비콘과 같은 4c 마크 (L | 청록 바)
  const logo = admin ? "/brand/lftall-favicon.svg" : gameLogoOf(game);
  if (logo) {
    return (
      <span {...rest} role="img" aria-label={fallback} className={`${className} overflow-hidden ${admin ? "" : "!bg-white"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" className={`h-full w-full object-contain ${admin ? "" : "p-[14%]"}`} />
      </span>
    );
  }
  return (
    <span {...rest} className={className}>
      {fallback}
    </span>
  );
}
