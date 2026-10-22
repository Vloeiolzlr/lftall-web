import { CONTACT_EMAIL, DISCORD_INVITE_URL, GAMES, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

// 사이트 정보 구조화 데이터 (schema.org Organization · WebSite, 8-8 AEO)
// AI 검색 · 구글이 "LFTALL 이 무엇인지"를 사이트 이름 · 로고 · 연락처 · 디스코드로 묶어 알아보게 해요.
// 모든 화면에 한 번만 나가요 (layout.tsx).
// https://developers.google.com/search/docs/appearance/structured-data/organization

export function SiteJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        alternateName: ["LFT ALL", "엘에프티올"],
        url: SITE_URL,
        logo: `${SITE_URL}/brand/lftall-mark-512.png`,
        description: SITE_DESCRIPTION,
        email: CONTACT_EMAIL,
        sameAs: [DISCORD_INVITE_URL],
        knowsAbout: ["e스포츠", ...GAMES],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: "ko-KR",
        description: SITE_DESCRIPTION,
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
  // "<" 를 바꿔 두면 글 안에 </script> 가 들어와도 태그가 닫히지 않아요
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
  );
}
