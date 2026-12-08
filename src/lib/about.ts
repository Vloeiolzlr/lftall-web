import { CONTACT_EMAIL, DISCORD_INVITE_URL } from "./site";

// 서비스 소개 · 자주 묻는 질문 (8-8 AEO, #67)
// /about 화면 · FAQPage 구조화 데이터 · /llms.txt 가 같이 써요.
// AI 검색이 그대로 인용하기 쉽게 질문마다 첫 문장에 답을 먼저 적어요. 정책이 바뀌면 여기부터 고치세요.

/** 한 문장 소개 — AI · 검색이 "LFTALL 이 뭐야?" 에 답할 때 쓰는 문장 */
export const ABOUT_SUMMARY =
  "LFTALL은 오버워치 2 · 발로란트 · 리그 오브 레전드 선수와 구단(팀), 클랜을 잇는 e스포츠 구인구직 사이트예요.";

export const ABOUT_INTRO = [
  "프로 로스터부터 아마추어 팀, 감독 · 코치 · 분석관 같은 코칭스태프 채용까지 게임과 포지션, 티어로 좁혀서 찾을 수 있어요.",
  "선수는 프로필 하나로 공고에 바로 지원하고, 구단은 공고를 올려 지원자를 한곳에서 관리해요. 클랜은 클랜원을 모집하고 다른 클랜과 클랜대전을 겨뤄요.",
  "모든 기능은 무료예요.",
];

export const ABOUT_AUDIENCE: { title: string; body: string; href: string; cta: string }[] = [
  {
    title: "팀을 찾는 선수",
    body: "게임 · 포지션 · 티어 · 플레이 영상을 담은 프로필을 만들고, 공고에 바로 지원하거나 구단의 영입 제안을 받아요.",
    href: "/postings",
    cta: "공고 둘러보기",
  },
  {
    title: "선수 · 스태프를 찾는 구단",
    body: "선수 · 코칭스태프 공고를 올리고, 지원서 질문을 만들어 구글 폼 없이 지원을 받아요. 선수 찾기에서 직접 찾을 수도 있어요.",
    href: "/players",
    cta: "선수 찾기",
  },
  {
    title: "함께할 사람을 찾는 클랜",
    body: "클랜을 등록하고 클랜원을 모집해요. 다른 클랜에 클랜대전을 신청하고 게임 · 서버별 랭킹에 올라요.",
    href: "/clans",
    cta: "클랜 둘러보기",
  },
];

