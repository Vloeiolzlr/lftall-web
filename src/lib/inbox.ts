// 신청함 — 받은 · 보낸 대전 · 용병 · 가입 · 클랜대전 신청
// 실서비스: GET /api/inbox?box=received|sent (클랜장·운영진은 클랜 앞으로 온 것도)
// 디스코드 DM 의 "확인하기" 링크 → /inbox?id={id}
// 규칙: 신청자의 디스코드는 신청을 받은 쪽에 항상 보이고, 받은 쪽 디스코드는 수락해야 신청자에게 보입니다.
//       신청을 취소하거나 글이 마감되면 신청자 디스코드는 다시 가려집니다.

export type InboxBox = "received" | "sent";
export type InboxKind = "MATCH" | "MERC" | "OFFER" | "JOIN" | "WAR";
export type InboxStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CLOSED" | "CANCELED";

export interface InboxItem {
  id: string;
  box: InboxBox;
  kind: InboxKind;
  status: InboxStatus;
  unread: boolean;
  at: string;
  /** 상대 — 클랜이면 tag 가 있어요 */
  who: string;
  tag?: string;
  whoMeta: string;
  /** 상대 프로필 · 클랜 페이지 */
  href: string;
  /** 볼 수 있을 때만 서버가 내려줍니다 */
  discord?: string;
  target: string;
  targetMeta: string;
  /** [이름, 값, 강조] */
  facts: [string, string, ("danger" | "accent")?][];
  msg?: string;
  /** 받은 쪽에 보여주는 경고 (원하는 티어보다 낮음 등) */
  note?: string;
  /** 클랜대전 신청은 클랜대전 화면에서 일정 · 명단까지 처리 */
  war?: boolean;
  /** 클랜원 모집 글로 들어온 가입 신청 — 상세에 "모집 글 보기" */
  recruitId?: string;
}

export const INBOX_KIND: Record<InboxKind, { label: string; cls: string }> = {
  MATCH: { label: "대전", cls: "bg-accent-soft text-accent" },
  MERC: { label: "용병", cls: "bg-ink text-bg" },
  OFFER: { label: "용병 제안", cls: "bg-surface-2 text-ink" },
  JOIN: { label: "가입", cls: "bg-surface-2 text-ink" },
  WAR: { label: "클랜대전", cls: "bg-accent-fill text-accent-fill-ink" },
};
export const INBOX_STATUS: Record<InboxStatus, { label: string; cls: string }> = {
  PENDING: { label: "답 기다림", cls: "bg-surface-2 text-ink" },
  ACCEPTED: { label: "수락함", cls: "bg-accent-soft text-accent" },
  DECLINED: { label: "거절함", cls: "bg-surface-2 text-dim" },
  CLOSED: { label: "마감됨", cls: "bg-surface-2 text-dim" },
  CANCELED: { label: "취소함", cls: "bg-surface-2 text-dim" },
};

const I = (o: Omit<InboxItem, "status" | "unread"> & Partial<Pick<InboxItem, "status" | "unread">>): InboxItem => ({ status: "PENDING", unread: false, ...o });

