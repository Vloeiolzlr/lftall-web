// 신청함 — 받은 · 보낸 대전 · 용병 · 가입 신청
// 실서비스: GET /api/inbox (클랜장·운영진은 클랜 앞으로 온 것도, 열어 보면 읽음 처리)
// 디스코드 DM 의 "확인하기" 링크 → /inbox?id={id}
// 규칙: 신청자의 디스코드는 신청을 받은 쪽에 항상 보이고, 받은 쪽 디스코드는 수락해야 신청자에게 보입니다.
//       신청을 취소하거나 글이 마감되면 신청자 디스코드는 다시 가려집니다.
// 서버는 at(ISO) · detail(원본 값)만 보내고, 화면 문구(시각 · 설명 줄 · 항목)는 여기서 만듭니다 (#31 결정).
// 클랜대전 신청은 게시판 상대 구함으로만 생기고 수락하면 바로 일정이 잡혀서, 신청함에는 따로 오지 않아요.
import { GAME_CONFIG } from "./games";
import { GameTitle } from "./types";
import { labelOf } from "@/i18n/labels";
import { formatWhen } from "@/i18n/format";

type Lc = "ko" | "en";

export type InboxBox = "received" | "sent";
export type InboxKind = "MATCH" | "MERC" | "OFFER" | "JOIN";
export type InboxStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CLOSED" | "CANCELED";

/** 화면 문구를 만들 원본 값 — 신청 종류마다 있는 것만 옵니다 */
export interface InboxDetail {
  /** 코드 OW2 · VAL · LOL */
  game?: string;
  /** 코드 KR · ASIA · NA */
  server?: string;
  /** 게시판 글의 경기 시각 (ISO) */
  startsAt?: string;
  format?: string;
  /** 용병 · 가입 신청자의 포지션 · 신청 시점 티어 */
  position?: string;
  tier?: string;
  /** 용병 구함 글의 원하는 티어 */
  minTier?: string;
  /** 팀으로 보낸 신청 (상대 구함 · 용병 제안) 의 신청 시점 리그 · 승강전 · 명단 수 */
  league?: string;
  promo?: boolean;
  rosterSize?: number;
  /** 모집 글 가입 신청의 관심 게임 */
  interestGames?: string[];
}

export interface InboxItem {
  id: string;
  box: InboxBox;
  kind: InboxKind;
  status: InboxStatus;
  unread: boolean;
  /** 신청 시각 (ISO) */
  at: string;
  /** 상대 — 클랜이면 tag 가 있어요 */
  who: string;
  tag?: string;
  /** 상대 프로필 · 클랜 페이지 */
  href: string;
  /** 볼 수 있을 때만 서버가 내려줍니다 */
  discord?: string;
  /** 신청한 글 제목 (클랜 팀 가입이면 클랜 이름) */
  target: string;
  msg?: string;
  /** 클랜원 모집 글로 들어온 가입 신청 — 상세에 "모집 글 보기" */
  recruitId?: string;
  detail: InboxDetail;
}

/** label 은 한국어 — 영어 화면은 messages inbox.kind.* · inbox.status.* */
export const INBOX_KIND: Record<InboxKind, { label: string; cls: string }> = {
  MATCH: { label: "대전", cls: "bg-accent-soft text-accent" },
  MERC: { label: "용병", cls: "bg-ink text-bg" },
  OFFER: { label: "용병 제안", cls: "bg-surface-2 text-ink" },
  JOIN: { label: "가입", cls: "bg-surface-2 text-ink" },
};
export const INBOX_STATUS: Record<InboxStatus, { label: string; cls: string }> = {
  PENDING: { label: "답 기다림", cls: "bg-surface-2 text-ink" },
  ACCEPTED: { label: "수락함", cls: "bg-accent-soft text-accent" },
  DECLINED: { label: "거절함", cls: "bg-surface-2 text-dim" },
  CLOSED: { label: "마감됨", cls: "bg-surface-2 text-dim" },
  CANCELED: { label: "취소함", cls: "bg-surface-2 text-dim" },
};

