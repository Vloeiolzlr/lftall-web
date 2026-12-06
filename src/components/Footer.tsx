import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { GAME_PAGES } from "@/lib/game-pages";
import { CONTACT_EMAIL, DISCORD_INVITE_URL } from "@/lib/site";
import { LanguageSwitch } from "./LanguageSwitch";
import { Logo } from "./Logo";

// 문구는 번역 파일(messages/*.json 의 "footer")에서 가져옵니다 (L-1 영어 버전, #133)
export async function Footer() {
  const t = await getTranslations("footer");
  const tg = await getTranslations("games");
  const NAV = [
    { href: "/postings", label: t("postings") },
    { href: "/players", label: t("players") },
    { href: "/orgs", label: t("orgs") },
    { href: "/me/profile", label: t("myProfile") },
    { href: "/me/org", label: t("orgManage") },
    { href: "/notices", label: t("notices") },
  ];
  // 게임별 소개 페이지 (8-11 #83) — 모든 화면 아래에 링크가 있어야 검색 로봇이 자주 들러요
  const GAMES_NAV = GAME_PAGES.map((p) => ({ href: `/games/${p.slug}`, label: t("gamePage", { game: tg(p.slug as "overwatch") }) }));
  const LEGAL = [
    { href: "/about", label: t("about") },
    { href: "/terms", label: t("terms") },
    { href: "/privacy", label: t("privacy") },
  ];

  return (
    <footer className="border-t border-hair bg-surface">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-start gap-x-8 gap-y-5 px-4 py-8 sm:px-6">
        <div className="min-w-[200px]">
          <Logo size={16} />
          <p className="mt-2 text-[13px] leading-relaxed text-dim">
            {t("tagline")}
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
          <div>{t("contact", { email: CONTACT_EMAIL })}</div>
          <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className="mt-1 block transition-colors duration-200 ease-lfall hover:text-ink">
            {t("discord")}
          </a>
          <div className="mt-2">
            <LanguageSwitch />
          </div>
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