export const FAQ: { q: string; a: string }[] = [
  { q: "LFTALL은 어떤 사이트인가요?", a: `${ABOUT_SUMMARY} 구인공고 · 선수 찾기 · 구단 찾기 · 클랜원 모집 · 클랜대전을 한곳에서 할 수 있어요.` },
  { q: "이용료가 있나요?", a: "없어요. 선수 · 구단 · 클랜 모두 가입부터 공고 등록, 지원, 클랜대전까지 전부 무료예요." },
  {
    q: "어떤 게임을 지원하나요?",
    a: "오버워치 2, 발로란트, 리그 오브 레전드를 지원해요. 배틀그라운드는 준비 중이에요.",
  },
  // 게임 이름 · 줄임말로 검색하는 사람을 위한 질문 (8-11 #83)
  {
    q: "오버워치 2 · 발로란트 · 롤 클랜은 어디서 찾나요?",
    a: "클랜원 모집에서 게임 · 활동 · 조건으로 골라 가입 신청하면 돼요. 오버워치 2(옵치) · 발로란트(발로) · 리그 오브 레전드(롤) 게임별 페이지에서 그 게임의 모집 글만 모아 볼 수도 있어요.",
  },
  {
    q: "프로팀 선수 모집 공고도 있나요?",
    a: "네. 구인공고에서 프로 · 아마추어를 골라 볼 수 있고, 오버워치 2 · 발로란트 · 리그 오브 레전드 팀의 선수 · 코칭스태프 공고가 올라와요. 지원은 무료예요.",
  },
  {
    q: "선수는 어떻게 팀을 구하나요?",
    a: "회원가입 후 프로필에 게임 · 포지션 · 티어 · 플레이 영상 링크를 채우고, 마음에 드는 공고에 지원하면 돼요. 프로필이 이력서처럼 같이 가서 따로 서류를 만들 필요가 없어요. 프로필에서 '영입 제안 받기'를 켜 두면 구단이 먼저 연락할 수도 있어요.",
  },
  {
    q: "구단이나 팀은 어떻게 선수를 구하나요?",
    a: "구단 계정으로 가입해 선수 또는 코칭스태프 공고를 올리면 돼요. 공고마다 지원서 질문을 만들 수 있어 구글 폼이 필요 없고, 지원자는 내 구단 화면에서 한 번에 보고 결과를 알려줄 수 있어요. 선수 찾기에서 조건에 맞는 선수를 직접 찾을 수도 있어요.",
  },
  {
    q: "인증 구단은 무엇인가요?",
    a: "운영진이 서류로 실제 구단인지 확인한 곳이에요. 인증된 구단은 공고와 구단 페이지에 인증 배지가 붙어요.",
  },
  {
    q: "클랜 기능은 무엇이 있나요?",
    a: "클랜을 등록하고 클랜원 모집 글을 올릴 수 있어요. 다른 클랜에 클랜대전을 신청해 결과를 남기면 게임 · 서버별 랭킹에 반영돼요.",
  },
  {
    q: "지원 결과는 어떻게 알 수 있나요?",
    a: "사이트 알림으로 알려드리고, 디스코드를 연결하면 디스코드 DM으로도 받아요.",
  },
  {
    q: "어떻게 가입하나요?",
    a: "이메일, 구글, 디스코드 계정으로 가입할 수 있어요. 가입할 때 선수 · 구단 · 대회 주최자 계정 중에서 골라요.",
  },
  // 대회 게시판 (#146 · #172)
  {
    q: "대회 정보도 볼 수 있나요?",
    a: "네. 대회 게시판에서 오버워치 2 · 발로란트 · 리그 오브 레전드 등 아마추어 · 대학 · 커뮤니티 대회의 신청 마감 · 상금 · 참가 조건을 보고 원문 링크로 신청할 수 있어요. 대회를 여는 분은 주최자 계정으로 직접 올리고, 회원 누구나 「대회 공유하기」로 알려 줄 수 있어요.",
  },
  {
    q: "내 연락처는 누가 볼 수 있나요?",
    a: "디스코드 · 이메일은 로그인한 사용자에게만, 그리고 '영입 제안 받기'를 켰을 때만 보여요. 공고에 지원하면 그 구단은 연락할 수 있도록 연락처를 볼 수 있어요. 휴대폰 번호는 받지 않아요.",
  },
  {
    q: "문의는 어디로 하나요?",
    a: `이메일 ${CONTACT_EMAIL} 또는 공식 디스코드(${DISCORD_INVITE_URL})로 문의해 주세요.`,
  },
];

/* ── 영어 (L-2b #137) — /en/about 화면 · 영어 FAQPage 구조화 데이터. /llms.txt 는 한국어 그대로 ── */
const ABOUT_SUMMARY_EN =
  "LFTALL is an esports recruiting site that connects Overwatch 2, VALORANT and League of Legends players with organizations (teams) and clans.";

export interface AboutCopy {
  summary: string;
  intro: string[];
  audience: typeof ABOUT_AUDIENCE;
  faq: typeof FAQ;
}