/* ── 화면 문구 만들기 ── */

const GAME_LABEL: Record<string, GameTitle> = { OW2: "오버워치 2", VAL: "발로란트", LOL: "리그 오브 레전드" };
/** 코드(OW2)든 표시값(오버워치 2)이든 표시값으로 */
export const gameLabel = (g?: string) => (g ? GAME_LABEL[g] ?? g : "");
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const p2 = (n: number) => String(n).padStart(2, "0");

/** 신청 시각 "10.07 14:20" · "Oct 7 14:20" (내 컴퓨터 시간대) */
export function inboxAt(iso: string, locale: Lc = "ko"): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return iso;
  const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  if (locale === "en") return `${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d)} ${hm}`;
  return `${p2(d.getMonth() + 1)}.${p2(d.getDate())} ${hm}`;
}

/** 경기 시각 "오늘 21:00" · "내일 21:00" · "10.11(토) 15:00" (영어는 "Today 21:00" · "Oct 11 (Sat) 15:00") */
export function matchWhen(iso: string, now = new Date(), locale: Lc = "ko"): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return iso;
  if (locale === "en") return formatWhen(d, "en", now);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86400000);
  const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  if (diff === 0) return `오늘 ${hm}`;
  if (diff === 1) return `내일 ${hm}`;
  return `${p2(d.getMonth() + 1)}.${p2(d.getDate())}(${DOW[d.getDay()]}) ${hm}`;
}

/** 티어 a("마스터 2") 가 b("마스터 3") 보다 낮은지 — 이름이 같으면 단계 숫자가 작을수록 높아요 */
function tierBelow(game: string | undefined, a: string, b: string): boolean {
  const tiers = GAME_CONFIG[gameLabel(game) as GameTitle]?.tiers;
  if (!tiers) return false;
  const [an, ad] = a.split(" ");
  const [bn, bd] = b.split(" ");
  const ai = tiers.indexOf(an);
  const bi = tiers.indexOf(bn);
  if (ai < 0 || bi < 0) return false;
  if (ai !== bi) return ai < bi;
  return Number(ad || 0) > Number(bd || 0);
}

/** 영어 화면 문구 (L-3a #139) — 한국어는 아래 함수 안에 그대로 */
const EN = {
  league: (l: string) => `${l} league`,
  clan: "Clan",
  player: "Player",
  joinRecruit: "Clan recruiting post · Join the whole clan",
  join: "Clan join request",
  joinTeam: (g: string) => ` · ${g} team`,
  kind: { MATCH: "Looking for opponent", MERC: "Looking for mercenary", OFFER: "Mercenary offer" },
  minTier: (t: string) => `${t}+ wanted`,
  position: "Position",
  tier: "Tier",
  rosterMatch: "Expected roster",
  roster: "Team roster",
  people: (n: number) => `${n} ${n === 1 ? "player" : "players"}`,
  leagueKey: "League",
  promo: (l: string) => `${l} · Promotion`,
  interest: "Games",
  via: "Via",
  viaRecruit: "Clan recruiting post",
  below: (t: string) => `Below the wanted tier (${t}). You can still accept.`,
};

/** 상대 이름 아래 한 줄 — 선수면 포지션 · 티어, 클랜이면 게임 · 리그 */
export function whoMeta(x: InboxItem, locale: Lc = "ko"): string {
  const d = x.detail;
  const L = (v?: string) => labelOf(v, locale);
  const g = L(gameLabel(d.game));
  const en = locale === "en";
  if (x.tag) return [g, d.league ? (en ? EN.league(L(d.league)) : `${d.league} 리그`) : ""].filter(Boolean).join(" · ") || (en ? EN.clan : "클랜");
  const pt = [L(d.position), L(d.tier)].filter(Boolean).join(" ");
  return [en ? EN.player : "선수", g, pt].filter(Boolean).join(" · ");
}

