"use client";

import { RichTextEditor } from "@/components/RichTextEditor";
import { isRichEmpty, richLength } from "@/lib/rich-text";
import { RichText } from "@/components/RichText";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, OrgVerification, saveManagedOrg, saveMemberProfile, saveOrg, uploadFile } from "@/lib/api";
import { readSession, saveSession } from "@/lib/session";
import { GameTitle, PostingLevel } from "@/lib/types";
import { GAMES } from "@/lib/postings";
import { ORG_AREAS, ORG_LINK_KINDS, ORG_TIERS, OrgTier, orgAreaLabel, orgTierLabel, VerifyRoute } from "@/lib/orgs";
import { findErrorAnchor, smoothScrollToEl } from "@/lib/scroll";
import { Select } from "@/components/ui/Select";
import { EntityAvatar } from "@/components/EntityAvatar";

type Errors = Partial<Record<"name" | "game" | "region" | "contact", string>>;

interface ChannelLink {
  id: number;
  kind: string;
  url: string;
}

let uid = 2;

const STEPS = [
  { num: 1, label: "기본 정보", note: "구단명 · 종목 · 지역 · 리그" },
  { num: 2, label: "연락 채널", note: "지원 문의 채널" },
  { num: 3, label: "인증", note: "선택 · 나중에 가능" },
];

const VERIFY_OPTIONS: { value: VerifyRoute; title: string; desc: string }[] = [
  { value: "BUSINESS", title: "사업자등록증", desc: "법인 · 개인사업자로 운영되는 구단" },
  { value: "LEAGUE", title: "리그 등록 확인", desc: "LCK · OWCS · VCT 등 공식 리그 참가 팀 명단" },
  { value: "LATER", title: "나중에 신청", desc: "지금은 건너뛰고 공고부터 올립니다" },
];

/** 온보딩·수정이 공유하는 구단 폼 값입니다. */
export interface OrgFormValues {
  name: string;
  level: PostingLevel;
  /** 종목 여러 개 (#105) — 대표 종목 없이 모두 같게 보여요. 순서는 GAMES 순서. 빈 배열 = 아직 안 고름 */
  games: GameTitle[];
  /** 소속 리그 — TIER1 · TIER2 · AMATEUR (level 은 여기서 정해집니다) */
  league: OrgTier;
  /** 활동 지역 — KR · ASIA · NA · EU */
  region: string;
  founded: string;
  intro: string;
  discord: string;
  email: string;
  links: ChannelLink[];
  verify: VerifyRoute;
  verifyRef: string;
  /** 지금 저장된 로고 주소 (수정 화면 초기값) — 없으면 대표 게임 로고 */
  logoUrl?: string;
}

const DEFAULTS: OrgFormValues = {
  name: "",
  level: "PRO",
  games: [],
  league: "TIER1",
  region: "all",
  founded: "",
  intro: "",
  discord: "",
  email: "",
  links: [{ id: 1, kind: "X", url: "" }],
  verify: "LATER",
  verifyRef: "",
};

const cloneLinks = (links: ChannelLink[]) => links.map((l) => ({ ...l }));

/** 변경 여부 판정에 쓰는 스칼라 필드 */
const SCALARS = [
  "name", "level", "league", "region", "founded",
  "intro", "discord", "email", "verify", "verifyRef",
] as const;

