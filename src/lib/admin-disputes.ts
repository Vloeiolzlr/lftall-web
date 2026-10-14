// 클랜대전 분쟁 판정 — 결과 불일치 · 노쇼 신고
// 실서비스: GET /api/admin/clan-war-disputes?status=OPEN|DECIDED (대기 전부 + 완료 최근 100건)
// 시각은 ISO 8601 UTC — when · opened · at · decidedAt (lftall-api #43)

export type DisputeKind = "MISMATCH" | "NOSHOW";
export type DisputeOutcome = "A" | "B" | "VOID";

export interface DisputeSide {
  tag: string;
  name: string;
  /** 리그 이름 · 배치 중이면 "배치 중" */
  meta: string;
  rating: number;
  /** 그 팀 기준 스코어 ("미입력") · 노쇼면 "노쇼 신고" / "소명" / "응답 없음" */
  score: string;
  /** 입력 · 신고 · 소명 시각 (ISO) · 없으면 "" */
  at: string;
  /** 스크린샷 URL — 목업은 빈 문자열로 개수만 */
  shots: string[];
  memo?: string;
}

export interface ClanWarDispute {
  id: string;
  kind: DisputeKind;
  status: "OPEN" | "DECIDED";
  game: string;
  format: string;
  /** 경기 시각 (ISO) */
  when: string;
  /** 분쟁 접수 시각 (ISO) */
  opened: string;
  promo?: boolean;
  /** 결과 불일치: 양쪽 · 노쇼: a = 신고한 팀, b = 신고된 팀 */
  a: DisputeSide;
  b: DisputeSide;
  /** [표시, 톤, 문구] */
  notes: ["!" | "✓" | "·", "danger" | "accent" | "dim", string][];
  /** ISO */
  decidedAt?: string;
  /** "운영자 민지 · BSB 3 : 1 승 · 사유" / "운영자 민지 · 무효 · 사유" / "자동 처리 · RDX 노쇼 몰수승" */
  decision?: string;
}

export const DISPUTE_KIND: Record<DisputeKind, { label: string; cls: string }> = {
  MISMATCH: { label: "결과 불일치", cls: "bg-danger-soft text-danger" },
  NOSHOW: { label: "노쇼 신고", cls: "bg-ink text-bg" },
};

/** 승리 팀 기준 고를 수 있는 최종 스코어 */
export const DISPUTE_SCORES: Record<string, string[]> = {
  단판: ["1 : 0"],
  "3판 2선승": ["2 : 0", "2 : 1"],
  "5판 3선승": ["3 : 0", "3 : 1", "3 : 2"],
};

/** Elo K=32 · 승강전 1.5배 (clan-war.ts 와 같은 계산) */
export const disputeDelta = (mine: number, opp: number, win: boolean, promo?: boolean) => {
  const k = promo ? 48 : 32;
  const e = 1 / (1 + Math.pow(10, (opp - mine) / 400));
  return Math.round(k * ((win ? 1 : 0) - e));
};

const shots = (n: number) => Array.from({ length: n }, () => "");

export const mockDisputes: ClanWarDispute[] = [
  {
    id: "d1", kind: "MISMATCH", status: "OPEN", game: "오버워치 2", format: "5판 3선승", when: "2026-10-02T12:00:00Z", opened: "2026-10-02T15:12:00Z", promo: true,
    a: { tag: "BSB", name: "Busan Barrier", meta: "마스터 1,284", rating: 1284, score: "3 : 2", at: "2026-10-02T14:41:00Z", shots: shots(3), memo: "4세트 끝나고 상대가 재경기 요청했는데 저희는 동의 안 했어요." },
    b: { tag: "OVC", name: "Overclock Academy", meta: "그랜드마스터 1,402", rating: 1402, score: "3 : 2", at: "2026-10-02T15:12:00Z", shots: shots(1), memo: "5세트 중 BSB 한 명이 튕겨서 재접속, 그 판은 무효로 하기로 했었습니다." },
    notes: [
      ["!", "danger", "두 팀 모두 자기 팀 3 : 2 승리로 입력했어요"],
      ["✓", "accent", "BSB는 최종 결과 화면 포함 3장 · OVC는 4세트 화면 1장"],
      ["·", "dim", "이전 대전 1회 (09.24 OVC 3 : 1 승) · 분쟁 이력 없음"],
    ],
  },
  {
    id: "d2", kind: "NOSHOW", status: "OPEN", game: "발로란트", format: "단판", when: "2026-10-05T13:00:00Z", opened: "2026-10-05T13:31:00Z",
    a: { tag: "SPK", name: "Spike Rush", meta: "다이아몬드 1,040", rating: 1040, score: "노쇼 신고", at: "2026-10-05T13:31:00Z", shots: shots(2), memo: "22시 정각에 방 만들고 30분 기다렸는데 아무도 안 들어왔어요." },
    b: { tag: "RDX", name: "Radiant X", meta: "다이아몬드 1,088", rating: 1088, score: "응답 없음", at: "", shots: [] },
    notes: [
      ["!", "danger", "RDX는 신고 후 24시간 안에 소명하지 않으면 노쇼로 판정할 수 있어요"],
      ["✓", "accent", "SPK 스크린샷에 22:00 · 22:28 커스텀 대기 화면"],
      ["·", "dim", "RDX 최근 30일 노쇼 신고 0건"],
    ],
  },
  {
    id: "d3", kind: "MISMATCH", status: "DECIDED", game: "오버워치 2", format: "3판 2선승", when: "2026-09-27T11:00:00Z", opened: "2026-09-27T13:40:00Z",
    a: { tag: "SLD", name: "Seoul Lions", meta: "마스터 1,312", rating: 1312, score: "2 : 1", at: "2026-09-27T13:05:00Z", shots: shots(2) },
    b: { tag: "MOON", name: "Moonlight", meta: "마스터 1,301", rating: 1301, score: "1 : 2", at: "2026-09-27T13:40:00Z", shots: shots(2), memo: "3세트 점령 시간 판정이 애매했어요" },
    notes: [["·", "dim", "양쪽 스코어가 같았는데 상대 기준으로 잘못 입력한 경우"]],
    decidedAt: "2026-09-28T02:02:00Z",
    decision: "운영자 민지 · SLD 2 : 1 승 · MOON 쪽 입력 실수로 확인",
  },
];
