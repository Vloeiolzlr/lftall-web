"use client";

import { richLength } from "@/lib/rich-text";
import { RichTextEditor } from "@/components/RichTextEditor";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GameTitle, PlayerProfile, PostingKind, PostingLevel } from "@/lib/types";
import { readSession, saveSession } from "@/lib/session";
import { ApiError, USE_MOCK, saveManagedPlayer, saveMemberProfile, saveMyProfile, uploadFile } from "@/lib/api";
import { MANAGED_PLAYER_ERRORS } from "@/lib/admin-managed";
import { CAREERS, GAMES, POSITIONS, REGIONS, STAFF_POSITIONS, TIERS, TIER_DIVS, hasTierDiv, tierText, ROLE_RANKED } from "@/lib/postings";
import { findErrorAnchor, smoothScrollToEl } from "@/lib/scroll";
import { firstYoutubeThumb, splitSubPositions } from "@/lib/players";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { ProfilePreviewModal } from "./ProfilePreviewModal";
import { EntityAvatar } from "@/components/EntityAvatar";

const LINK_KINDS = ["YouTube", "Twitch", "X", "기타"];

export interface HistoryRow {
  id: number;
  teamName: string;
  period: string;
  /** 그 팀에서의 역할 — 선수로 뛰다 코치가 되는 커리어를 담기 위한 필드 */
  role: string;
  note: string;
  current: boolean;
}

export const HISTORY_ROLES = ["선수", "감독", "코치", "분석가", "매니저"];
export interface AwardRow {
  id: number;
  year: string;
  event: string;
  team: string;
  result: string;
  highlight: boolean;
}
export interface LinkRow {
  id: number;
  kind: string;
  label: string;
  url: string;
}

type Errors = Partial<
  Record<"nickname" | "roles" | "game" | "position" | "tier" | "tierDiv" | `sub-${string}` | "staffPosition" | "region" | "contact" | "link", string>
>;

let uid = 1000;