export function OrgOnboardingForm({
  mode = "create",
  initial,
  orgId,
  verifyStatus = "NONE",
  adminMemberId,
  managed = false,
}: {
  mode?: "create" | "edit";
  /** 수정 모드의 초기값 — 저장 기준선이 되기도 합니다 */
  initial?: OrgFormValues;
  orgId?: string;
  /** GET /api/orgs/me 의 verification — 인증 · 심사 중이면 인증 칸을 막습니다 */
  verifyStatus?: OrgVerification;
  /** 관리자 모드 (lftall-api #100, mode="edit" 와 함께) — 회원 관리에서 이 구단 정보를 고칩니다.
   *  저장 전에 사유를 받고, 로고는 지우기만, 인증 칸은 숨김, 저장하면 회원 관리로 돌아갑니다 */
  adminMemberId?: string;
  /** 대신 만든 구단 (lftall-api #110) — 관리자가 미가입 팀의 구단을 만들고 고칩니다.
   *  한 화면에 다 보이고, 연락처 · 인증 칸 없이 공개 채널만, 저장하면 대신 올리기로 돌아갑니다 */
  managed?: boolean;
}) {
  const admin = !!adminMemberId;
  /** 관리자 모드 — 수정 사유 (처리 기록 · 회원 알림에 남음) */
  const [reason, setReason] = useState("");
  // 인증 상태 — 심사 신청에 성공하거나 서버가 409 로 알려 주면 그 상태로 바꿉니다
  const [status, setStatus] = useState<OrgVerification>(verifyStatus);
  // 반려 뒤 다시 낼 수 없는 신청 — 서버가 409 RESUBMIT_NOT_ALLOWED 로 알려 줄 때만 압니다
  const [noResubmit, setNoResubmit] = useState(false);
  const isEdit = mode === "edit";
  // 수정 · 대신 만들기는 세 블록을 한 화면에 (단계 없음)
  const onePage = isEdit || managed;
  const base: OrgFormValues = initial ?? DEFAULTS;

  const [step, setStep] = useState(1);
  const [name, setName] = useState(base.name);
  const [level, setLevel] = useState<PostingLevel>(base.level);
  const [games, setGames] = useState<GameTitle[]>(base.games);
  // 로고가 없을 때 기본 아이콘처럼 하나만 필요한 곳은 첫 종목을 씀 (화면에 "대표" 라고 안 보여요)
  const game: "all" | GameTitle = games[0] ?? "all";
  const toggleGame = (g: GameTitle) => {
    setGames((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g].sort((a, b) => GAMES.indexOf(a) - GAMES.indexOf(b))
    );
    setErrors((x) => ({ ...x, game: undefined }));
    touched();
  };
  const [league, setLeague] = useState<OrgTier>(base.league);
  const [region, setRegion] = useState(base.region);
  const [founded, setFounded] = useState(base.founded);
  const [intro, setIntro] = useState(base.intro);
  const [discord, setDiscord] = useState(base.discord);
  const [email, setEmail] = useState(base.email);
  const [links, setLinks] = useState<ChannelLink[]>(() => cloneLinks(base.links));
  const [verify, setVerify] = useState<VerifyRoute>(base.verify);
  const [verifyRef, setVerifyRef] = useState(base.verifyRef);
  const [errors, setErrors] = useState<Errors>({});
  const [scrollToErr, setScrollToErr] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  // 방금 저장에 인증 신청이 들어갔는지 — 저장 뒤 인증 선택을 "나중에" 로 되돌려도 안내 문구는 맞게
  const [sentVerify, setSentVerify] = useState(false);

  // 저장된 값의 기준선 — 저장 성공 시 갱신되고 "변경 취소"의 기준이 됩니다
  const [saved, setSaved] = useState<OrgFormValues>(() => ({ ...base, links: cloneLinks(base.links) }));

  // 로고 · 인증 서류 — 고르면 미리보기, 저장할 때 업로드 (수정 화면은 저장된 로고로 시작)
  const [logo, setLogo] = useState<{ file?: File; url: string } | null>(base.logoUrl ? { url: base.logoUrl } : null);
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const router = useRouter();

  const current: OrgFormValues = {
    name, level, games, league, region, founded,
    intro, discord, email, links, verify, verifyRef,
  };
  // 서버는 gameTitles(여러 개)로 덮어써요. game 은 예전 서버 호환용 첫 종목
  const gamePayload = { game: games[0], gameTitles: games };

  const dirty =
    SCALARS.some((k) => current[k] !== saved[k]) ||
    games.join("\u0000") !== saved.games.join("\u0000") ||
    (logo?.url ?? "") !== (saved.logoUrl ?? "") ||
    links.length !== saved.links.length ||
    links.some((l, i) => l.kind !== saved.links[i].kind || l.url !== saved.links[i].url);

  const verified = status === "VERIFIED";
  const pending = status === "PENDING";
  const rejected = status === "REJECTED";
  // 인증 완료 · 심사 중 · 재제출 불가면 인증 방법을 고를 수 없게 막습니다
  const verifyLocked = verified || pending || noResubmit;

  function apply(values: OrgFormValues) {
    setName(values.name);
    setLevel(values.level);
    setGames(values.games);
    setLeague(values.league);
    setRegion(values.region);
    setFounded(values.founded);
    setIntro(values.intro);
    setDiscord(values.discord);
    setEmail(values.email);
    setLinks(cloneLinks(values.links));
    setVerify(values.verify);
    setVerifyRef(values.verifyRef);
    setLogo(values.logoUrl ? { url: values.logoUrl } : null);
    setVerifyFile(null);
    setErrors({});
    setSubmitted(false);
  }

  // 에러 문구가 렌더된 뒤 첫 에러로 스크롤합니다
  useEffect(() => {
    if (!scrollToErr) return;
    const el = findErrorAnchor(scrollToErr, "oo");
    setScrollToErr(null);
    if (el) smoothScrollToEl(el, 230);
  }, [scrollToErr, step]);

  const touched = () => setSubmitted(false);

  function validate(target: number): Errors {
    const e: Errors = {};
    if (target === 1) {
      if (!name.trim()) e.name = "구단명을 입력하세요";
      if (games.length === 0) e.game = "종목을 하나 이상 선택하세요";
      if (region === "all") e.region = "활동 지역을 선택하세요";
    }
    if (target === 2 && !managed && !discord.trim() && !email.trim()) {
      e.contact = "디스코드나 이메일 중 하나는 반드시 남겨주세요";
    }
    return e;
  }

  function next() {
    // 수정 화면은 세 블록이 한 화면에 있으므로 단계 진행 없이 전체를 검증합니다
    if (!onePage) {
      const e = validate(step);
      const keys = Object.keys(e);
      if (keys.length > 0) {
        setErrors(e);
        setScrollToErr(keys[0]);
        return;
      }
      if (step < 3) {
        setStep(step + 1);
        setErrors({});
        return;
      }
    }

    // 단계 칩으로 자유롭게 건너뛸 수 있으므로 최종 제출에서 1·2단계를 모두 다시 검사합니다
    for (const target of [1, 2]) {
      const stepErrors = validate(target);
      const stepKeys = Object.keys(stepErrors);
      if (stepKeys.length > 0) {
        setStep(target);
        setErrors(stepErrors);
        setScrollToErr(stepKeys[0]);
        setSubmitted(false);
        return;
      }
    }

    setErrors({});
    void persist();
  }

  const pickLogo = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setFileError("로고는 이미지 파일만 올릴 수 있어요.");
    if (file.size > 5 * 1024 * 1024) return setFileError("로고는 5MB 이하만 올릴 수 있어요.");
    setFileError(null);
    setLogo({ file, url: URL.createObjectURL(file) });
    touched();
  };
  const pickVerify = (file?: File | null) => {
    if (!file) return;
    if (!/^(application\/pdf|image\/(png|jpeg|webp))$/.test(file.type)) return setFileError("인증 자료는 PDF · PNG · JPG · WEBP 만 올릴 수 있어요.");
    if (file.size > 10 * 1024 * 1024) return setFileError("인증 자료는 10MB 이하만 올릴 수 있어요.");
    // PDF 는 브라우저에서 줄일 수 없어서 Vercel 한도(4.5MB) 아래로 (#97)
    if (file.type === "application/pdf" && file.size > 4 * 1024 * 1024) return setFileError("PDF 는 4MB 이하만 올릴 수 있어요. 이미지로 캡처해서 올려도 돼요.");
    setFileError(null);
    setVerifyFile(file);
    touched();
  };

  // 등록 POST /api/orgs (성공하면 세션 role 을 ORG 로) · 수정 PATCH /api/orgs/{id}
  // 로고 · 인증 서류는 uploadFile 로 먼저 올리고 주소를 함께 보냅니다 (인증 서류는 심사용 — 프로필에 공개하지 않음)
  // 로고: 새로 고르면 업로드 주소 · 그대로면 기존 주소 · 지웠으면 "" (서버가 지움) · 원래 없으면 안 보냄
  async function persist() {
    if (busy) return;
    if (managed) {
      setBusy(true);
      setSaveError(null);
      try {
        const token = readSession()?.accessToken ?? null;
        const logoUrl = logo?.file ? await uploadFile(token, logo.file, "ORG_LOGO") : logo ? logo.url : saved.logoUrl ? "" : undefined;
        // 연락처는 서버가 무시해요 (대신 만든 구단은 공개 채널만). 인증 신청 없음
        await saveManagedOrg(token, { ...current, ...gamePayload, discord: "", email: "", links, logoUrl, verify: "LATER" }, isEdit ? orgId : undefined);
        setSaved({ ...current, links: cloneLinks(links), logoUrl: logoUrl || undefined });
        setSubmitted(true);
        window.setTimeout(() => {
          router.push("/admin/managed");
          router.refresh();
        }, 1200);
      } catch (e) {
        setSaveError(e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요");
        setSubmitted(false);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (adminMemberId) {
      if (!reason.trim()) {
        setSaveError("수정 사유를 입력해 주세요 — 처리 기록과 회원 알림에 남아요");
        return;
      }
      setBusy(true);
      setSaveError(null);
      try {
        // 로고: 그대로면 기존 주소 · 지웠으면 "" (관리자는 새로 올리지 않음). 인증 신청은 보내지 않습니다
        const logoUrl = logo ? logo.url : saved.logoUrl ? "" : undefined;
        await saveMemberProfile(readSession()?.accessToken ?? null, adminMemberId, {
          reason: reason.trim(),
          org: { ...current, links, logoUrl, verify: "LATER" },
        });
        setSaved({ ...current, links: cloneLinks(links), logoUrl: logoUrl || undefined });
        setSubmitted(true);
        window.setTimeout(() => router.push("/admin/members"), 1200);
      } catch (e) {
        setSaveError(e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요");
        setSubmitted(false);
      } finally {
        setBusy(false);
      }
      return;
    }
    const withVerify = verify !== "LATER";
    // 서류 없이 인증을 고르면 서버도 400(VERIFY_DOC_REQUIRED) — 업로드 전에 여기서 막습니다
    if (withVerify && !verifyFile) {
      setFileError("인증 자료 파일을 올려 주세요.");
      return;
    }
    setBusy(true);
    setSaveError(null);
    try {
      const session = readSession();
      const token = session?.accessToken ?? null;
      const logoUrl = logo?.file
        ? await uploadFile(token, logo.file, "ORG_LOGO")
        : logo
          ? logo.url
          : saved.logoUrl
            ? ""
            : undefined;
      const verifyFileUrl = withVerify && verifyFile ? await uploadFile(token, verifyFile, "VERIFY_DOC") : undefined;
      await saveOrg(token, { ...current, ...gamePayload, links, logoUrl, verifyFileUrl }, isEdit ? orgId : undefined);
      if (withVerify && !verified) setStatus("PENDING");
      setSentVerify(withVerify);
      if (isEdit) {
        // 인증 신청은 한 번 보냈으니 선택을 "나중에" 로 되돌립니다 — 다시 저장해도 또 신청되지 않게
        const next: OrgFormValues = { ...current, links: cloneLinks(links), verify: "LATER", verifyRef: "", logoUrl: logoUrl || undefined };
        setSaved(next);
        setLogo(next.logoUrl ? { url: next.logoUrl } : null);
        setVerify("LATER");
        setVerifyRef("");
        setVerifyFile(null);
      } else if (session && session.role !== "ORG") saveSession({ ...session, role: "ORG" });
      setSubmitted(true);
      if (!isEdit) {
        router.push("/me/org");
        router.refresh();
      } else {
        // 수정은 "저장됐어요" 를 잠깐 보여 준 뒤 구단 관리로 돌아가요 (#105)
        window.setTimeout(() => {
          router.push("/me/org");
          router.refresh();
        }, 1200);
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "VERIFICATION_PENDING") setStatus("PENDING");
      if (e instanceof ApiError && e.code === "ALREADY_VERIFIED") setStatus("VERIFIED");
      if (e instanceof ApiError && e.code === "RESUBMIT_NOT_ALLOWED") setNoResubmit(true);
      // 막힌 인증 신청은 "나중에" 로 되돌려 두면 나머지 변경은 다시 저장할 수 있습니다
      if (e instanceof ApiError && ["VERIFICATION_PENDING", "ALREADY_VERIFIED", "RESUBMIT_NOT_ALLOWED"].includes(e.code ?? "")) {
        setVerify("LATER");
        setVerifyFile(null);
      }
      setSaveError(e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요");
      setSubmitted(false);
    } finally {
      setBusy(false);
    }
  }

  const initials = (name.trim() || "LF").slice(0, 3).toUpperCase();
  const nameOk = name.trim() !== "";
  const basicsOk = nameOk && games.length > 0 && region !== "all";
  const contactOk = discord.trim() !== "" || email.trim() !== "";

  const checklist = managed
    ? [
        { ok: nameOk, label: "구단명 입력" },
        { ok: basicsOk, label: "주 종목 · 활동 지역 선택" },
        { ok: richLength(intro) >= 30, label: "구단 소개 30자 이상 (선택)" },
        { ok: links.some((l) => l.url.trim()), label: "팀 공개 채널 (X · 디스코드 등)" },
      ]
    : [
        { ok: nameOk, label: "구단명 입력" },
        { ok: basicsOk, label: "주 종목 · 활동 지역 선택" },
        { ok: contactOk, label: "문의 채널 1개 이상" },
        { ok: richLength(intro) >= 30, label: "구단 소개 30자 이상 (선택)" },
        { ok: verified || pending || verify !== "LATER", label: isEdit ? "구단 인증" : "인증 신청 (선택)" },
      ];

  const previewTags = [
    { label: orgTierLabel(league), tone: "fill" as const },
    { label: games.length === 0 ? "종목 미정" : games.join(" · "), tone: "soft" as const },
    { label: region === "all" ? "지역 미정" : orgAreaLabel(region), tone: "plain" as const },
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <div className="grid min-w-0 grid-cols-1 gap-5">
        {!onePage && (
        <div className="flex flex-wrap gap-2 border-b border-hair pb-4 max-sm:grid max-sm:grid-cols-3">
          {STEPS.map((s) => {
            const active = step === s.num;
            const done = s.num < step;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className={`flex items-center gap-2.5 rounded-control border px-3.5 py-2.5 text-left transition-[border-color] max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:px-2.5 duration-200 ease-lfall hover:border-accent-fill ${
                  active ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface"
                }`}
              >
                <span
                  className={`tabular flex h-6 w-6 flex-none items-center justify-center rounded-badge text-[13px] font-bold ${
                    active || done ? "bg-accent-fill text-accent-fill-ink" : "bg-surface-2 text-dim"
                  }`}
                >
                  {done ? "✓" : s.num}
                </span>
                <span>
                  <span className={`block text-[15px] font-semibold ${active ? "text-accent" : "text-ink"}`}>
                    {s.label}
                  </span>
                  <span className="mt-px block text-[13px] text-dim max-sm:hidden">{s.note}</span>
                </span>
              </button>
            );
          })}
        </div>
        )}

        {/* 단계 카드의 등장 애니메이션은 backwards — 끝난 뒤에도 남으면(both) 카드가 따로 쌓여서
            드롭다운이 아래 붙은 저장 띠 밑으로 들어갑니다 */}
        {(onePage || step === 1) && (
          <section
            style={onePage ? undefined : { animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) backwards" }}
            className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark"
          >
            <h2 className="mb-[18px] text-[17px] font-bold tracking-tight text-ink">구단 기본 정보</h2>

            <div className="grid gap-4">
              <div>
                <label htmlFor="oo-name" className="mb-1.5 block text-[15px] font-semibold text-ink">
                  구단명
                </label>
                <input
                  id="oo-name"
                  value={name}
                  maxLength={40}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrors((x) => ({ ...x, name: undefined }));
                    touched();
                  }}
                  placeholder="예: T1 Overwatch"
                  className={`h-11 w-full rounded-control border bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
                    errors.name ? "border-danger" : "border-hair"
                  }`}
                />
                {errors.name && (
                  <div data-err="name" className="mt-1.5 text-[13px] font-medium text-danger">
                    {errors.name}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 text-[15px] font-semibold text-ink">소속 리그</div>
                <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))]">
                  {ORG_TIERS.map((o) => {
                    const on = league === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => {
                          setLeague(o.value);
                          setLevel(o.level);
                          touched();
                        }}
                        className={`rounded-control border p-3.5 text-left transition-[border-color] duration-200 ease-lfall ${
                          on ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg hover:border-accent-fill"
                        }`}
                      >
                        <div className={`text-[15px] font-bold ${on ? "text-accent" : "text-ink"}`}>{o.title}</div>
                        <div className="mt-1 text-[13px] leading-snug text-dim">{o.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div id="oo-game" className="sm:col-span-2">
                  <div className="mb-1.5 flex flex-wrap items-baseline gap-2">
                    <span className="text-[15px] font-semibold text-ink">종목</span>
                    <span className="text-[13px] text-dim">여러 개 고를 수 있어요</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {GAMES.map((g) => {
                      const on = games.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleGame(g)}
                          className={`inline-flex h-10 items-center rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                            on
                              ? "border-accent-fill bg-accent-soft text-accent"
                              : `bg-bg text-ink hover:border-accent-fill ${errors.game ? "border-danger" : "border-hair"}`
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                  {errors.game && (
                    <div data-err="game" className="mt-2 text-[13px] font-medium text-danger">
                      {errors.game}
                    </div>
                  )}
                </div>
                <Select
                  id="oo-region"
                  label="활동 지역"
                  value={region}
                  dirty={region !== "all"}
                  invalid={!!errors.region}
                  onChange={(v) => {
                    setRegion(v);
                    setErrors((x) => ({ ...x, region: undefined }));
                    touched();
                  }}
                  options={[
                    { value: "all", label: "지역 선택" },
                    ...ORG_AREAS.map(([value, label]) => ({ value, label })),
                  ]}
                />
                <div>
                  <label htmlFor="oo-founded" className="mb-1.5 block text-[15px] font-semibold text-ink">
                    창단 연도 <span className="font-medium text-dim">(선택)</span>
                  </label>
                  <input
                    id="oo-founded"
                    inputMode="numeric"
                    value={founded}
                    maxLength={4}
                    onChange={(e) => {
                      setFounded(e.target.value);
                      touched();
                    }}
                    placeholder="예: 2019"
                    className="tabular h-11 w-[160px] rounded-control border border-hair bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline gap-2">
                  <label htmlFor="oo-intro" className="text-[15px] font-semibold text-ink">
                    구단 소개
                  </label>
                  <span className="tabular ml-auto text-[13px] text-dim">{richLength(intro)} / 300</span>
                </div>
                {/* 글 편집기 (#111) — 300자는 보이는 글자 */}
                <RichTextEditor
                  id="oo-intro"
                  value={intro}
                  onChange={(html) => {
                    setIntro(html);
                    touched();
                  }}
                  maxLength={300}
                  showCount={false}
                  placeholder="어떤 팀인지, 어떤 리그에서 활동하는지 적어주세요."
                />
              </div>

              <div>
                <div className="mb-2 text-[15px] font-semibold text-ink">
                  구단 로고 <span className="font-medium text-dim">(선택)</span>
                </div>
                <div className="flex items-center gap-3.5">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo.url} alt="구단 로고" className="h-[72px] w-[72px] flex-none rounded-card border border-hair object-cover" />
                  ) : (
                    <EntityAvatar className="tabular flex h-[72px] w-[72px] flex-none items-center justify-center rounded-card border border-dashed border-hair bg-surface-2 text-[17px] font-bold text-dim" game={game} fallback={initials} />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!admin && (
                      <label className="relative inline-flex h-10 cursor-pointer items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
                        {logo ? "다른 이미지" : "이미지 선택"}
                        <input
                          type="file"
                          accept="image/*"
                          className="absolute inset-0 cursor-pointer opacity-0"
                          onChange={(e) => {
                            pickLogo(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      )}
                      {logo && (
                        <button
                          type="button"
                          onClick={() => {
                            setLogo(null);
                            touched();
                          }}
                          className="text-[13px] font-semibold text-dim hover:text-danger"
                        >
                          지우기
                        </button>
                      )}
                    </div>
                    {fileError && !verifyFile && <p className="mt-1.5 text-[13px] font-semibold text-danger">{fileError}</p>}
                    <p className="mt-2 text-[13px] leading-snug text-dim">
                      정사각형 512px 이상 · PNG 권장. 없으면 구단명 앞 세 글자로 표시됩니다.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {(onePage || step === 2) && (
          <section
            style={onePage ? undefined : { animation: "lf-in-b .3s cubic-bezier(0.4,0,0.2,1) backwards" }}
            className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark"
          >
            <h2 className="mb-1.5 text-[17px] font-bold tracking-tight text-ink">{managed ? "공개 채널" : "연락 채널"}</h2>
            <p className="mb-[18px] text-[13px] leading-relaxed text-dim">
              {managed
                ? "대신 만든 구단은 연락처를 두지 않아요. 팀이 공개한 채널(X · 유튜브 · 웹사이트)만 링크로 남겨요."
                : "선수가 지원할 때 쓰는 채널입니다. 공고마다 따로 지정할 수도 있습니다."}
            </p>

            {!managed && (
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                { id: "oo-discord", label: "디스코드", value: discord, set: setDiscord, ph: "예: t1-ow-scout#4417" },
                { id: "oo-email", label: "이메일", value: email, set: setEmail, ph: "예: scout.ow@t1.gg" },
              ] as const).map((fld) => (
                <div key={fld.id}>
                  <label htmlFor={fld.id} className="mb-1.5 block text-[15px] font-semibold text-ink">
                    {fld.label}
                  </label>
                  <input
                    id={fld.id}
                    value={fld.value}
                    onChange={(e) => {
                      fld.set(e.target.value);
                      setErrors((x) => ({ ...x, contact: undefined }));
                      touched();
                    }}
                    placeholder={fld.ph}
                    className={`h-11 w-full rounded-control border bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
                      errors.contact ? "border-danger" : "border-hair"
                    }`}
                  />
                </div>
              ))}
            </div>
            )}
            {errors.contact && (
              <div data-err="contact" className="mt-2 text-[13px] font-medium text-danger">
                {errors.contact}
              </div>
            )}

            <div className={managed ? "" : "mt-5 border-t border-hair pt-5"}>
              <div className="mb-2.5 flex items-baseline gap-2">
                <span className="text-[15px] font-bold text-ink">공식 채널</span>
                <span className="text-[13px] text-dim">선택 · 구단 프로필에 링크로 노출됩니다</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {links.map((l) => (
                  <div key={l.id} className="flex items-center gap-2">
                    <Select
                      id={`oo-link-${l.id}`}
                      value={l.kind}
                      dirty
                      className="w-[120px] flex-none"
                      onChange={(v) => setLinks((prev) => prev.map((x) => (x.id === l.id ? { ...x, kind: v } : x)))}
                      options={ORG_LINK_KINDS.map((k) => ({ value: k, label: k }))}
                    />
                    <input
                      type="url"
                      value={l.url}
                      onChange={(e) => {
                        setLinks((prev) => prev.map((x) => (x.id === l.id ? { ...x, url: e.target.value } : x)));
                        touched();
                      }}
                      placeholder="https://"
                      className="h-11 min-w-0 flex-1 rounded-control border border-hair bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                    />
                    <button
                      type="button"
                      onClick={() => setLinks((prev) => prev.filter((x) => x.id !== l.id))}
                      className="h-11 w-11 flex-none rounded-control border border-hair text-base text-dim transition-colors hover:border-danger hover:text-danger"
                      aria-label="채널 삭제"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setLinks((prev) => [...prev, { id: ++uid, kind: "X", url: "" }])}
                  className="h-9 justify-self-start rounded-control border border-dashed border-hair px-3 text-[13px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
                >
                  + 채널 추가
                </button>
              </div>
            </div>
          </section>
        )}

        {!admin && !managed && (onePage || step === 3) && (
          <section
            style={onePage ? undefined : { animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) backwards" }}
            className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark"
          >
            <h2 className="mb-1.5 text-[17px] font-bold tracking-tight text-ink">구단 인증</h2>
            <p className="mb-[18px] text-[13px] leading-relaxed text-dim">
              {verified
                ? "이미 인증된 구단입니다. 사업자 정보나 리그 소속이 바뀌면 운영팀에 문의해 주세요."
                : pending
                  ? "인증 심사 중입니다. 결과가 나오면 알림으로 알려드려요. 심사 중에는 자료를 다시 낼 수 없어요."
                  : noResubmit
                    ? "지난 신청은 다시 제출할 수 없어요. 운영팀에 문의해 주세요."
                    : rejected
                      ? "지난 인증 신청이 반려됐어요. 반려 사유는 알림에서 확인하고, 자료를 고쳐 다시 제출할 수 있어요."
                      : "인증 없이도 공고는 올릴 수 있습니다. 자료를 제출하면 영업일 기준 2~3일 안에 심사됩니다."}
            </p>

            {(verified || pending || rejected) && (
              <div
                className={`mb-[18px] inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                  rejected ? "border border-danger bg-danger-soft text-danger" : "bg-accent-soft text-accent"
                }`}
              >
                {verified ? "인증 완료" : pending ? "심사 중" : "반려됨"}
              </div>
            )}

            <div className={`mb-5 grid gap-2.5 ${verifyLocked ? "opacity-50" : ""}`} aria-disabled={verifyLocked}>
              {VERIFY_OPTIONS.map((o) => {
                const on = verify === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    disabled={verifyLocked}
                    onClick={() => {
                      setVerify(o.value);
                      touched();
                    }}
                    className={`flex items-start gap-3 rounded-control border p-4 text-left transition-[border-color] duration-200 ease-lfall disabled:cursor-not-allowed ${verifyLocked ? "" : "hover:border-accent-fill"} ${
                      on ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 flex-none rounded-full border-2 ${
                        on ? "border-accent-fill bg-accent-fill" : "border-hair"
                      }`}
                    />
                    <span className="min-w-0">
                      <span className={`block text-[15px] font-bold ${on ? "text-accent" : "text-ink"}`}>
                        {o.title}
                      </span>
                      <span className="mt-1 block text-[13px] leading-snug text-dim">{o.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {verify !== "LATER" && !verifyLocked && (
              <div className="grid gap-3 border-t border-hair pt-5">
                <div>
                  <div className="mb-2 text-[15px] font-semibold text-ink">
                    {verify === "BUSINESS" ? "사업자등록증" : "리그 참가 확인 자료"}
                  </div>
                  {/* 심사용 첨부 — 관리자만 보고 프로필에는 공개하지 않습니다 */}
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      pickVerify(e.dataTransfer.files?.[0]);
                    }}
                    className={`relative flex h-[140px] cursor-pointer items-center justify-center rounded-control border border-dashed transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
                      verifyFile ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg"
                    }`}
                  >
                    {verifyFile ? (
                      <span className="grid justify-items-center gap-1 px-6 text-center">
                        <span className="text-[15px] font-bold text-accent [overflow-wrap:anywhere]">{verifyFile.name}</span>
                        <span className="tabular text-[13px] text-accent">
                          {verifyFile.size >= 1024 * 1024 ? (verifyFile.size / 1024 / 1024).toFixed(1) + "MB" : Math.round(verifyFile.size / 1024) + "KB"} · 눌러서 바꾸기
                        </span>
                      </span>
                    ) : (
                      <span className="px-6 text-center text-[13px] leading-snug text-dim">
                        {verify === "BUSINESS"
                          ? "PDF 또는 이미지를 끌어다 놓거나 클릭해서 선택 · 이미지 10MB · PDF 4MB까지"
                          : "리그 공식 팀 명단 캡처 · 운영사 확인 메일을 올려주세요 · 이미지 10MB · PDF 4MB까지"}
                      </span>
                    )}
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      className="absolute inset-0 cursor-pointer opacity-0"
                      onChange={(e) => {
                        pickVerify(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {fileError && <p className="mt-1.5 text-[13px] font-semibold text-danger">{fileError}</p>}
                </div>
                <input
                  value={verifyRef}
                  maxLength={60}
                  onChange={(e) => {
                    setVerifyRef(e.target.value);
                    touched();
                  }}
                  placeholder={
                    verify === "BUSINESS" ? "사업자등록번호 (선택)" : "리그 · 시즌 (예: OWCS Korea 2026 시즌)"
                  }
                  className="h-11 w-full rounded-control border border-hair bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                />
                <p className="m-0 text-[13px] leading-snug text-dim">
                  제출한 서류는 인증 심사에만 쓰고 프로필에 공개되지 않습니다. 심사는 영업일 기준 2~3일 걸립니다.
                </p>
              </div>
            )}
          </section>
        )}

        {saveError && (
          <section role="alert" className="rounded-card border border-danger bg-danger-soft px-5 py-4 text-[15px] font-semibold text-danger">
            {saveError}
          </section>
        )}
        {submitted && !saveError && (
          <section role="status" className="rounded-card border border-accent-fill bg-accent-soft px-5 py-4">
            <div className="text-[15px] font-bold text-accent">
              {managed
                ? "저장했어요 · 대신 올리기로 돌아가는 중…"
                : admin
                ? "저장했어요 · 회원 관리로 돌아가는 중…"
                : isEdit
                ? sentVerify ? "저장하고 인증 자료를 제출했어요" : "변경사항을 저장했어요"
                : sentVerify ? "구단을 등록하고 인증을 신청했어요" : "구단을 등록했어요"}
            </div>
            <p className="mt-1 text-[13px] text-accent">
              {managed ? "구단 페이지에 바로 반영돼요." : isEdit ? "구단 관리로 돌아가요." : !sentVerify ? "구단 관리로 이동해요." : "심사 결과는 등록한 이메일로 알려드려요. 구단 관리로 이동해요."}
            </p>
          </section>
        )}

        {admin && (
          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <label htmlFor="org-reason" className="mb-1.5 block text-[15px] font-semibold text-ink">
              수정 사유 <span className="text-danger">*</span>
            </label>
            <input
              id="org-reason"
              value={reason}
              maxLength={200}
              onChange={(e) => {
                setReason(e.target.value);
                setSaveError(null);
              }}
              placeholder="예: 다른 구단 사칭 이름 정리"
              className="h-11 w-full rounded-control border border-hair bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            />
            <span className="mt-1.5 block text-[13px] text-dim">처리 기록과 회원 알림에 그대로 남아요.</span>
          </section>
        )}

        {/* 1024 미만: 저장 · 다음 버튼을 화면 아래에 붙여 둡니다 (폼 끝에 오면 제자리) */}
        <div className="flex flex-wrap items-center gap-2.5 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-hair max-lg:bg-bg max-lg:py-3 max-sm:-mx-4 max-sm:px-4 sm:max-lg:-mx-6 sm:max-lg:px-6">
          {!onePage && step > 1 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair bg-bg px-5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            >
              이전
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            aria-busy={busy}
            onClick={next}
            className={`inline-flex h-[46px] items-center rounded-control px-5 text-[15px] font-bold transition-[filter,background-color,border-color] duration-200 ease-lfall ${
              isEdit && !dirty
                ? "cursor-default border border-hair text-ink hover:border-accent-fill hover:bg-surface-2"
                : "border border-transparent bg-accent-fill text-accent-fill-ink hover:brightness-95"
            }`}
          >
            {isEdit ? "변경사항 저장" : managed ? "구단 만들기" : step < 3 ? "다음" : verify === "LATER" ? "구단 만들기" : "구단 만들고 인증 신청"}
          </button>
          {isEdit && (
            <button
              type="button"
              onClick={() => apply(saved)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              변경 취소
            </button>
          )}
          <Link href={managed ? "/admin/managed" : admin ? "/admin/members" : "/me/org"} className="ml-auto text-[13px] font-semibold text-dim">
            {managed ? "대신 올리기로" : admin ? "회원 관리로" : isEdit ? "구단 관리로" : "나중에 하기"}
          </Link>
        </div>
      </div>

      <aside className="grid min-w-0 gap-3 lg:sticky lg:top-[88px]">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[17px] font-bold text-ink">미리보기</h2>
          <span className="text-[13px] text-dim">{isEdit ? "공개 프로필 기준" : "구단 프로필 기준"}</span>
        </div>

        <div className="rounded-card border border-hair bg-surface p-[18px] shadow-card dark:shadow-card-dark">
          <div className="flex items-start gap-3.5">
            <EntityAvatar className="tabular flex h-14 w-14 flex-none items-center justify-center rounded-card border border-hair bg-surface-2 text-[15px] font-bold text-dim" src={logo?.url} game={game} fallback={initials} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <strong
                  className={`text-[17px] font-extrabold tracking-tight ${name.trim() ? "text-ink" : "text-dim"}`}
                >
                  {name.trim() || "구단명이 여기에 표시됩니다"}
                </strong>
                {(verified || pending || verify !== "LATER") && (
                  <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                    {verified ? "인증 구단" : pending ? "심사 중" : "인증 신청"}
                  </span>
                )}
              </div>
              {/* 공개 프로필과 같이 서식 · 줄바꿈 그대로 (#111) */}
              {isRichEmpty(intro) ? (
                <div className="mt-1.5 text-[13px] leading-relaxed text-dim">구단 소개가 여기에 표시됩니다.</div>
              ) : (
                <RichText text={intro} className="mt-1.5 text-[13px] leading-relaxed text-dim" />
              )}
            </div>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {previewTags.map((t) => (
              <span
                key={t.label}
                className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                  t.tone === "fill"
                    ? "bg-accent-fill text-accent-fill-ink"
                    : t.tone === "soft"
                      ? "bg-accent-soft text-accent"
                      : "border border-hair bg-surface-2 text-dim"
                }`}
              >
                {t.label}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
          <div className="mb-2.5 text-[15px] font-bold text-ink">{isEdit ? "프로필 완성도" : "등록 체크리스트"}</div>
          <div className="grid gap-2">
            {checklist.map((c) => (
              <div key={c.label} className="flex items-center gap-2">
                <span
                  className={`flex h-[18px] w-[18px] flex-none items-center justify-center rounded-badge text-[13px] font-bold ${
                    c.ok ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                  }`}
                >
                  {c.ok ? "✓" : "·"}
                </span>
                <span className={`text-[13px] ${c.ok ? "text-ink" : "text-dim"}`}>{c.label}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="m-0 text-[13px] leading-relaxed text-dim">
          {managed
            ? "운영자가 팀의 허락을 받아 대신 만든 구단이에요. 팀이 가입하면 대신 올리기에서 넘겨줘요."
            : isEdit
            ? "구단명과 연락 채널은 진행 중인 공고에도 함께 반영됩니다."
            : "구단 계정 하나에 구단 하나를 운영합니다. 등록한 뒤에도 구단 관리에서 언제든 고칠 수 있어요."}
        </p>
      </aside>
    </div>
  );
}