const ABOUT_EN: AboutCopy = {
  summary: ABOUT_SUMMARY_EN,
  intro: [
    "From pro rosters to amateur teams and coaching staff such as head coaches, coaches and analysts, you can narrow your search by game, position and tier.",
    "Players apply to postings with a single profile, and organizations post openings and manage applicants in one place. Clans recruit members and play clan wars against other clans.",
    "Every feature is free.",
  ],
  audience: [
    {
      title: "Players looking for a team",
      body: "Build a profile with your game, position, tier and gameplay clips, then apply to postings or get scouted by organizations.",
      href: "/postings",
      cta: "Browse jobs",
    },
    {
      title: "Organizations looking for players and staff",
      body: "Post player and coaching staff openings with your own application questions, so you don't need Google Forms. You can also search players directly.",
      href: "/players",
      cta: "Find players",
    },
    {
      title: "Clans looking for members",
      body: "Register your clan and recruit members. Challenge other clans to clan wars and climb the rankings for each game and server.",
      href: "/clans",
      cta: "Browse clans",
    },
  ],
  faq: [
    { q: "What is LFTALL?", a: `${ABOUT_SUMMARY_EN} Job postings, player search, team search, clan recruiting and clan wars are all in one place.` },
    { q: "Is it free?", a: "Yes. Everything is free for players, organizations and clans, from signing up and posting to applying and clan wars." },
    { q: "Which games are supported?", a: "Overwatch 2, VALORANT and League of Legends. PUBG: BATTLEGROUNDS is coming soon." },
    {
      q: "Where can I find Overwatch 2, VALORANT or LoL clans?",
      a: "Go to Clan recruiting, filter by game, activities and requirements, and send a join request. Each game also has its own page that collects only that game's recruiting posts.",
    },
    {
      q: "Are there pro team tryouts?",
      a: "Yes. In Jobs you can filter pro or amateur, and Overwatch 2, VALORANT and League of Legends teams post player and coaching staff openings. Applying is free.",
    },
    {
      q: "How do players find a team?",
      a: "Sign up, fill in your profile with your game, position, tier and gameplay clip links, then apply to postings you like. Your profile works as your resume, so there's nothing else to prepare. Turn on \"Open to offers\" and organizations can reach out to you first.",
    },
    {
      q: "How do organizations find players?",
      a: "Sign up with an organization account and post player or coaching staff openings. Each posting can have its own application questions, so you don't need Google Forms, and you can review applicants and send results from your team page. You can also search for players who match your needs.",
    },
    {
      q: "What is a verified organization?",
      a: "An organization our team has confirmed is real by checking its documents. Verified organizations get a badge on their postings and team page.",
    },
    {
      q: "What can clans do?",
      a: "Register your clan and post recruiting posts. Challenge other clans to clan wars, record the results, and they count toward the rankings for each game and server.",
    },
    { q: "How do I hear about my application results?", a: "You get a notification on the site, and a Discord DM too if you connect Discord." },
    { q: "How do I sign up?", a: "With email, Google or Discord. When you sign up you choose a player, organization or tournament host account." },
    {
      q: "Can I find tournaments here?",
      a: "Yes. The tournament board lists amateur, college and community tournaments for Overwatch 2, VALORANT, League of Legends and more, with signup deadlines, prizes and requirements. You sign up through the original link. Hosts can post their own tournaments, and any member can share one they found.",
    },
    {
      q: "Who can see my contact details?",
      a: "Your Discord and email are shown only to signed-in users, and only when \"Open to offers\" is on. When you apply to a posting, that organization can see your contact details so they can reach you. We never ask for phone numbers.",
    },
    { q: "How do I contact you?", a: `Email ${CONTACT_EMAIL} or join our official Discord (${DISCORD_INVITE_URL}).` },
  ],
};

/** 화면 언어별 소개 문구 */
export function aboutCopy(locale: "ko" | "en"): AboutCopy {
  if (locale === "en") return ABOUT_EN;
  return { summary: ABOUT_SUMMARY, intro: ABOUT_INTRO, audience: ABOUT_AUDIENCE, faq: FAQ };
}
