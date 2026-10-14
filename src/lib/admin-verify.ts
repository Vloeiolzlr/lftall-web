// 구단 인증 심사 — 데이터 형태 · 목업 · 반려 안내문 템플릿
// 실서비스: GET /api/admin/verifications?status=PENDING|REJECTED|APPROVED (없으면 전체)
// 시각은 ISO 8601 UTC — 화면에서 adminTime() 으로 바꿔 보여 줍니다 (lftall-api #37)

export type VerifyStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface VerifyDoc {
  docId: string;
  type: string; // 서류 종류 (사업자등록증 · 대회 참가 확인서 …)
  fileName: string;
  ext: "PDF" | "PNG" | "JPG" | "WEBP";
  pages: number; // 이미지는 1
  sizeLabel: string; // "1.2MB"
  /** /api/admin/uploads/{id} — 관리자만 열 수 있고, 열면 5분짜리 서명 URL 로 이동 */
  url?: string;
}

export interface VerifyRequest {
  verificationId: string;
  orgId: string;
  initials: string;
  orgName: string;
  game: string;
  level: "프로" | "아마추어";
  region: string;
  /** ISO */
  submittedAt: string;
  applicantEmail: string;
  status: VerifyStatus;
  resubmit?: boolean;
  history?: string; // 이전 반려 요약 "2026.10.04 반려 · 서류 식별 불가 (운영자 서연)"
  facts: { k: string; v: string }[];
  docs: VerifyDoc[];
  /** "운영자 민지" / "최고관리자 준호" */
  decidedBy?: string;
  /** ISO */
  decidedAt?: string;
  decisionNote?: string;
}

export const REJECT_REASONS = ["서류 식별 불가", "구단명 불일치", "공식 활동 확인 불가", "서류 유효기간 만료", "담당자 연락 불가", "기타"];

export const VERIFY_CHECKS = [
  "서류의 구단명이 신청 구단명과 같다",
  "담당자 이메일·연락처가 유효하다",
  "공식 채널에서 실제 활동이 확인된다",
  "서류가 최근 1년 이내 발급이다",
];

export const rejectTemplate = (orgName: string, reasons: string[], allowResubmit: boolean) =>
  `안녕하세요, LFTALL 운영팀입니다.\n${orgName} 구단 인증 신청을 검토했으나 아래 사유로 이번에는 승인되지 않았습니다.\n\n· ${reasons.join(
    "\n· "
  )}\n\n${allowResubmit ? "서류를 보완해 구단 정보 수정 화면에서 다시 제출해 주세요." : "자세한 내용은 운영팀 문의로 연락해 주세요."}`;

/** 오늘까지 지난 날 수 — 보는 사람 시간대의 날짜 기준 (ISO 를 받음) */
export function daysSince(iso: string, today = new Date()) {
  const t = new Date(iso);
  if (Number.isNaN(+t)) return 0;
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((day(today) - day(t)) / 86400000));
}

const doc = (docId: string, type: string, fileName: string, ext: VerifyDoc["ext"], pages: number, sizeLabel: string): VerifyDoc => ({
  docId, type, fileName, ext, pages, sizeLabel,
});
const facts = (pairs: [string, string][]) => pairs.map(([k, v]) => ({ k, v }));