export function ProfileEditor({
  player,
  returnTo,
  adminMemberId,
  managed,
}: {
  player: PlayerProfile;
  /** 공고에서 "프로필 완성하기"로 들어왔을 때 돌아갈 경로 (page.tsx 에서 검증해 넘깁니다) */
  returnTo?: string;
  /** 관리자 모드 (lftall-api #100) — 회원 관리에서 이 회원의 프로필을 고칩니다.
   *  저장 전에 사유를 받고, 사진은 지우기만 (새로 올리기 없음), 저장하면 회원 관리로 돌아갑니다 */
  adminMemberId?: string;
  /** 대신 등록 (lftall-api #126) — 계정 없는 선수 프로필을 관리자가 만들고 고칩니다 (id 가 없으면 새로 만들기).
   *  디스코드 대신 연락처 칸, 허락 메모 필수, 만들 때 만 14세 이상 확인, 사진은 관리자가 올림, 저장하면 대신 올리기 선수 탭으로 */
  managed?: { id?: string; contact: string; permissionNote: string };
}) {
  const admin = !!adminMemberId;
  const proxy = !!managed;
  const router = useRouter();
  const returnsToPosting = !!returnTo && returnTo.startsWith("/postings/");
  const [nickname, setNickname] = useState(player.nickname);
  const [birthYear, setBirthYear] = useState(player.birthYear ? String(player.birthYear) : "");
  const [level, setLevel] = useState<PostingLevel>(player.level);
  const [game, setGame] = useState<"all" | GameTitle>(player.gameTitle);
  const [position, setPosition] = useState(player.position);
  // 가능 포지션 — 발로란트 · 롤만 (오버워치는 아래 "다른 포지션 티어"). 서버에는 " · " 로 이어서 보냅니다 (#103)
  const [subPositions, setSubPositions] = useState<string[]>(() =>
    splitSubPositions(player.subPositions).filter((p) => p !== player.position)
  );
  const [tier, setTier] = useState(player.currentTier);
  const [tierDiv, setTierDiv] = useState(player.tierDivision ?? "all");
  // 다른 포지션 티어 { 포지션: { tier, div } } — "all" 은 안 함
  const [subTiers, setSubTiers] = useState<Record<string, { tier: string; div: string }>>(() =>
    Object.fromEntries((player.subTiers ?? []).map((x) => [x.position, { tier: x.tier, div: x.division ?? "all" }]))
  );
  const [roles, setRoles] = useState<PostingKind[]>(player.roles ?? ["PLAYER"]);
  const [staffPosition, setStaffPosition] = useState(player.staffPosition ?? "all");
  const [staffCareer, setStaffCareer] = useState(player.staffCareer ?? CAREERS[0]);
  const [staffNote, setStaffNote] = useState(player.staffNote ?? "");
  const [picks, setPicks] = useState(player.picks ?? "");
  const [region, setRegion] = useState(player.region);
  const [bio, setBio] = useState(player.bio ?? "");
  // 관리자 모드는 회원 값을 그대로 보여 줍니다 (새 프로필 기본값 · 가입 계정 채우기 안 함)
  const isNewProfile = !!player.isNew && !admin && !proxy;
  // 새 프로필은 영입 제안 받기 켜짐으로 시작합니다 — 가입 목적이 제안을 받는 것이라서
  const [openToOffers, setOpenToOffers] = useState(isNewProfile ? true : player.openToOffers);
  const [discord, setDiscord] = useState(player.discord ?? "");
  const [email, setEmail] = useState("");
  /** 가입 계정에서 가져와 미리 채운 칸 — 사용자가 고치면 표시를 지웁니다 */
  const [prefilled, setPrefilled] = useState<{ discord?: boolean; email?: boolean }>({});

  // 새 프로필: 켜짐 상태는 연락 채널이 하나 필요하므로 가입 계정 정보로 미리 채웁니다.
  // 디스코드로 가입·연결했으면 디스코드 아이디, 아니면 가입 이메일.
  // 서버 모드는 디스코드를 서버가 (연결된 계정으로) 내려주고, 이메일 칸은 없어서 건너뜁니다.
  useEffect(() => {
    if (!isNewProfile || !USE_MOCK) return;
    const u = readSession()?.user;
    if (!u) return;
    if (u.discord && !player.discord) {
      setDiscord(u.discord);
      setPrefilled((p) => ({ ...p, discord: true }));
    } else if (u.email) {
      setEmail(u.email);
      setPrefilled((p) => ({ ...p, email: true }));
    }
  }, [isNewProfile, player.discord]);
  const [warnGame, setWarnGame] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  // 이미지 — 고르면 미리보기, 저장할 때 업로드
  const [avatar, setAvatar] = useState<{ file?: File; url: string } | null>(player.avatarUrl ? { url: player.avatarUrl } : null);
  const [thumb, setThumb] = useState<{ file?: File; url: string } | null>(player.highlightThumbUrl ? { url: player.highlightThumbUrl } : null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const pickImage = (set: typeof setAvatar, file?: File | null, maxMb = 5) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setImgError("이미지 파일만 올릴 수 있어요.");
    if (file.size > maxMb * 1024 * 1024) return setImgError(`${maxMb}MB 이하 이미지만 올릴 수 있어요.`);
    setImgError(null);
    set({ file, url: URL.createObjectURL(file) });
    touched();
  };
  const [saved, setSaved] = useState(false);
  /** 관리자 모드 — 수정 사유 (처리 기록 · 회원 알림에 남음) */
  const [reason, setReason] = useState("");
  /** 대신 등록 — 연락처 · 허락 메모 · 만 14세 이상 확인 (만들 때만), 저장 뒤 공개 프로필 주소 */
  const [contact, setContact] = useState(managed?.contact ?? "");
  const [permissionNote, setPermissionNote] = useState(managed?.permissionNote ?? "");
  const [ageConfirmed, setAgeConfirmed] = useState(!!managed?.id);
  const [savedId, setSavedId] = useState(player.playerId);
  const [preview, setPreview] = useState(false);

  const [history, setHistory] = useState<HistoryRow[]>(
    player.teamHistory.map((h, i) => ({
      id: i + 1,
      teamName: h.teamName,
      period: h.period,
      role: h.role ?? "선수",
      note: h.note ?? "",
      current: !!h.current,
    }))
  );
  const [awards, setAwards] = useState<AwardRow[]>(
    player.awards.map((a, i) => ({
      id: 100 + i,
      year: a.year,
      event: a.event,
      team: a.team,
      result: a.result,
      highlight: !!a.highlight,
    }))
  );
  const [links, setLinks] = useState<LinkRow[]>(
    player.links.map((l, i) => ({ id: 200 + i, kind: l.kind, label: l.label, url: l.url ?? "" }))
  );

  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPreview(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [preview]);

  const touched = () => {
    setSaved(false);
    setWarnGame(false);
  };

  const [scrollToErr, setScrollToErr] = useState<string | null>(null);

  // 에러 문구가 렌더된 뒤에 스크롤합니다
  useEffect(() => {
    if (!scrollToErr) return;
    const el = findErrorAnchor(scrollToErr, "pe");
    setScrollToErr(null);
    if (el) smoothScrollToEl(el);
  }, [scrollToErr]);

  const isPlayerRole = roles.includes("PLAYER");
  const isStaffRole = roles.includes("STAFF");
  const positions = game === "all" ? [] : POSITIONS[game];
  const tiers = game === "all" ? [] : TIERS[game];
  const roleRanked = game !== "all" && ROLE_RANKED.includes(game);

  function toggleSubPosition(p: string) {
    setSubPositions((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
    touched();
  }

  // 자유롭게 해제 가능 — 하나도 없으면 저장 단계에서 막습니다.
  function toggleRole(r: PostingKind) {
    setRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
    setErrors((x) => ({ ...x, roles: undefined }));
    touched();
  }

  const filledHistory = history.filter((h) => h.teamName.trim() && h.period.trim());
  const filledAwards = awards.filter((a) => a.event.trim() && a.result.trim());
  const filledLinks = links.filter((l) => l.url.trim());
  // 미리보기 소속 — 현 소속으로 표시한 팀만 (없으면 무소속)
  const currentTeam = filledHistory.find((h) => h.current)?.teamName;
  // 썸네일을 안 고르면 공개 프로필에서 첫 유튜브 영상 썸네일을 씁니다 — 여기서도 똑같이 보여 줌
  const autoThumb = thumb ? undefined : firstYoutubeThumb(filledLinks);

  const checks = [
    { ok: !!nickname.trim(), label: "닉네임" },
    { ok: roles.length > 0, label: "역할 선택 (선수 · 스태프)" },
    {
      ok:
        game !== "all" &&
        (!isPlayerRole || (position !== "all" && tier !== "all")) &&
        (!isStaffRole || staffPosition !== "all"),
      label: isStaffRole && !isPlayerRole ? "게임 · 스태프 직무" : "게임 · 포지션 · 티어",
    },
    { ok: richLength(bio) >= 30, label: "자기소개 30자 이상" },
    { ok: filledHistory.length > 0, label: `소속 이력 (${filledHistory.length}팀)` },
    { ok: filledAwards.length > 0, label: `주요 성적 (${filledAwards.length}건)` },
    { ok: filledLinks.length > 0, label: "하이라이트 링크" },
    { ok: proxy ? !!contact.trim() : !!(discord.trim() || email.trim()), label: "연락 채널" },
  ];
  const done = checks.filter((c) => c.ok).length;
  const percent = Math.round((done / checks.length) * 100);

  async function save() {
    if (busy) return;
    const e: Errors = {};
    if (!nickname.trim()) e.nickname = "닉네임을 입력하세요";
    if (roles.length === 0) e.roles = "선수 또는 스태프 중 하나 이상 선택하세요";
    if (game === "all") e.game = "게임을 선택하세요";
    if (isPlayerRole) {
      if (position === "all") e.position = "포지션을 선택하세요";
      if (tier === "all") e.tier = "티어를 선택하세요";
      else if (hasTierDiv(game, tier) && tierDiv === "all") e.tierDiv = "단계를 선택하세요";
      if (game !== "all" && ROLE_RANKED.includes(game))
        positions.filter((p) => p !== position).forEach((p) => {
          const st = subTiers[p];
          if (st && st.tier !== "all" && hasTierDiv(game, st.tier) && st.div === "all") e[`sub-${p}` as keyof Errors] = "단계를 선택하세요";
        });
    }
    if (isStaffRole && staffPosition === "all") e.staffPosition = "스태프 직무를 선택하세요";
    if (region === "all") e.region = "지역을 선택하세요";
    // 서버 모드는 연락 채널이 연결된 디스코드뿐이라 막지 않고 안내만 합니다 (이메일 가입자도 저장할 수 있게)
    if (USE_MOCK && !proxy && openToOffers && !discord.trim() && !email.trim()) {
      e.contact = "제안을 받으려면 디스코드나 이메일 중 하나는 남겨주세요";
    }
    if (links.some((l) => l.url.trim() && !/^https?:\/\//i.test(l.url.trim()))) {
      e.link = "링크는 https:// 로 시작해야 합니다";
    }
    // 서버는 성적 한 줄에 연도 · 대회 · 팀 · 결과를 모두 받아야 저장합니다
    if (filledAwards.some((a) => !a.year.trim() || !a.team.trim())) {
      setSaveError("주요 성적은 연도 · 대회 · 팀 · 결과를 모두 채워 주세요");
      return;
    }
    if (admin && !reason.trim()) {
      setSaveError("수정 사유를 입력해 주세요 — 처리 기록과 회원 알림에 남아요");
      return;
    }
    if (proxy && !permissionNote.trim()) {
      setSaveError("허락 메모를 입력해 주세요 — 누가 · 언제 · 어디서 허락했는지");
      return;
    }
    if (proxy && !ageConfirmed) {
      setSaveError("만 14세 이상인지 확인하고 체크해 주세요 — 14세 미만은 대신 등록할 수 없어요");
      return;
    }
    setErrors(e);
    const keys = Object.keys(e);
    if (keys.length > 0) {
      setScrollToErr(keys[0]);
      return;
    }

    setBusy(true);
    setSaveError(null);
    try {
      const token = readSession()?.accessToken ?? null;
      const avatarUrl = avatar?.file ? await uploadFile(token, avatar.file, "AVATAR") : (avatar?.url ?? "");
      const highlightThumbUrl = thumb?.file ? await uploadFile(token, thumb.file, "HIGHLIGHT") : (thumb?.url ?? "");
      // 서버 PATCH 는 보낸 키만 바꿉니다. 디스코드는 연결된 계정 값이라 서버가 무시하고, 이메일 칸은 목업에만 있어요.
      // 영입 제안 받기도 이 PATCH 의 openToOffers 로 함께 저장됩니다 (따로 /offers 를 부르지 않음)
      const patch = {
        nickname: nickname.trim(),
        birthYear: birthYear ? Number(birthYear) : undefined,
        level,
        roles,
        gameTitle: game,
        position: isPlayerRole ? position : undefined,
        currentTier: isPlayerRole ? tier : undefined,
        tierDivision: isPlayerRole && tierDiv !== "all" ? tierDiv : undefined,
        // 가능 포지션: 화면 순서대로 " · " 로 이어서, 다 끄면 null (오버워치는 안 씀 → null)
        subPositions: isPlayerRole
          ? !roleRanked && subPositions.length
            ? positions.filter((p) => p !== position && subPositions.includes(p)).join(" · ")
            : null
          : undefined,
        subTiers: Object.entries(subTiers)
          .filter(([, v]) => v.tier !== "all")
          .map(([p, v]) => ({ position: p, tier: v.tier, division: v.div !== "all" ? v.div : undefined })),
        staffPosition: isStaffRole ? staffPosition : undefined,
        staffCareer: isStaffRole ? staffCareer : undefined,
        staffNote: isStaffRole ? staffNote.trim() : undefined,
        picks: picks.trim(),
        region,
        bio: bio.trim(),
        openToOffers,
        ...(USE_MOCK && !proxy ? { discord: discord.trim(), email: email.trim() } : {}),
        // 화면용 id 는 빼고 서버 필드 이름(teamHistory)으로 보냅니다
        teamHistory: filledHistory.map(({ id: _id, ...h }) => h),
        awards: filledAwards.map(({ id: _id, ...a }) => a),
        // 서버는 링크 이름(label)이 꼭 있어야 해서, 비우면 종류(YouTube 등)로 채웁니다
        links: filledLinks.map(({ id: _id, ...l }) => ({ ...l, label: l.label.trim() || l.kind })),
        avatarUrl,
        highlightThumbUrl,
      };
      if (managed) {
        // 대신 등록: 같은 칸 + 연락처 · 허락 메모 (사진은 이 관리자가 방금 올린 파일)
        const res = await saveManagedPlayer(token, patch, { contact, permissionNote, ageConfirmed }, managed.id);
        setSavedId(res.player.playerId);
      } else if (adminMemberId) {
        // 관리자 모드: 같은 칸을 관리자 주소로 (헤더 사진은 관리자 것이라 그대로)
        await saveMemberProfile(token, adminMemberId, { reason: reason.trim(), player: patch });
      } else {
        await saveMyProfile(token, player.playerId, patch);
        // 헤더의 프로필 사진도 바로 바꿈 (새로고침 전까지 로그인 때 받은 사진이 남지 않게)
        const s = readSession();
        if (s?.user) saveSession({ ...s, user: { ...s.user, avatarUrl: avatarUrl || undefined } });
      }
    } catch (err) {
      const code = proxy && err instanceof ApiError ? err.code ?? "" : "";
      setSaveError(MANAGED_PLAYER_ERRORS[code] ?? (err instanceof ApiError ? err.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요"));
      return;
    } finally {
      setBusy(false);
    }
    setSaved(true);
    // 공고에서 왔으면 저장 직후 그 공고로 돌려보냅니다 — 안내를 잠깐 보여준 뒤 이동
    if (returnTo) window.setTimeout(() => router.push(returnTo), 1200);
    // 내 프로필 수정은 저장 뒤 내 공개 프로필로 (#105)
    else if (!admin && !proxy) window.setTimeout(() => router.push("/players/me"), 1200);
    if (admin) window.setTimeout(() => router.push("/admin/members"), 1200);
    if (proxy) window.setTimeout(() => router.push("/admin/managed?tab=players"), 1200);
  }

  const previewTags = [
    { label: level === "PRO" ? "프로" : "아마추어", tone: "fill" as const },
    { label: game === "all" ? "게임 미정" : game, tone: "soft" as const },
    ...(isPlayerRole
      ? [
          { label: position === "all" ? "포지션 미정" : position, tone: "plain" as const },
          { label: tier === "all" ? "티어 미정" : tierText(game, tier, tierDiv), tone: "plain" as const },
        ]
      : []),
    ...(isStaffRole
      ? [{ label: staffPosition === "all" ? "직무 미정" : staffPosition, tone: "soft" as const }]
      : []),
    {
      label: openToOffers ? "제안 받는 중" : "제안 받지 않음",
      tone: openToOffers ? ("soft" as const) : ("plain" as const),
    },
  ];

  const tagClass = {
    fill: "bg-accent-fill text-accent-fill-ink",
    soft: "bg-accent-soft text-accent",
    plain: "border border-hair bg-surface-2 text-dim",
  } as const;

  // 게임마다 부르는 이름이 다릅니다
  const picksLabel =
    game === "발로란트" ? "주요 요원" : game === "리그 오브 레전드" ? "주요 챔피언" : "주요 영웅";
  const picksPlaceholder =
    game === "발로란트"
      ? "예: 제트 · 레이나 · 요루"
      : game === "리그 오브 레전드"
        ? "예: 비에고 · 자르반 4세 · 세주아니"
        : "예: 라인하르트 · 시그마 · 자리야";

  const inputBase =
    "h-11 w-full rounded-control border bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill";
  const rowInput =
    "h-10 w-full min-w-0 rounded-control border border-hair bg-surface px-2.5 text-[15px] text-ink";

  return (
    <>
      {/* 제목 띠 — 입력 화면이라 다른 페이지보다 옅은 글로우 · 낮은 높이 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(40% 120% at 8% 0%, color-mix(in srgb, var(--accent-fill) 18%, transparent), transparent 70%), radial-gradient(35% 100% at 92% 100%, color-mix(in srgb, var(--accent-fill) 10%, transparent), transparent 70%)",
          }}
        />
      <div className="relative mx-auto flex w-full max-w-[1280px] flex-wrap items-end gap-4 px-4 pb-7 pt-8 sm:px-6">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{admin ? "회원 프로필 수정" : proxy ? (managed?.id ? "대신 등록한 선수 수정" : "선수 대신 등록") : "내 프로필"}</h1>
          <p className="mt-1.5 text-[15px] text-dim">
            {admin
              ? "관리자 모드 · 저장하면 처리 기록에 남고 회원에게 알림이 가요. 사진은 지우기만 할 수 있어요."
              : proxy
              ? "선수 본인에게 허락받은 경우만 · 만 14세 이상만. 저장하면 선수 찾기 · 검색에 일반 프로필처럼 보여요."
              : isNewProfile
              ? "게임·포지션·티어·지역을 채워 저장하면 선수 찾기에 노출되고 구단 제안을 받을 수 있어요."
              : "프로필이 곧 이력서입니다. 채운 항목이 많을수록 스카우트에게 더 자주 노출됩니다."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreview(true)}
          className="ml-auto inline-flex h-10 items-center gap-2 rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
        >
          <EyeIcon />
          미리보기
        </button>
      </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
      {returnTo && !saved && (
        <div
          className="mb-5 flex flex-wrap items-center gap-3 rounded-control border border-accent-fill bg-accent-soft px-4 py-3"
          style={{ animation: "lf-fade-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
        >
          <span className="block h-2 w-2 flex-none rounded-full bg-accent-fill" />
          <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink">
            {returnsToPosting
              ? "프로필을 저장하면 보던 공고로 돌아가 바로 지원할 수 있어요."
              : "프로필을 저장하면 보던 화면으로 돌아갑니다."}
          </span>
          <Link href={returnTo} className="flex-none text-[13px] font-bold text-accent">
            {returnsToPosting ? "저장 없이 공고로" : "저장 없이 돌아가기"}
          </Link>
        </div>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,336px)]">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <h2 className="mb-[18px] text-[17px] font-bold tracking-tight text-ink">기본 정보</h2>

            <div className="mb-5 flex flex-wrap gap-5">
              <div className="flex-none">
                <div className="mb-1.5 text-[15px] font-semibold text-ink">프로필 사진</div>
                <label className="relative flex h-24 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-card border border-dashed border-hair bg-bg text-center text-[13px] text-dim transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
                  {avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatar.url} alt="프로필 사진" className="h-full w-full object-cover" />
                  ) : admin ? (
                    "사진 없음"
                  ) : (
                    "사진 선택"
                  )}
                  {!admin && (
                  <input
                    type="file"
                    accept="image/*"
                    className="absolute inset-0 cursor-pointer opacity-0"
                    onChange={(e) => {
                      pickImage(setAvatar, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  )}
                </label>
                {avatar && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatar(null);
                      touched();
                    }}
                    className="mt-1.5 text-[13px] font-semibold text-dim hover:text-danger"
                  >
                    사진 지우기
                  </button>
                )}
                {imgError && <p className="mt-1.5 max-w-[160px] text-[13px] font-semibold text-danger">{imgError}</p>}
              </div>

              <div className="grid min-w-0 flex-1 content-start gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pe-nick" className="mb-1.5 block text-[15px] font-semibold text-ink">
                      활동 닉네임
                    </label>
                    <input
                      id="pe-nick"
                      value={nickname}
                      maxLength={20}
                      onChange={(e) => {
                        setNickname(e.target.value);
                        setErrors((x) => ({ ...x, nickname: undefined }));
                        touched();
                      }}
                      placeholder="인게임 닉네임"
                      className={`${inputBase} ${errors.nickname ? "border-danger" : "border-hair"}`}
                    />
                    {errors.nickname && (
                      <div data-err="nickname" className="mt-1.5 text-[13px] font-medium text-danger">
                        {errors.nickname}
                      </div>
                    )}
                  </div>
                  <div>
                    <label htmlFor="pe-birth" className="mb-1.5 block text-[15px] font-semibold text-ink">
                      출생연도
                    </label>
                    <input
                      id="pe-birth"
                      value={birthYear}
                      maxLength={4}
                      inputMode="numeric"
                      onChange={(e) => {
                        setBirthYear(e.target.value);
                        touched();
                      }}
                      placeholder="예: 2004"
                      className={`${inputBase} border-hair`}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[15px] font-semibold text-ink">카테고리</div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {([
                      { v: "PRO", t: "프로", d: "구단 소속 · 계약 경험" },
                      { v: "AMATEUR", t: "아마추어", d: "클럽 · 대학 · 오픈 디비전" },
                    ] as const).map((o) => {
                      const on = level === o.v;
                      return (
                        <button
                          key={o.v}
                          type="button"
                          onClick={() => {
                            setLevel(o.v);
                            touched();
                          }}
                          className={`rounded-control border p-3.5 text-left transition-[border-color] duration-200 ease-lfall ${
                            on ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg hover:border-accent-fill"
                          }`}
                        >
                          <div className={`text-[15px] font-bold ${on ? "text-accent" : "text-ink"}`}>{o.t}</div>
                          <div className="mt-1 text-[13px] leading-snug text-dim">{o.d}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <div className="mb-2 flex items-baseline gap-2">
                <span className="text-[15px] font-semibold text-ink">역할</span>
                <span className="text-[13px] text-dim">선수로 뛰다 코치를 맡았다면 둘 다 선택하세요</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {([
                  { v: "PLAYER", t: "선수", d: "인게임 포지션 · 티어" },
                  { v: "STAFF", t: "스태프", d: "감독 · 코치 · 분석가 · 매니저" },
                ] as const).map((o) => {
                  const on = roles.includes(o.v);
                  return (
                    <button
                      key={o.v}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleRole(o.v)}
                      className={`flex items-start gap-2.5 rounded-control border p-3.5 text-left transition-[border-color] duration-200 ease-lfall ${
                        on ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg hover:border-accent-fill"
                      }`}
                    >
                      <span
                        className={`mt-px flex h-[18px] w-[18px] flex-none items-center justify-center rounded-badge text-[13px] font-bold ${
                          on ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                        }`}
                      >
                        {on ? "✓" : ""}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[15px] font-bold ${on ? "text-accent" : "text-ink"}`}>
                          {o.t}
                        </span>
                        <span className="mt-1 block text-[13px] leading-snug text-dim">{o.d}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {errors.roles && (
                <div data-err="roles" className="mt-2 text-[13px] font-medium text-danger">
                  {errors.roles}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                tall
                id="pe-game"
                label="게임"
                value={game}
                dirty={game !== "all"}
                invalid={!!errors.game}
                onChange={(v) => {
                  setGame(v as "all" | GameTitle);
                  setPosition("all");
                  setSubPositions([]);
                  setTier("all");
                  setTierDiv("all");
                  setSubTiers({});
                  setErrors((x) => ({ ...x, game: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: "게임 선택" }, ...GAMES.map((g) => ({ value: g, label: g }))]}
              />
              {isPlayerRole && (
              <Select
                tall
                id="pe-position"
                label={roleRanked ? "주 포지션" : "포지션"}
                value={position}
                dirty={position !== "all"}
                locked={game === "all"}
                invalid={!!errors.position || (warnGame && game === "all")}
                onLockedClick={() => setWarnGame(true)}
                onChange={(v) => {
                  setPosition(v);
                  // 주 포지션이 된 건 가능 포지션에서 뺍니다
                  setSubPositions((x) => x.filter((p) => p !== v));
                  setErrors((x) => ({ ...x, position: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: "포지션 선택" }, ...positions.map((p) => ({ value: p, label: p }))]}
              />
              )}
              {isPlayerRole && (
              <Select
                tall
                id="pe-tier"
                label={roleRanked ? "주 포지션 티어" : "현재 티어"}
                value={tier}
                dirty={tier !== "all"}
                locked={game === "all"}
                invalid={!!errors.tier || (warnGame && game === "all")}
                onLockedClick={() => setWarnGame(true)}
                onChange={(v) => {
                  setTier(v);
                  setTierDiv("all");
                  setErrors((x) => ({ ...x, tier: undefined, tierDiv: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: "티어 선택" }, ...tiers.map((t) => ({ value: t, label: t }))]}
              />
              )}
              {/* 단계 — 단계가 없는 최상위 티어(레디언트·롤 마스터 이상)면 숨김 */}
              {isPlayerRole && (tier === "all" || hasTierDiv(game, tier)) && (
              <Select
                tall
                id="pe-tierDiv"
                label="단계"
                value={tierDiv}
                dirty={tierDiv !== "all"}
                locked={tier === "all"}
                invalid={!!errors.tierDiv}
                onLockedClick={() => (game === "all" ? setWarnGame(true) : undefined)}
                onChange={(v) => {
                  setTierDiv(v);
                  setErrors((x) => ({ ...x, tierDiv: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: "단계 선택" }, ...(game === "all" ? [] : TIER_DIVS[game]).map((d) => ({ value: d, label: d }))]}
              />
              )}
              <Select
                tall
                id="pe-region"
                label="활동 지역"
                value={region}
                dirty={region !== "all"}
                invalid={!!errors.region}
                onChange={(v) => {
                  setRegion(v);
                  setErrors((x) => ({ ...x, region: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: "지역 선택" }, ...REGIONS.map((r) => ({ value: r, label: r }))]}
              />
            </div>

            {isPlayerRole && !roleRanked && position !== "all" && (
              <div className="mt-5 border-t border-hair pt-4">
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">가능 포지션</span>
                  <span className="text-[13px] text-dim">선택 · 주 포지션 말고도 뛸 수 있는 포지션. 선수 찾기 · 맞는 공고에 같이 잡혀요</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {positions
                    .filter((p) => p !== position)
                    .map((p) => {
                      const on = subPositions.includes(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleSubPosition(p)}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                            on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
                          }`}
                        >
                          {on && <span aria-hidden>✓</span>}
                          {p}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {isPlayerRole && roleRanked && position !== "all" && (
              <div className="mt-5 border-t border-hair pt-4">
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">다른 포지션 티어</span>
                  <span className="text-[13px] text-dim">선택 · 대전 게시판에서 그 포지션 용병으로 지원할 때 쓰여요</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {positions
                    .filter((p) => p !== position)
                    .flatMap((p) => {
                      const st = subTiers[p] ?? { tier: "all", div: "all" };
                      const set = (patch: Partial<{ tier: string; div: string }>) => {
                        setSubTiers((x) => ({ ...x, [p]: { ...st, ...patch } }));
                        setErrors((x) => ({ ...x, [`sub-${p}`]: undefined }));
                        touched();
                      };
                      return [
                        <Select
                          key={`${p}-t`}
                          tall
                          id={`pe-sub-${p}-tier`}
                          label={`${p} 티어`}
                          value={st.tier}
                          dirty={st.tier !== "all"}
                          onChange={(v) => set({ tier: v, div: "all" })}
                          options={[{ value: "all", label: "안 함" }, ...tiers.map((t) => ({ value: t, label: t }))]}
                        />,
                        <Select
                          key={`${p}-d`}
                          tall
                          id={`pe-sub-${p}`}
                          label="단계"
                          value={st.div}
                          dirty={st.div !== "all"}
                          locked={st.tier === "all"}
                          invalid={!!errors[`sub-${p}` as keyof Errors]}
                          onChange={(v) => set({ div: v })}
                          options={[{ value: "all", label: "단계 선택" }, ...((game as string) === "all" ? [] : TIER_DIVS[game as GameTitle]).map((d) => ({ value: d, label: d }))]}
                        />,
                      ];
                    })}
                </div>
              </div>
            )}

            {warnGame && (
              <div className="mt-4 flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
                <span className="tabular flex-none text-[13px] font-semibold text-danger">!</span>
                <span className="text-[13px] font-medium text-danger">게임을 먼저 선택해주세요</span>
              </div>
            )}

            {isPlayerRole && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-baseline gap-2">
                  <label htmlFor="pe-picks" className="text-[15px] font-semibold text-ink">
                    {picksLabel}
                  </label>
                  <span className="text-[13px] text-dim">최대 3개, 쉼표로 구분</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{picks.length} / 60</span>
                </div>
                <input
                  id="pe-picks"
                  value={picks}
                  maxLength={60}
                  onChange={(ev) => {
                    setPicks(ev.target.value);
                    touched();
                  }}
                  placeholder={picksPlaceholder}
                  className={`${inputBase} border-hair`}
                />
                <p className="m-0 mt-1.5 text-[13px] leading-snug text-dim">
                  선수 찾기 목록에서 이 줄이 함께 보입니다 — 플레이 스타일이 드러나는 픽으로 적어주세요.
                </p>
              </div>
            )}

            {isStaffRole && (
              <div className="mt-4 border-t border-hair pt-4">
                <div className="mb-2.5 flex items-baseline gap-2">
                  <span className="text-[15px] font-bold text-ink">스태프 정보</span>
                  <span className="text-[13px] text-dim">티어 대신 경력으로 평가됩니다</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Select
                    tall
                    id="pe-staff-position"
                    label="스태프 직무"
                    value={staffPosition}
                    dirty={staffPosition !== "all"}
                    invalid={!!errors.staffPosition}
                    onChange={(v) => {
                      setStaffPosition(v);
                      setErrors((x) => ({ ...x, staffPosition: undefined }));
                      touched();
                    }}
                    options={[
                      { value: "all", label: "직무 선택" },
                      ...STAFF_POSITIONS.map((p) => ({ value: p, label: p })),
                    ]}
                  />
                  <Select
                    tall
                    id="pe-staff-career"
                    label="코칭 경력"
                    value={staffCareer}
                    unsetValue=""
                    onChange={(v) => {
                      setStaffCareer(v);
                      touched();
                    }}
                    options={CAREERS.map((c) => ({ value: c, label: c }))}
                  />
                </div>
                <div className="mb-1.5 mt-4 flex items-baseline gap-2">
                  <label htmlFor="pe-staff-note" className="text-[15px] font-semibold text-ink">
                    주요 업무
                  </label>
                  <span className="tabular ml-auto text-[13px] text-dim">{staffNote.length} / 60</span>
                </div>
                <input
                  id="pe-staff-note"
                  value={staffNote}
                  maxLength={60}
                  onChange={(e2) => {
                    setStaffNote(e2.target.value);
                    touched();
                  }}
                  placeholder="예: 밴픽 리뷰 · 2군 라인전 코칭"
                  className={`${inputBase} border-hair`}
                />
                {errors.staffPosition && (
                  <div data-err="staffPosition" className="mt-2 text-[13px] font-medium text-danger">
                    {errors.staffPosition}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4">
              <div className="mb-1.5 flex items-baseline gap-2">
                <label htmlFor="pe-bio" className="text-[15px] font-semibold text-ink">
                  자기소개
                </label>
                <span className="tabular ml-auto text-[13px] text-dim">{richLength(bio)} / 300</span>
              </div>
              {/* 글 편집기 (#111) — 300자는 보이는 글자 */}
              <RichTextEditor
                id="pe-bio"
                value={bio}
                onChange={(html) => {
                  setBio(html);
                  touched();
                }}
                maxLength={300}
                showCount={false}
                placeholder="플레이 스타일, 강점, 팀에서 맡던 역할을 적어주세요."
              />
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">소속 이력</h2>
              <span className="text-[13px] text-dim">최근 순으로 정렬됩니다</span>
            </div>

            <div className="grid gap-3">
              {history.map((h) => (
                <div key={h.id} className="rounded-control border border-hair bg-bg p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      value={h.teamName}
                      onChange={(e) =>
                        setHistory((prev) => prev.map((r) => (r.id === h.id ? { ...r, teamName: e.target.value } : r)))
                      }
                      placeholder="팀 이름"
                      className={`${rowInput} font-semibold`}
                    />
                    <input
                      value={h.period}
                      onChange={(e) =>
                        setHistory((prev) => prev.map((r) => (r.id === h.id ? { ...r, period: e.target.value } : r)))
                      }
                      placeholder="기간 (예: 2025.03 – 현재)"
                      className={rowInput}
                    />
                  </div>
                  <div className="mt-3 w-[148px]">
                    <Select
                      id={`pe-hrole-${h.id}`}
                      value={h.role}
                      unsetValue=""
                      onChange={(v) =>
                        setHistory((prev) => prev.map((r) => (r.id === h.id ? { ...r, role: v } : r)))
                      }
                      options={HISTORY_ROLES.map((r) => ({ value: r, label: r }))}
                    />
                  </div>
                  <input
                    value={h.note}
                    onChange={(e) =>
                      setHistory((prev) => prev.map((r) => (r.id === h.id ? { ...r, note: e.target.value } : r)))
                    }
                    placeholder="담당 · 성과 (선택)"
                    className={`${rowInput} mt-3`}
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {/* 현 소속은 한 팀만 — 누르면 나머지는 해제됩니다 */}
                    <button
                      type="button"
                      aria-pressed={h.current}
                      onClick={() => {
                        setHistory((prev) =>
                          prev.map((r) => ({ ...r, current: r.id === h.id ? !r.current : false }))
                        );
                        touched();
                      }}
                      className={`flex h-9 items-center gap-2 rounded-control border pl-2.5 pr-3 transition-[border-color] duration-200 ease-lfall ${
                        h.current ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface hover:border-accent-fill"
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 flex-none items-center justify-center rounded-badge text-[11px] font-bold ${
                          h.current ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                        }`}
                      >
                        {h.current ? "✓" : ""}
                      </span>
                      <span className={`text-[13px] font-semibold ${h.current ? "text-accent" : "text-ink"}`}>
                        현 소속
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHistory((prev) => prev.filter((r) => r.id !== h.id));
                        touched();
                      }}
                      className="ml-auto h-9 rounded-control border border-hair px-3 text-[13px] font-semibold text-dim transition-colors hover:border-danger hover:text-danger"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  setHistory((prev) => [
                    ...prev,
                    { id: ++uid, teamName: "", period: "", role: "선수", note: "", current: false },
                  ]);
                  touched();
                }}
                className="h-11 rounded-control border border-dashed border-hair text-[15px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
              >
                + 소속 이력 추가
              </button>
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">주요 성적</h2>
              <span className="text-[13px] text-dim">우승뿐 아니라 진출 라운드·래더 순위도 적어주세요</span>
            </div>

            <div className="grid gap-3">
              {awards.map((a) => (
                <div key={a.id} className="rounded-control border border-hair bg-bg p-4">
                  <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-3">
                    <input
                      value={a.year}
                      maxLength={4}
                      inputMode="numeric"
                      onChange={(e) =>
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, year: e.target.value } : r)))
                      }
                      placeholder="연도"
                      className={rowInput}
                    />
                    <input
                      value={a.event}
                      onChange={(e) =>
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, event: e.target.value } : r)))
                      }
                      placeholder="대회명"
                      className={`${rowInput} font-semibold`}
                    />
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input
                      value={a.team}
                      onChange={(e) =>
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, team: e.target.value } : r)))
                      }
                      placeholder="당시 소속 (없으면 개인)"
                      className={rowInput}
                    />
                    <input
                      value={a.result}
                      onChange={(e) =>
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, result: e.target.value } : r)))
                      }
                      placeholder="결과 (예: 본선 8강 · 준우승)"
                      className={rowInput}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      aria-pressed={a.highlight}
                      onClick={() => {
                        setAwards((prev) =>
                          prev.map((r) => (r.id === a.id ? { ...r, highlight: !r.highlight } : r))
                        );
                        touched();
                      }}
                      className={`flex h-9 items-center gap-2 rounded-control border pl-2.5 pr-3 transition-[border-color] duration-200 ease-lfall ${
                        a.highlight
                          ? "border-accent-fill bg-accent-soft"
                          : "border-hair bg-surface hover:border-accent-fill"
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 flex-none items-center justify-center rounded-badge text-[11px] font-bold ${
                          a.highlight
                            ? "bg-accent-fill text-accent-fill-ink"
                            : "border border-hair bg-surface-2 text-dim"
                        }`}
                      >
                        {a.highlight ? "✓" : ""}
                      </span>
                      <span className={`text-[13px] font-semibold ${a.highlight ? "text-accent" : "text-ink"}`}>
                        강조 표시
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAwards((prev) => prev.filter((r) => r.id !== a.id));
                        touched();
                      }}
                      className="ml-auto h-9 rounded-control border border-hair px-3 text-[13px] font-semibold text-dim transition-colors hover:border-danger hover:text-danger"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  setAwards((prev) => [
                    ...prev,
                    { id: ++uid, year: "", event: "", team: "", result: "", highlight: false },
                  ]);
                  touched();
                }}
                className="h-11 rounded-control border border-dashed border-hair text-[15px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
              >
                + 성적 추가
              </button>
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">하이라이트</h2>
              <span className="text-[13px] text-dim">스카우트가 가장 먼저 보는 항목입니다</span>
            </div>

            <label className="relative flex aspect-video w-full cursor-pointer items-center justify-center overflow-hidden rounded-control border border-dashed border-hair bg-bg px-6 text-center text-[13px] text-dim transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb.url} alt="하이라이트 썸네일" className="absolute inset-0 h-full w-full object-cover" />
              ) : autoThumb ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={autoThumb} alt="첫 유튜브 영상 썸네일" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute bottom-2 left-2 rounded-badge bg-black/60 px-2 py-1 text-[13px] font-semibold text-white">
                    첫 유튜브 영상에서 가져옴 · 눌러서 바꾸기
                  </span>
                </>
              ) : (
                "썸네일을 선택하세요 — 없으면 첫 영상 링크에서 자동으로 가져옵니다"
              )}
              {!admin && (
              <input
                type="file"
                accept="image/*"
                className="absolute inset-0 cursor-pointer opacity-0"
                onChange={(e) => {
                  pickImage(setThumb, e.target.files?.[0], 10);
                  e.target.value = "";
                }}
              />
              )}
            </label>
            {thumb && (
              <button
                type="button"
                onClick={() => {
                  setThumb(null);
                  touched();
                }}
                className="mt-1.5 text-[13px] font-semibold text-dim hover:text-danger"
              >
                썸네일 지우기
              </button>
            )}

            <div className="mt-3 grid grid-cols-1 gap-3">
              {links.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center gap-2.5">
                  <Select
                    id={`pe-link-${l.id}`}
                    value={l.kind}
                    unsetValue=""
                    onChange={(v) => setLinks((prev) => prev.map((r) => (r.id === l.id ? { ...r, kind: v } : r)))}
                    className="w-[132px] flex-none"
                    options={LINK_KINDS.map((k) => ({ value: k, label: k }))}
                  />
                  <input
                    value={l.label}
                    onChange={(e) =>
                      setLinks((prev) => prev.map((r) => (r.id === l.id ? { ...r, label: e.target.value } : r)))
                    }
                    placeholder="설명 (예: 2026 오픈 디비전 하이라이트)"
                    className={`${rowInput} min-w-[160px] flex-1`}
                  />
                  <input
                    value={l.url}
                    onChange={(e) => {
                      setLinks((prev) => prev.map((r) => (r.id === l.id ? { ...r, url: e.target.value } : r)));
                      setErrors((x) => ({ ...x, link: undefined }));
                      touched();
                    }}
                    placeholder="https://"
                    className={`h-10 min-w-[160px] flex-1 rounded-control border bg-surface px-2.5 text-[15px] text-ink ${
                      errors.link && l.url.trim() && !/^https?:\/\//i.test(l.url.trim())
                        ? "border-danger"
                        : "border-hair"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setLinks((prev) => prev.filter((r) => r.id !== l.id));
                      touched();
                    }}
                    className="h-10 w-10 flex-none rounded-control border border-hair text-base text-dim transition-colors hover:border-danger hover:text-danger"
                    aria-label="링크 삭제"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  setLinks((prev) => [...prev, { id: ++uid, kind: "YouTube", label: "", url: "" }]);
                  touched();
                }}
                className="h-10 justify-self-start rounded-control border border-dashed border-hair px-3.5 text-[15px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
              >
                + 링크 추가
              </button>
              {errors.link && (
                <div data-err="link" className="text-[13px] font-medium text-danger">
                  {errors.link}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <h2 className="mb-4 text-[17px] font-bold tracking-tight text-ink">공개 설정 · 연락 채널</h2>

            <Toggle
              checked={openToOffers}
              onChange={(next) => {
                setOpenToOffers(next);
                touched();
              }}
              label="영입 제안 받기"
              hint={
                openToOffers
                  ? isNewProfile
                    ? "필수 항목을 채워 저장하면 선수 찾기 목록에 노출됩니다"
                    : "선수 찾기 목록에 노출됩니다"
                  : "목록에서 숨겨지고 연락 채널도 가려집니다"
              }
            />

            {proxy && (
              // 대신 등록: 연결된 디스코드가 없어서 운영자가 연락처 1개를 넣어요 (로그인한 사람에게만 보임)
              <div className="mt-4">
                <label htmlFor="pe-contact" className="mb-1.5 block text-[15px] font-semibold text-ink">
                  연락처
                </label>
                <input
                  id="pe-contact"
                  value={contact}
                  maxLength={200}
                  onChange={(e) => {
                    setContact(e.target.value);
                    touched();
                  }}
                  placeholder="예: 디스코드 haewol · https://open.kakao.com/o/..."
                  className={`${inputBase} border-hair`}
                />
                <span className="mt-1.5 block text-[13px] text-dim">
                  디스코드 아이디나 오픈채팅 링크 하나. 로그인한 사람에게만 보이고, https:// 로 시작하면 링크로 열려요.
                </span>
              </div>
            )}
            {!USE_MOCK && !proxy && (
              // 서버 모드: 디스코드는 계정에 연결된 아이디만 보여 줍니다 (프로필에서 직접 못 고침, 이메일 칸 없음)
              <div className="mt-4">
                <div className="mb-1.5 block text-[15px] font-semibold text-ink">디스코드</div>
                {discord ? (
                  <div className="text-[15px] text-ink">{discord}</div>
                ) : (
                  <div className="text-[13px] text-dim">아직 연결한 디스코드가 없어요.</div>
                )}
                <Link href="/me/settings#sec-discord" className="mt-1.5 inline-block text-[13px] font-semibold text-accent">
                  {discord ? "설정에서 바꾸기 ↗" : "설정에서 디스코드 연결하기 ↗"}
                </Link>
              </div>
            )}
            {USE_MOCK && !proxy && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {([
                { id: "pe-discord", label: "디스코드", value: discord, set: setDiscord, ph: "예: haewol#2041" },
                { id: "pe-email", label: "이메일 (선택)", value: email, set: setEmail, ph: "예: haewol@mail.com" },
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
                      setPrefilled((p) => ({ ...p, [fld.id === "pe-discord" ? "discord" : "email"]: false }));
                      setErrors((x) => ({ ...x, contact: undefined }));
                      touched();
                    }}
                    placeholder={fld.ph}
                    className={`${inputBase} ${errors.contact ? "border-danger" : "border-hair"}`}
                  />
                  {prefilled[fld.id === "pe-discord" ? "discord" : "email"] && (
                    <span className="mt-1.5 block text-[13px] text-dim">가입 계정에서 가져왔어요 · 구단에 공개해도 되는지 확인하세요</span>
                  )}
                </div>
              ))}
            </div>
            )}
            {errors.contact && (
              <div data-err="contact" className="mt-2 text-[13px] font-medium text-danger">
                {errors.contact}
              </div>
            )}
          </section>

          {saved && (
            <section className="rounded-card border border-accent-fill bg-accent-soft p-5">
              <div className="text-[15px] font-bold text-accent">
                {admin
                  ? "저장했어요 · 회원 관리로 돌아가는 중…"
                  : proxy
                  ? "저장했어요 · 대신 올리기로 돌아가는 중…"
                  : returnTo
                    ? returnsToPosting
                      ? "저장했어요 · 공고로 돌아가는 중…"
                      : "저장했어요 · 돌아가는 중…"
                    : "저장했어요 · 내 프로필로 돌아가는 중…"}
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-accent">공개 프로필과 선수 찾기에 바로 반영돼요.</p>
              <Link
                href={`/players/${savedId}`}
                className="mt-3.5 inline-flex h-[38px] items-center rounded-control border border-accent px-3.5 text-[13px] font-semibold text-accent"
              >
                공개 프로필 페이지로 이동 ↗
              </Link>
            </section>
          )}

          {saveError && (
            <section role="alert" className="rounded-card border border-danger bg-danger-soft px-5 py-4 text-[15px] font-semibold text-danger">
              {saveError}
            </section>
          )}

          {admin && (
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
              <label htmlFor="pe-reason" className="mb-1.5 block text-[15px] font-semibold text-ink">
                수정 사유 <span className="text-danger">*</span>
              </label>
              <input
                id="pe-reason"
                value={reason}
                maxLength={200}
                onChange={(e) => {
                  setReason(e.target.value);
                  setSaveError(null);
                }}
                placeholder="예: 욕설이 들어간 닉네임 · 소개 정리"
                className={`${inputBase} border-hair`}
              />
              <span className="mt-1.5 block text-[13px] text-dim">처리 기록과 회원 알림에 그대로 남아요.</span>
            </section>
          )}

          {proxy && (
            <section className="grid gap-4 rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
              <div>
                <label htmlFor="pe-permission" className="mb-1.5 block text-[15px] font-semibold text-ink">
                  허락 메모 <span className="text-danger">*</span>
                </label>
                <input
                  id="pe-permission"
                  value={permissionNote}
                  maxLength={500}
                  onChange={(e) => {
                    setPermissionNote(e.target.value);
                    setSaveError(null);
                  }}
                  placeholder="예: 2026-10-30 디스코드 DM 으로 본인 허락"
                  className={`${inputBase} border-hair`}
                />
                <span className="mt-1.5 block text-[13px] text-dim">누가 · 언제 · 어디서 허락했는지. 관리자만 봐요.</span>
              </div>
              {!managed?.id && (
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => {
                      setAgeConfirmed(e.target.checked);
                      setSaveError(null);
                    }}
                    className="mt-1 h-4 w-4 flex-none accent-[var(--accent-fill)]"
                  />
                  <span className="text-[15px] text-ink">
                    만 14세 이상인 것을 확인했어요 <span className="text-danger">*</span>
                    <span className="mt-0.5 block text-[13px] text-dim">14세 미만은 법정대리인 동의가 필요해서 대신 등록하지 않아요.</span>
                  </span>
                </label>
              )}
            </section>
          )}

          {/* 1024 미만: 긴 폼이라 저장 버튼을 화면 아래에 붙여 둡니다 (폼 끝에 오면 제자리) */}
          <div className="flex flex-wrap items-center gap-2.5 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-hair max-lg:bg-bg max-lg:py-3 max-sm:-mx-4 max-sm:px-4 sm:max-lg:-mx-6 sm:max-lg:px-6 max-sm:[&>button]:flex-1 max-sm:[&>button]:justify-center">
            <button
              type="button"
              disabled={busy}
              aria-busy={busy}
              onClick={() => void save()}
              className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-5 text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
            >
              {busy ? "저장하는 중…" : "변경 사항 저장"}
            </button>
            <button
              type="button"
              onClick={() => setPreview(true)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            >
              미리보기
            </button>
          </div>
        </div>

        <aside className="grid min-w-0 gap-3 lg:sticky lg:top-[88px]">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[17px] font-bold text-ink">완성도</h2>
            <span className="tabular ml-auto text-[15px] font-bold text-accent">{percent}%</span>
          </div>

          <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
            <div className="h-2 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full bg-accent-fill transition-[width] duration-300 ease-lfall"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="mt-3 text-[13px] leading-snug text-dim">
              {percent === 100
                ? "모든 항목을 채웠습니다. 스카우트 검색 결과에서 우선 노출됩니다."
                : `${checks.length - done}개 항목이 남았습니다. 주요 성적과 하이라이트가 노출에 가장 큰 영향을 줍니다.`}
            </p>
            <div className="mt-3.5 grid gap-2 border-t border-hair pt-3.5">
              {checks.map((c) => (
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

          <div className="mt-2 flex items-baseline gap-2">
            <h2 className="text-[17px] font-bold text-ink">미리보기</h2>
            <span className="text-[13px] text-dim">선수 찾기 목록 기준</span>
          </div>

          <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
            <div className="flex gap-3.5">
              <EntityAvatar className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[13px] font-semibold text-dim" game={game} fallback={(nickname.trim() || "??").slice(0, 2).toUpperCase()} />
              <div className="min-w-0 flex-1">
                <div
                  className={`truncate text-[17px] font-bold ${nickname.trim() ? "text-ink" : "text-dim"}`}
                >
                  {nickname.trim() || "닉네임"}
                </div>
                <div className="mb-2 mt-1 text-[13px] text-dim">
                  {region === "all" ? "지역 미정" : region} ·{" "}
                  {currentTeam || "무소속"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {previewTags.map((t) => (
                    <span
                      key={t.label}
                      className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${tagClass[t.tone]}`}
                    >
                      {t.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      </main>

      {preview && (
        <ProfilePreviewModal
          onClose={() => setPreview(false)}
          onSave={() => {
            setPreview(false);
            void save();
          }}
          nickname={nickname}
          bio={bio}
          roles={roles}
          staffPosition={staffPosition}
          staffCareer={staffCareer}
          staffNote={staffNote}
          picks={picks}
          level={level}
          game={game}
          position={position}
          subPositions={roleRanked ? [] : positions.filter((p) => p !== position && subPositions.includes(p))}
          tier={tierText(game, tier, tierDiv) || "all"}
          subTiers={
            roleRanked
              ? positions
                  .filter((p) => p !== position && subTiers[p] && subTiers[p].tier !== "all")
                  .map((p) => ({ position: p, text: tierText(game, subTiers[p].tier, subTiers[p].div) }))
              : []
          }
          region={region}
          birthYear={birthYear}
          openToOffers={openToOffers}
          discord={proxy ? contact : discord}
          email={email}
          history={filledHistory}
          awards={filledAwards}
          links={filledLinks}
        />
      )}
    </>
  );
}

function EyeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="flex-none opacity-70"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