export const mockInbox: InboxItem[] = [
  I({ id: "r1", box: "received", kind: "MERC", unread: true, at: "10.07 14:20", who: "WinterBear", href: "/players/WinterBear", whoMeta: "선수 · 딜러 마스터 2 · 대전 경험 12전", discord: "winterbear#2041",
    target: "내일 매치 딜러 2명 급구", targetMeta: "용병 구함 · 내일 21:00 · 5판 3선승 · 원하는 티어 그랜드마스터 5 이상",
    facts: [["포지션", "딜러"], ["티어", "마스터 2", "danger"], ["평균 변화", "그랜드마스터 5 → 마스터 1"]], msg: "히트스캔 주로 해요. 디코 음성 가능합니다!",
    note: "원하는 티어(그랜드마스터 5)보다 낮아요. 수락은 할 수 있어요." }),
  I({ id: "r2", box: "received", kind: "MATCH", unread: true, at: "10.07 11:05", who: "Nova Esports", tag: "NOVA", href: "/clans/nova", whoMeta: "오버워치 2 · 마스터 리그 5위 · 12승 8패", discord: "nova_lead#0217",
    target: "오늘 밤 3판 2선승 매치 상대 구합니다", targetMeta: "상대 구함 · 오늘 22:00 · 3판 2선승 · 레이팅 반영",
    facts: [["예상 명단", "5명 · 평균 마스터 2"], ["리그 차이", "같은 리그"]], msg: "저희도 마스터 중위권이에요. 방은 저희가 만들게요!" }),
  I({ id: "r3", box: "received", kind: "JOIN", unread: true, at: "10.06 22:41", who: "Kkomi", href: "/players/Kkomi", whoMeta: "선수 · 오버워치 2", discord: "kkomi#7710",
    target: "Busan Barrier · 오버워치 2 팀", targetMeta: "클랜 가입 신청 · 모집: 탱커 · 힐러 · 다이아몬드 이상",
    facts: [["포지션", "탱커"], ["티어", "다이아몬드 1", "accent"], ["조건", "모집 조건에 맞아요", "accent"]], msg: "부산 살아요! 화·목 내전 꼭 참여할게요." }),
  I({ id: "r7", box: "received", kind: "JOIN", unread: true, at: "10.07 16:30", who: "sora_tank", href: "/players/sora_tank", whoMeta: "선수 · 오버워치 2 탱커 마스터 1 · 발로란트 초월자 2", discord: "sora.tank#1120",
    target: "부산 종합 클랜 Busan Barrier에서 함께할 클랜원 모집", targetMeta: "클랜원 모집 글 · 클랜 전체 가입 신청", recruitId: "rc1",
    facts: [["관심 게임", "오버워치 2 · 발로란트", "accent"], ["신청 경로", "클랜원 모집 글"]], msg: "부산 살고 화·목 저녁 내전 참여할 수 있어요!" }),
  I({ id: "r4", box: "received", kind: "WAR", at: "10.06 18:12", who: "Seoul Lions", tag: "SLD", href: "/clans/sld", whoMeta: "오버워치 2 · 마스터 리그 1위 · 22승 10패",
    target: "클랜대전 매치 신청", targetMeta: "10.09(목) 21:00 · 5판 3선승 · 이기면 +17 / 지면 −15", facts: [["구분", "매치"], ["방식", "5판 3선승"]],
    msg: "목요일 21시 어떠세요? 방은 저희가 만들게요.", war: true }),
  I({ id: "r5", box: "received", kind: "MERC", status: "ACCEPTED", at: "10.05 20:02", who: "lumi_heal", href: "/players/lumi_heal", whoMeta: "선수 · 힐러 마스터 2", discord: "lumi_heal#5531",
    target: "오늘 21시 매치 힐러 한 명 구해요", targetMeta: "용병 구함 · 10.05 21:00 · 3판 2선승", facts: [["포지션", "힐러"], ["티어", "마스터 2"]], msg: "루시우·바티 가능해요" }),
  I({ id: "r6", box: "received", kind: "JOIN", status: "DECLINED", at: "10.03 09:30", who: "tryhard_99", href: "/players/tryhard_99", whoMeta: "선수 · 오버워치 2",
    target: "Busan Barrier · 오버워치 2 팀", targetMeta: "클랜 가입 신청", facts: [["포지션", "딜러"], ["티어", "플래티넘 1", "danger"]] }),
  I({ id: "s1", box: "sent", kind: "MATCH", at: "10.07 09:12", who: "Moonlight", tag: "MOON", href: "/clans/moon", whoMeta: "오버워치 2 · 마스터 리그 2위",
    target: "주말 오후 5판 3선승 매치 상대 찾아요", targetMeta: "상대 구함 · 10.11(토) 15:00 · 레이팅 반영", facts: [["보낸 명단", "6명 · 평균 마스터 1"]], msg: "부산 클랜이에요, 토요일 좋습니다!" }),
  I({ id: "s2", box: "sent", kind: "OFFER", status: "ACCEPTED", at: "10.06 16:40", who: "ghost_kr", href: "/players/ghost_kr", whoMeta: "선수 · 척후대 불멸 3 · 발로란트", discord: "ghost_kr#9024",
    target: "척후대 용병 · 평일 밤 가능", targetMeta: "용병 지원 · 발로란트 · 평일 21:00 ~ 01:00", facts: [["제안한 팀", "발로란트 팀"], ["평균 변화", "초월자 3 → 초월자 2"]], msg: "금요일 단판 매치에 척후대로 함께해 주실 수 있을까요?" }),
  I({ id: "s3", box: "sent", kind: "MATCH", status: "CLOSED", at: "10.04 13:15", who: "Daegu Nights", tag: "DGN", href: "/clans/dgn", whoMeta: "오버워치 2 · 다이아몬드 리그 2위",
    target: "주말 오후 5판 3선승 매치 상대 찾아요", targetMeta: "상대 구함 · 10.05(일) 15:00", facts: [["결과", "다른 클랜과 매치가 잡혔어요"]] }),
];
