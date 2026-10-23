import Link from "next/link";
import { GAME_PAGES } from "@/lib/game-pages";
import { CONTACT_EMAIL, DISCORD_INVITE_URL } from "@/lib/site";
import { Logo } from "./Logo";

const NAV = [
  { href: "/postings", label: "공고" },
  { href: "/players", label: "선수 찾기" },
  { href: "/orgs", label: "구단 찾기" },
  { href: "/me/profile", label: "내 프로필" },
  { href: "/me/org", label: "구단 관리" },
  { href: "/notices", label: "공지사항" },
];

// 게임별 소개 페이지 (8-11 #83) — 모든 화면 아래에 링크가 있어야 검색 로봇이 자주 들러요
const GAMES_NAV = GAME_PAGES.map((p) => ({ href: `/games/${p.slug}`, label: `${p.game} 클랜 · 팀 모집` }));

const LEGAL = [
  { href: "/about", label: "서비스 소개 · FAQ" },
  { href: "/terms", label: "이용약관" },
  { href: "/privacy", label: "개인정보처리방침" },
];

export function Footer() {
  return (
    <footer className="border-t border-hair bg-surface">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-start gap-x-8 gap-y-5 px-4 py-8 sm:px-6">
        <div className="min-w-[200px]">
          <Logo size={16} />
          <p className="mt-2 text-[13px] leading-relaxed text-dim">
            오버워치 2 · 발로란트 · 롤 선수와 구단, 클랜을 잇는 e스포츠 구인구직 플랫폼
          </p>
        </div>

        <nav className="flex flex-col gap-2">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-[13px] text-dim transition-colors duration-200 ease-lfall hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>

        <nav className="flex flex-col gap-2">
          {GAMES_NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-[13px] text-dim transition-colors duration-200 ease-lfall hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>

        <nav className="flex flex-col gap-2">
          {LEGAL.map((n) => (
            <Link key={n.href} href={n.href} className="text-[13px] text-dim transition-colors duration-200 ease-lfall hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="text-[13px] leading-relaxed text-dim sm:ml-auto">
          <div>문의 · {CONTACT_EMAIL}</div>
          <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className="mt-1 block transition-colors duration-200 ease-lfall hover:text-ink">
            공식 디스코드
          </a>
          <div className="tabular mt-2">© 2026 LFTALL</div>
        </div>

        {/* 게임 상표 고지 — 로고·스크린샷을 쓰는 동안 유지합니다 */}
        <p className="m-0 basis-full text-[13px] leading-relaxed text-dim">
          LFTALL is not affiliated with or endorsed by Riot Games, Blizzard Entertainment, KRAFTON, or any other game publisher. League of Legends, VALORANT, Overwatch, PUBG: BATTLEGROUNDS, and related logos are trademarks or registered trademarks of their respective owners.
        </p>
      </div>
    </footer>
  );
}