export const mockVerifications: VerifyRequest[] = [
  {
    verificationId: "v1", orgId: "o7", initials: "BSB", orgName: "Busan Barrier", game: "오버워치 2", level: "아마추어", region: "한국",
    submittedAt: "2026-10-02T05:10:00Z", applicantEmail: "manager@busanbarrier.gg", status: "PENDING",
    facts: facts([["창단", "2023년"], ["활동", "OW 아마추어 리그 · 부산 지역 대회"], ["로스터", "1군 6명"], ["공식 채널", "x.com/busanbarrier"], ["담당자", "김도윤 · 010-****-2210"], ["사업자", "개인 동호회 (사업자 없음)"]]),
    docs: [doc("d1", "대회 참가 확인서", "busan_barrier_league_2026.pdf", "PDF", 2, "1.2MB"), doc("d2", "공식 SNS 운영 화면", "sns_admin_capture.png", "PNG", 1, "640KB")],
  },
  {
    verificationId: "v2", orgId: "o10", initials: "TNF", orgName: "Team Nightfall", game: "오버워치 2", level: "아마추어", region: "한국",
    submittedAt: "2026-10-03T09:40:00Z", applicantEmail: "nightfall.ow@gmail.com", status: "PENDING", resubmit: true,
    history: "2026.10.04 반려 · 서류 식별 불가 (운영자 서연)",
    facts: facts([["창단", "2024년"], ["활동", "주말 온라인 대회"], ["로스터", "1군 5명 · 서브 2명"], ["공식 채널", "discord.gg/nightfall"], ["담당자", "이서준"], ["사업자", "없음"]]),
    docs: [doc("d3", "대회 참가 확인서", "nightfall_cert_v2.pdf", "PDF", 1, "480KB")],
  },
  {
    verificationId: "v3", orgId: "o8", initials: "KOW", orgName: "KAIST Overwatch", game: "오버워치 2", level: "아마추어", region: "한국",
    submittedAt: "2026-10-04T02:15:00Z", applicantEmail: "kaist.ow@kaist.ac.kr", status: "PENDING",
    facts: facts([["창단", "2019년"], ["활동", "대학 e스포츠 리그"], ["로스터", "1군 7명"], ["공식 채널", "instagram.com/kaist_ow"], ["담당자", "박지민 (동아리 회장)"], ["사업자", "학내 동아리"]]),
    docs: [doc("d4", "동아리 등록 확인서", "club_registration.pdf", "PDF", 1, "320KB")],
  },
  {
    verificationId: "v4", orgId: "o9", initials: "RDX", orgName: "Radiant X", game: "발로란트", level: "프로", region: "한국",
    submittedAt: "2026-10-05T01:30:00Z", applicantEmail: "ops@radiantx.gg", status: "PENDING",
    facts: facts([["창단", "2021년"], ["활동", "VCT Challengers Korea"], ["로스터", "1군 5명 · 아카데미 6명"], ["공식 채널", "radiantx.gg"], ["담당자", "최현우 (운영팀장)"], ["사업자", "220-81-*****"]]),
    docs: [
      doc("d5", "사업자등록증", "radiantx_biz.pdf", "PDF", 1, "610KB"),
      doc("d6", "리그 참가 확인서", "vct_challengers_2026.pdf", "PDF", 3, "2.1MB"),
      doc("d7", "선수 계약서 표지", "contract_cover.jpg", "JPG", 1, "880KB"),
    ],
  },
  {
    verificationId: "v5", orgId: "o11", initials: "OCS", orgName: "Overclock Seoul", game: "오버워치 2", level: "프로", region: "한국",
    submittedAt: "2026-10-01T07:00:00Z", applicantEmail: "hello@overclock.gg", status: "APPROVED",
    decidedBy: "운영자 민지", decidedAt: "2026-10-05T05:22:00Z", decisionNote: "사업자등록증 확인",
    facts: facts([["창단", "2022년"], ["소속 리그", "1부"], ["로스터", "1군 6명"], ["공식 채널", "overclock.gg"], ["담당자", "정하늘"], ["사업자", "105-86-*****"]]),
    docs: [doc("d8", "사업자등록증", "overclock_biz.pdf", "PDF", 1, "540KB")],
  },
  {
    verificationId: "v6", orgId: "o12", initials: "SPK", orgName: "Spark Gaming", game: "리그 오브 레전드", level: "아마추어", region: "한국",
    submittedAt: "2026-09-28T11:20:00Z", applicantEmail: "spark.lol@naver.com", status: "REJECTED",
    decidedBy: "운영자 서연", decidedAt: "2026-09-29T01:11:00Z", decisionNote: "공식 활동 확인 불가 · 재제출 가능",
    facts: facts([["창단", "2025년"], ["활동", "-"], ["로스터", "1군 5명"], ["공식 채널", "-"], ["담당자", "한지우"], ["사업자", "없음"]]),
    docs: [doc("d9", "팀 소개서", "spark_intro.pdf", "PDF", 2, "1.0MB")],
  },
];