/** 신청한 글 아래 한 줄 — 종류 · 경기 시각 · 방식 · 원하는 티어 */
export function targetMeta(x: InboxItem, locale: Lc = "ko"): string {
  const d = x.detail;
  const L = (v?: string) => labelOf(v, locale);
  const en = locale === "en";
  if (x.kind === "JOIN") {
    if (en) return x.recruitId ? EN.joinRecruit : `${EN.join}${d.game ? EN.joinTeam(L(gameLabel(d.game))) : ""}`;
    return x.recruitId ? "클랜원 모집 글 · 클랜 전체 가입 신청" : `클랜 가입 신청${d.game ? ` · ${gameLabel(d.game)} 팀` : ""}`;
  }
  const kind = en ? EN.kind[x.kind] : { MATCH: "상대 구함", MERC: "용병 구함", OFFER: "용병 지원" }[x.kind];
  return [
    kind,
    L(gameLabel(d.game)),
    d.startsAt ? matchWhen(d.startsAt, new Date(), locale) : "",
    L(d.format ?? ""),
    x.kind === "MERC" && d.minTier ? (en ? EN.minTier(L(d.minTier)) : `원하는 티어 ${d.minTier} 이상`) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export type InboxFact = [string, string, ("danger" | "accent")?];

/** 상세 항목 [이름, 값, 강조] */
export function inboxFacts(x: InboxItem, locale: Lc = "ko"): InboxFact[] {
  const d = x.detail;
  const L = (v?: string) => labelOf(v, locale);
  const en = locale === "en";
  const out: InboxFact[] = [];
  if (d.position) out.push([en ? EN.position : "포지션", L(d.position)]);
  if (d.tier) out.push([en ? EN.tier : "티어", L(d.tier), x.kind === "MERC" && d.minTier && tierBelow(d.game, d.tier, d.minTier) ? "danger" : undefined]);
  if (d.rosterSize != null)
    out.push([x.kind === "MATCH" ? (en ? EN.rosterMatch : "예상 명단") : en ? EN.roster : "팀 명단", en ? EN.people(d.rosterSize) : `${d.rosterSize}명`]);
  if (d.league && x.kind === "MATCH")
    out.push([en ? EN.leagueKey : "리그", d.promo ? (en ? EN.promo(L(d.league)) : `${d.league} · 승강전`) : L(d.league), d.promo ? "accent" : undefined]);
  if (d.interestGames?.length) out.push([en ? EN.interest : "관심 게임", d.interestGames.map((g) => L(gameLabel(g))).join(" · "), "accent"]);
  if (x.recruitId) out.push([en ? EN.via : "신청 경로", en ? EN.viaRecruit : "클랜원 모집 글"]);
  return out;
}

/** 받은 쪽 경고 — 원하는 티어보다 낮은 용병 신청 */
export function inboxNote(x: InboxItem, locale: Lc = "ko"): string {
  const d = x.detail;
  if (x.box === "received" && x.kind === "MERC" && d.tier && d.minTier && tierBelow(d.game, d.tier, d.minTier))
    return locale === "en" ? EN.below(labelOf(d.minTier, "en")) : `원하는 티어(${d.minTier})보다 낮아요. 수락은 할 수 있어요.`;
  return "";
}

/* ── 목업 (서버 모양 그대로) ── */

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
const hoursLater = (h: number) => new Date(Date.now() + h * 3600000).toISOString();
const I = (o: Omit<InboxItem, "status" | "unread"> & Partial<Pick<InboxItem, "status" | "unread">>): InboxItem => ({ status: "PENDING", unread: false, ...o });

export const mockInbox: InboxItem[] = [
  I({ id: "r1", box: "received", kind: "MERC", unread: true, at: hoursAgo(2), who: "WinterBear", href: "/players/WinterBear", discord: "winterbear#2041",
    target: "내일 매치 딜러 2명 급구", msg: "히트스캔 주로 해요. 디코 음성 가능합니다!",
    detail: { game: "OW2", server: "KR", startsAt: hoursLater(26), format: "5판 3선승", position: "딜러", tier: "마스터 2", minTier: "그랜드마스터 5" } }),
  I({ id: "r2", box: "received", kind: "MATCH", unread: true, at: hoursAgo(5), who: "Nova Esports", tag: "NOVA", href: "/clans/nova", discord: "nova_lead#0217",
    target: "오늘 밤 3판 2선승 매치 상대 구합니다", msg: "저희도 마스터 중위권이에요. 방은 저희가 만들게요!",
    detail: { game: "OW2", server: "KR", startsAt: hoursLater(3), format: "3판 2선승", league: "마스터", promo: false, rosterSize: 5 } }),
  I({ id: "r3", box: "received", kind: "JOIN", unread: true, at: hoursAgo(18), who: "Kkomi", href: "/players/Kkomi", discord: "kkomi#7710",
    target: "Busan Barrier", msg: "부산 살아요! 화·목 내전 꼭 참여할게요.",
    detail: { game: "OW2", server: "KR", position: "탱커", tier: "다이아몬드 1" } }),
  I({ id: "r7", box: "received", kind: "JOIN", unread: true, at: hoursAgo(1), who: "sora_tank", href: "/players/sora_tank", discord: "sora.tank#1120",
    target: "부산 종합 클랜 Busan Barrier에서 함께할 클랜원 모집", recruitId: "rc1", msg: "부산 살고 화·목 저녁 내전 참여할 수 있어요!",
    detail: { interestGames: ["OW2", "VAL"] } }),
  I({ id: "r5", box: "received", kind: "MERC", status: "ACCEPTED", at: hoursAgo(42), who: "lumi_heal", href: "/players/lumi_heal", discord: "lumi_heal#5531",
    target: "오늘 21시 매치 힐러 한 명 구해요", msg: "루시우·바티 가능해요",
    detail: { game: "OW2", server: "KR", startsAt: hoursAgo(41), format: "3판 2선승", position: "힐러", tier: "마스터 2", minTier: "마스터 3" } }),
  I({ id: "r6", box: "received", kind: "JOIN", status: "DECLINED", at: hoursAgo(100), who: "tryhard_99", href: "/players/tryhard_99",
    target: "Busan Barrier", detail: { game: "OW2", server: "KR", position: "딜러", tier: "플래티넘 1" } }),
  I({ id: "s1", box: "sent", kind: "MATCH", at: hoursAgo(7), who: "Moonlight", tag: "MOON", href: "/clans/moon",
    target: "주말 오후 5판 3선승 매치 상대 찾아요", msg: "부산 클랜이에요, 토요일 좋습니다!",
    detail: { game: "OW2", server: "KR", startsAt: hoursLater(52), format: "5판 3선승", league: "마스터", promo: false, rosterSize: 6 } }),
  I({ id: "s2", box: "sent", kind: "OFFER", status: "ACCEPTED", at: hoursAgo(24), who: "ghost_kr", href: "/players/ghost_kr", discord: "ghost_kr#9024",
    target: "척후대 용병 · 평일 밤 가능", msg: "금요일 단판 매치에 척후대로 함께해 주실 수 있을까요?",
    detail: { game: "VAL", server: "KR", startsAt: hoursLater(30), format: "단판", position: "척후대", tier: "불멸 3", league: "초월자", rosterSize: 6 } }),
  I({ id: "s3", box: "sent", kind: "MATCH", status: "CLOSED", at: hoursAgo(72), who: "Daegu Nights", tag: "DGN", href: "/clans/dgn",
    target: "주말 오후 5판 3선승 매치 상대 찾아요", detail: { game: "OW2", server: "KR", startsAt: hoursAgo(50), format: "5판 3선승", league: "다이아몬드", rosterSize: 5 } }),
];
