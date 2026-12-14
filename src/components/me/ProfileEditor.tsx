"use client";

import { richLength } from "@/lib/rich-text";
import { RichTextEditor } from "@/components/RichTextEditor";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useLocaleRouter } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { GameCharacter, GameTitle, PlayerProfile, PostingKind, PostingLevel, RankServer } from "@/lib/types";
import { readSession, saveSession } from "@/lib/session";
import { ApiError, USE_MOCK, saveManagedPlayer, saveMemberProfile, saveMyProfile, uploadFile } from "@/lib/api";
import { MANAGED_PLAYER_ERRORS } from "@/lib/admin-managed";
import { CAREERS, GAMES, POSITIONS, REGIONS, STAFF_POSITIONS, TIERS, TIER_DIVS, hasTierDiv, tierText, ROLE_RANKED } from "@/lib/postings";
import { findErrorAnchor, smoothScrollToEl } from "@/lib/scroll";
import { RANK_SERVERS, RANK_SERVER_NAME, RANK_UNIT, firstYoutubeThumb, hasRankPoints, rankExtras, splitSubPositions } from "@/lib/players";
import { Select } from "@/components/ui/Select";
import { PeriodPicker, YearSelect } from "@/components/ui/YearMonthPicker";
import { parsePeriod, periodReversed, thisYear } from "@/lib/date-pick";
import { Toggle } from "@/components/ui/Toggle";
import { ProfilePreviewModal } from "./ProfilePreviewModal";
import { EntityAvatar } from "@/components/EntityAvatar";
import { CharacterPicker } from "@/components/CharacterPicker";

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
  Record<"nickname" | "roles" | "history" | "game" | "position" | "tier" | "tierDiv" | "rankPoints" | `sub-${string}` | "staffPosition" | "region" | "contact" | "link", string>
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
  const router = useLocaleRouter();
  // 관리자 · 대신 등록 화면(/admin)은 한국어만이라, 그 모드에서만 보이는 문구는 한국어 그대로 둡니다 (L-3b, #141)
  const t = useTranslations("profileEditor");
  const L = useLabel();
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
  // 랭크 점수(RR · LP) · 랭크 서버 — 둘 다 선택, 값 없으면 "" · "all" (#174, lftall-api #187)
  const [rankPoints, setRankPoints] = useState(player.rankPoints != null ? String(player.rankPoints) : "");
  const [rankServer, setRankServer] = useState<"all" | RankServer>(player.rankServer ?? "all");
  // 다른 포지션 티어 { 포지션: { tier, div } } — "all" 은 안 함
  const [subTiers, setSubTiers] = useState<Record<string, { tier: string; div: string }>>(() =>
    Object.fromEntries((player.subTiers ?? []).map((x) => [x.position, { tier: x.tier, div: x.division ?? "all" }]))
  );
  const [roles, setRoles] = useState<PostingKind[]>(player.roles ?? ["PLAYER"]);
  const [staffPosition, setStaffPosition] = useState(player.staffPosition ?? "all");
  const [staffCareer, setStaffCareer] = useState(player.staffCareer ?? CAREERS[0]);
  const [staffNote, setStaffNote] = useState(player.staffNote ?? "");
  // 주요 요원 · 영웅 · 챔피언 — 목록에서 최대 3개 (#151, lftall-api #163)
  const [chars, setChars] = useState<GameCharacter[]>(player.characters ?? []);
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
    if (!file.type.startsWith("image/")) return setImgError(t("imgType"));
    if (file.size > maxMb * 1024 * 1024) return setImgError(t("imgSize", { mb: maxMb }));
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
  // 점수 칸은 발로란트 불멸 · 레디언트, 롤 마스터 이상일 때만 · 서버 칸은 발로란트 · 롤만
  const showRankPoints = isPlayerRole && hasRankPoints(game, tier);
  const rankServers = game === "all" ? [] : (RANK_SERVERS[game] ?? []);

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
    { ok: !!nickname.trim(), label: t("check.nickname") },
    { ok: roles.length > 0, label: t("check.roles") },
    {
      ok:
        game !== "all" &&
        (!isPlayerRole || (position !== "all" && tier !== "all")) &&
        (!isStaffRole || staffPosition !== "all"),
      label: isStaffRole && !isPlayerRole ? t("check.gameStaff") : t("check.gamePlayer"),
    },
    { ok: richLength(bio) >= 30, label: t("check.bio") },
    { ok: filledHistory.length > 0, label: t("check.history", { n: filledHistory.length }) },
    { ok: filledAwards.length > 0, label: t("check.awards", { n: filledAwards.length }) },
    { ok: filledLinks.length > 0, label: t("check.links") },
    { ok: proxy ? !!contact.trim() : !!(discord.trim() || email.trim()), label: t("check.contact") },
  ];
  const done = checks.filter((c) => c.ok).length;
  const percent = Math.round((done / checks.length) * 100);

  async function save() {
    if (busy) return;
    const e: Errors = {};
    if (!nickname.trim()) e.nickname = t("err.nickname");
    if (roles.length === 0) e.roles = t("err.roles");
    if (game === "all") e.game = t("err.game");
    if (isPlayerRole) {
      if (position === "all") e.position = t("err.position");
      if (tier === "all") e.tier = t("err.tier");
      else if (hasTierDiv(game, tier) && tierDiv === "all") e.tierDiv = t("err.division");
      if (showRankPoints && rankPoints.trim() && !/^\d{1,4}$/.test(rankPoints.trim())) e.rankPoints = t("err.rankPoints");
      if (game !== "all" && ROLE_RANKED.includes(game))
        positions.filter((p) => p !== position).forEach((p) => {
          const st = subTiers[p];
          if (st && st.tier !== "all" && hasTierDiv(game, st.tier) && st.div === "all") e[`sub-${p}` as keyof Errors] = t("err.division");
        });
    }
    if (isStaffRole && staffPosition === "all") e.staffPosition = t("err.staffPosition");
    if (region === "all") e.region = t("err.region");
    // 서버 모드는 연락 채널이 연결된 디스코드뿐이라 막지 않고 안내만 합니다 (이메일 가입자도 저장할 수 있게)
    if (USE_MOCK && !proxy && openToOffers && !discord.trim() && !email.trim()) {
      e.contact = t("err.contact");
    }
    // 소속 이력 — 팀 이름을 썼으면 기간도 골라야 하고, 끝이 시작보다 앞이면 막습니다 (#177)
    if (history.some((h) => h.teamName.trim() && !h.period.trim())) e.history = t("err.historyPeriod");
    else if (
      history.some((h) => {
        const p = parsePeriod(h.period);
        return p.ok && periodReversed(p.start, p.end);
      })
    )
      e.history = t("err.historyReversed");
    if (links.some((l) => l.url.trim() && !/^https?:\/\//i.test(l.url.trim()))) {
      e.link = t("err.link");
    }
    // 서버는 성적 한 줄에 연도 · 대회 · 팀 · 결과를 모두 받아야 저장합니다
    if (filledAwards.some((a) => !a.year.trim() || !a.team.trim())) {
      setSaveError(t("err.awards"));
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
        // 점수 · 서버는 비우면 null 로 보내 지워요 (점수 안 받는 티어면 서버도 어차피 지워요)
        rankPoints: showRankPoints && rankPoints.trim() ? Number(rankPoints.trim()) : null,
        rankServer: rankServers.length && rankServer !== "all" ? rankServer : null,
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
        characters: isPlayerRole ? chars.map((c) => c.id) : undefined,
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
      setSaveError(MANAGED_PLAYER_ERRORS[code] ?? (err instanceof ApiError ? err.message : t("err.saveFailed")));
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
    { label: L(level === "PRO" ? "프로" : "아마추어"), tone: "fill" as const },
    { label: game === "all" ? t("gameUnset") : L(game), tone: "soft" as const },
    ...(isPlayerRole
      ? [
          { label: position === "all" ? t("positionUnset") : L(position), tone: "plain" as const },
          { label: tier === "all" ? t("tierUnset") : L(tierText(game, tier, tierDiv)), tone: "plain" as const },
        ]
      : []),
    ...(isStaffRole
      ? [{ label: staffPosition === "all" ? t("staffUnset") : L(staffPosition), tone: "soft" as const }]
      : []),
    {
      label: openToOffers ? t("offersOnTag") : t("offersOffTag"),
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
    game === "발로란트" ? t("picksVal") : game === "리그 오브 레전드" ? t("picksLol") : t("picksOw");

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
          <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{admin ? "회원 프로필 수정" : proxy ? (managed?.id ? "대신 등록한 선수 수정" : "선수 대신 등록") : t("title")}</h1>
          <p className="mt-1.5 text-[15px] text-dim">
            {admin
              ? "관리자 모드 · 저장하면 처리 기록에 남고 회원에게 알림이 가요. 사진은 지우기만 할 수 있어요."
              : proxy
              ? "선수 본인에게 허락받은 경우만 · 만 14세 이상만. 저장하면 선수 찾기 · 검색에 일반 프로필처럼 보여요."
              : isNewProfile
              ? t("leadNew")
              : t("lead")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreview(true)}
          className="ml-auto inline-flex h-10 items-center gap-2 rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
        >
          <EyeIcon />
          {t("preview")}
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
              ? t("returnPosting")
              : t("returnOther")}
          </span>
          <Link href={returnTo} className="flex-none text-[13px] font-bold text-accent">
            {returnsToPosting ? t("skipPosting") : t("skipBack")}
          </Link>
        </div>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,336px)]">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <h2 className="mb-[18px] text-[17px] font-bold tracking-tight text-ink">{t("basic")}</h2>

            <div className="mb-5 flex flex-wrap gap-5">
              <div className="flex-none">
                <div className="mb-1.5 text-[15px] font-semibold text-ink">{t("photo")}</div>
                <label className="relative flex h-24 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-card border border-dashed border-hair bg-bg text-center text-[13px] text-dim transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
                  {avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatar.url} alt={t("photo")} className="h-full w-full object-cover" />
                  ) : admin ? (
                    "사진 없음"
                  ) : (
                    t("pickPhoto")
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
                    {t("removePhoto")}
                  </button>
                )}
                {imgError && <p className="mt-1.5 max-w-[160px] text-[13px] font-semibold text-danger">{imgError}</p>}
              </div>

              <div className="grid min-w-0 flex-1 content-start gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pe-nick" className="mb-1.5 block text-[15px] font-semibold text-ink">
                      {t("nickname")}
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
                      placeholder={t("nicknamePh")}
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
                      {t("birthYear")}
                    </label>
                    {/* 연도 드롭다운 (#177) — 1970 ~ 올해-10 */}
                    <YearSelect
                      id="pe-birth"
                      value={birthYear}
                      from={1970}
                      to={thisYear() - 10}
                      tall
                      onChange={(v) => {
                        setBirthYear(v);
                        touched();
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[15px] font-semibold text-ink">{t("category")}</div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {([
                      { v: "PRO", t: L("프로"), d: t("levelProDesc") },
                      { v: "AMATEUR", t: L("아마추어"), d: t("levelAmateurDesc") },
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
                <span className="text-[15px] font-semibold text-ink">{t("roles")}</span>
                <span className="text-[13px] text-dim">{t("rolesHint")}</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {([
                  { v: "PLAYER", t: t("rolePlayer"), d: t("rolePlayerDesc") },
                  { v: "STAFF", t: t("roleStaff"), d: t("roleStaffDesc") },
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
                label={t("game")}
                value={game}
                dirty={game !== "all"}
                invalid={!!errors.game}
                onChange={(v) => {
                  setGame(v as "all" | GameTitle);
                  setPosition("all");
                  setSubPositions([]);
                  setTier("all");
                  setTierDiv("all");
                  setRankServer("all"); // 게임마다 서버 목록이 달라요
                  setSubTiers({});
                  setChars([]); // 다른 게임 캐릭터라 비움
                  setErrors((x) => ({ ...x, game: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: t("gamePick") }, ...GAMES.map((g) => ({ value: g, label: L(g) }))]}
              />
              {isPlayerRole && (
              <Select
                tall
                id="pe-position"
                label={roleRanked ? t("mainPosition") : t("position")}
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
                options={[{ value: "all", label: t("positionPick") }, ...positions.map((p) => ({ value: p, label: L(p) }))]}
              />
              )}
              {isPlayerRole && (
              <Select
                tall
                id="pe-tier"
                label={roleRanked ? t("mainTier") : t("currentTier")}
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
                options={[{ value: "all", label: t("tierPick") }, ...tiers.map((tv) => ({ value: tv, label: L(tv) }))]}
              />
              )}
              {/* 단계 — 단계가 없는 최상위 티어(레디언트·롤 마스터 이상)면 숨김 */}
              {isPlayerRole && (tier === "all" || hasTierDiv(game, tier)) && (
              <Select
                tall
                id="pe-tierDiv"
                label={t("division")}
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
                options={[{ value: "all", label: t("divisionPick") }, ...(game === "all" ? [] : TIER_DIVS[game]).map((d) => ({ value: d, label: d }))]}
              />
              )}
              {/* 랭크 점수 — 불멸 · 레디언트(RR), 롤 마스터 이상(LP)만 (#174) */}
              {showRankPoints && game !== "all" && (
                <div>
                  <label htmlFor="pe-rankPoints" className="mb-1.5 block text-[15px] font-semibold text-ink">
                    {t("rankPoints", { unit: RANK_UNIT[game] ?? "" })}
                  </label>
                  <div className="relative">
                    <input
                      id="pe-rankPoints"
                      value={rankPoints}
                      maxLength={4}
                      inputMode="numeric"
                      onChange={(e) => {
                        setRankPoints(e.target.value.replace(/[^\d]/g, ""));
                        setErrors((x) => ({ ...x, rankPoints: undefined }));
                        touched();
                      }}
                      placeholder={t("rankPointsPh")}
                      className={`${inputBase} pr-12 ${errors.rankPoints ? "border-danger" : "border-hair"}`}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-dim">
                      {RANK_UNIT[game]}
                    </span>
                  </div>
                  {errors.rankPoints && (
                    <div data-err="rankPoints" className="mt-1.5 text-[13px] font-medium text-danger">
                      {errors.rankPoints}
                    </div>
                  )}
                </div>
              )}
              {/* 랭크 서버 — 발로란트(한국 · 아시아) · 롤(한국 · 기타)만, 선택 (#174) */}
              {isPlayerRole && rankServers.length > 0 && (
              <Select
                tall
                id="pe-rankServer"
                label={t("rankServer")}
                value={rankServer}
                dirty={rankServer !== "all"}
                onChange={(v) => {
                  setRankServer(v as "all" | RankServer);
                  touched();
                }}
                options={[{ value: "all", label: t("rankServerPick") }, ...rankServers.map((s) => ({ value: s, label: L(RANK_SERVER_NAME[s]) }))]}
              />
              )}
              <Select
                tall
                id="pe-region"
                label={t("region")}
                value={region}
                dirty={region !== "all"}
                invalid={!!errors.region}
                onChange={(v) => {
                  setRegion(v);
                  setErrors((x) => ({ ...x, region: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: t("regionPick") }, ...REGIONS.map((r) => ({ value: r, label: L(r) }))]}
              />
            </div>

            {isPlayerRole && !roleRanked && position !== "all" && (
              <div className="mt-5 border-t border-hair pt-4">
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">{t("subPositions")}</span>
                  <span className="text-[13px] text-dim">{t("subPositionsHint")}</span>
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
                          {L(p)}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {isPlayerRole && roleRanked && position !== "all" && (
              <div className="mt-5 border-t border-hair pt-4">
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">{t("subTiers")}</span>
                  <span className="text-[13px] text-dim">{t("subTiersHint")}</span>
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
                          label={t("subTier", { pos: L(p) })}
                          value={st.tier}
                          dirty={st.tier !== "all"}
                          onChange={(v) => set({ tier: v, div: "all" })}
                          options={[{ value: "all", label: t("none") }, ...tiers.map((tv) => ({ value: tv, label: L(tv) }))]}
                        />,
                        <Select
                          key={`${p}-d`}
                          tall
                          id={`pe-sub-${p}`}
                          label={t("division")}
                          value={st.div}
                          dirty={st.div !== "all"}
                          locked={st.tier === "all"}
                          invalid={!!errors[`sub-${p}` as keyof Errors]}
                          onChange={(v) => set({ div: v })}
                          options={[{ value: "all", label: t("divisionPick") }, ...((game as string) === "all" ? [] : TIER_DIVS[game as GameTitle]).map((d) => ({ value: d, label: d }))]}
                        />,
                      ];
                    })}
                </div>
              </div>
            )}

            {warnGame && (
              <div className="mt-4 flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
                <span className="tabular flex-none text-[13px] font-semibold text-danger">!</span>
                <span className="text-[13px] font-medium text-danger">{t("pickGameFirst")}</span>
              </div>
            )}

            {isPlayerRole && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-baseline gap-2">
                  <label htmlFor="pe-picks" className="text-[15px] font-semibold text-ink">
                    {picksLabel}
                  </label>
                  <span className="text-[13px] text-dim">{t("picksHint")}</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{chars.length} / 3</span>
                </div>
                {game === "all" ? (
                  <div className="flex h-11 items-center rounded-control border border-hair bg-surface-2 px-3 text-[15px] text-dim">
                    {t("pickGameFirst")}
                  </div>
                ) : (
                  <CharacterPicker
                    id="pe-picks"
                    game={game}
                    value={chars}
                    onChange={(next) => {
                      setChars(next);
                      touched();
                    }}
                    placeholder={t("picksSearchPh")}
                  />
                )}
                <p className="m-0 mt-1.5 text-[13px] leading-snug text-dim">
                  {t("picksNote")}
                </p>
              </div>
            )}

            {isStaffRole && (
              <div className="mt-4 border-t border-hair pt-4">
                <div className="mb-2.5 flex items-baseline gap-2">
                  <span className="text-[15px] font-bold text-ink">{t("staff")}</span>
                  <span className="text-[13px] text-dim">{t("staffHint")}</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Select
                    tall
                    id="pe-staff-position"
                    label={t("staffPosition")}
                    value={staffPosition}
                    dirty={staffPosition !== "all"}
                    invalid={!!errors.staffPosition}
                    onChange={(v) => {
                      setStaffPosition(v);
                      setErrors((x) => ({ ...x, staffPosition: undefined }));
                      touched();
                    }}
                    options={[
                      { value: "all", label: t("staffPick") },
                      ...STAFF_POSITIONS.map((p) => ({ value: p, label: L(p) })),
                    ]}
                  />
                  <Select
                    tall
                    id="pe-staff-career"
                    label={t("career")}
                    value={staffCareer}
                    unsetValue=""
                    onChange={(v) => {
                      setStaffCareer(v);
                      touched();
                    }}
                    options={CAREERS.map((c) => ({ value: c, label: L(c) }))}
                  />
                </div>
                <div className="mb-1.5 mt-4 flex items-baseline gap-2">
                  <label htmlFor="pe-staff-note" className="text-[15px] font-semibold text-ink">
                    {t("duties")}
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
                  placeholder={t("dutiesPh")}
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
                  {t("bio")}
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
                placeholder={t("bioPh")}
              />
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("history")}</h2>
              <span className="text-[13px] text-dim">{t("historyHint")}</span>
            </div>

            <div className="grid gap-3">
              {history.map((h) => (
                <div key={h.id} className="rounded-control border border-hair bg-bg p-4">
                  <input
                    value={h.teamName}
                    onChange={(e) =>
                      setHistory((prev) => prev.map((r) => (r.id === h.id ? { ...r, teamName: e.target.value } : r)))
                    }
                    placeholder={t("teamPh")}
                    className={`${rowInput} font-semibold`}
                  />
                  {/* 기간은 연 · 월 드롭다운 — 「현 소속」 을 켜면 끝이 「현재」 로 잠겨요 (#177) */}
                  <div className="mt-3">
                    <div className="mb-1.5 text-[13px] font-semibold text-dim">{t("period")}</div>
                    <PeriodPicker
                      id={`pe-hperiod-${h.id}`}
                      value={h.period}
                      current={h.current}
                      invalid={!!errors.history && !!h.teamName.trim() && !h.period.trim()}
                      onChange={(v) => {
                        setHistory((prev) => prev.map((r) => (r.id === h.id ? { ...r, period: v } : r)));
                        setErrors((x) => ({ ...x, history: undefined }));
                        touched();
                      }}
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
                      options={HISTORY_ROLES.map((r) => ({ value: r, label: L(r) }))}
                    />
                  </div>
                  <input
                    value={h.note}
                    onChange={(e) =>
                      setHistory((prev) => prev.map((r) => (r.id === h.id ? { ...r, note: e.target.value } : r)))
                    }
                    placeholder={t("notePh")}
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
                        {t("current")}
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
                      {t("remove")}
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
                {t("addHistory")}
              </button>
              {errors.history && (
                <div data-err="history" className="text-[13px] font-medium text-danger">
                  {errors.history}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("awards")}</h2>
              <span className="text-[13px] text-dim">{t("awardsHint")}</span>
            </div>

            <div className="grid gap-3">
              {awards.map((a) => (
                <div key={a.id} className="rounded-control border border-hair bg-bg p-4">
                  <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-3">
                    {/* 연도 드롭다운 (#177) — 2000 ~ 올해 */}
                    <YearSelect
                      id={`pe-ayear-${a.id}`}
                      value={a.year}
                      from={2000}
                      surface
                      onChange={(v) => {
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, year: v } : r)));
                        touched();
                      }}
                    />
                    <input
                      value={a.event}
                      onChange={(e) =>
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, event: e.target.value } : r)))
                      }
                      placeholder={t("eventPh")}
                      className={`${rowInput} font-semibold`}
                    />
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input
                      value={a.team}
                      onChange={(e) =>
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, team: e.target.value } : r)))
                      }
                      placeholder={t("awardTeamPh")}
                      className={rowInput}
                    />
                    <input
                      value={a.result}
                      onChange={(e) =>
                        setAwards((prev) => prev.map((r) => (r.id === a.id ? { ...r, result: e.target.value } : r)))
                      }
                      placeholder={t("resultPh")}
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
                        {t("highlightMark")}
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
                      {t("remove")}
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
                {t("addAward")}
              </button>
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("highlight")}</h2>
              <span className="text-[13px] text-dim">{t("highlightHint")}</span>
            </div>

            <label className="relative flex aspect-video w-full cursor-pointer items-center justify-center overflow-hidden rounded-control border border-dashed border-hair bg-bg px-6 text-center text-[13px] text-dim transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb.url} alt={t("thumbAlt")} className="absolute inset-0 h-full w-full object-cover" />
              ) : autoThumb ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={autoThumb} alt={t("autoThumbAlt")} className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute bottom-2 left-2 rounded-badge bg-black/60 px-2 py-1 text-[13px] font-semibold text-white">
                    {t("autoThumb")}
                  </span>
                </>
              ) : (
                t("thumbPick")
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
                {t("thumbRemove")}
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
                    options={LINK_KINDS.map((k) => ({ value: k, label: L(k) }))}
                  />
                  <input
                    value={l.label}
                    onChange={(e) =>
                      setLinks((prev) => prev.map((r) => (r.id === l.id ? { ...r, label: e.target.value } : r)))
                    }
                    placeholder={t("linkLabelPh")}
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
                    aria-label={t("linkRemove")}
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
                {t("addLink")}
              </button>
              {errors.link && (
                <div data-err="link" className="text-[13px] font-medium text-danger">
                  {errors.link}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <h2 className="mb-4 text-[17px] font-bold tracking-tight text-ink">{t("visibility")}</h2>

            <Toggle
              checked={openToOffers}
              onChange={(next) => {
                setOpenToOffers(next);
                touched();
              }}
              label={t("offers")}
              hint={openToOffers ? (isNewProfile ? t("offersOnNew") : t("offersOn")) : t("offersOff")}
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
                <div className="mb-1.5 block text-[15px] font-semibold text-ink">{t("discord")}</div>
                {discord ? (
                  <div className="text-[15px] text-ink">{discord}</div>
                ) : (
                  <div className="text-[13px] text-dim">{t("noDiscord")}</div>
                )}
                <Link href="/me/settings#sec-discord" className="mt-1.5 inline-block text-[13px] font-semibold text-accent">
                  {discord ? t("changeInSettings") : t("connectInSettings")}
                </Link>
              </div>
            )}
            {USE_MOCK && !proxy && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {([
                { id: "pe-discord", label: t("discord"), value: discord, set: setDiscord, ph: t("discordPh") },
                { id: "pe-email", label: t("emailOptional"), value: email, set: setEmail, ph: t("emailPh") },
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
                    <span className="mt-1.5 block text-[13px] text-dim">{t("prefilled")}</span>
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
                      ? t("savedPosting")
                      : t("savedBack")
                    : t("savedMe")}
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-accent">{t("savedNote")}</p>
              <Link
                href={`/players/${savedId}`}
                className="mt-3.5 inline-flex h-[38px] items-center rounded-control border border-accent px-3.5 text-[13px] font-semibold text-accent"
              >
                {t("openPublic")}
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
              {busy ? t("saving") : t("save")}
            </button>
            <button
              type="button"
              onClick={() => setPreview(true)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            >
              {t("preview")}
            </button>
          </div>
        </div>

        <aside className="grid min-w-0 gap-3 lg:sticky lg:top-[88px]">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[17px] font-bold text-ink">{t("completion")}</h2>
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
                ? t("completeAll")
                : t("remaining", { n: checks.length - done })}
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
            <h2 className="text-[17px] font-bold text-ink">{t("preview")}</h2>
            <span className="text-[13px] text-dim">{t("previewBasis")}</span>
          </div>

          <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
            <div className="flex gap-3.5">
              <EntityAvatar className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[13px] font-semibold text-dim" game={game} fallback={(nickname.trim() || "??").slice(0, 2).toUpperCase()} />
              <div className="min-w-0 flex-1">
                <div
                  className={`truncate text-[17px] font-bold ${nickname.trim() ? "text-ink" : "text-dim"}`}
                >
                  {nickname.trim() || t("nicknameShown")}
                </div>
                <div className="mb-2 mt-1 text-[13px] text-dim">
                  {region === "all" ? t("regionUnset") : L(region)} ·{" "}
                  {currentTeam || t("noTeam")}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {previewTags.map((tag) => (
                    <span
                      key={tag.label}
                      className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${tagClass[tag.tone]}`}
                    >
                      {tag.label}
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
          picks={chars}
          level={level}
          game={game}
          position={position}
          subPositions={roleRanked ? [] : positions.filter((p) => p !== position && subPositions.includes(p))}
          tier={tierText(game, tier, tierDiv) || "all"}
          rank={rankExtras(game, tier, showRankPoints && rankPoints.trim() ? Number(rankPoints.trim()) : null, rankServer === "all" ? null : rankServer)}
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
