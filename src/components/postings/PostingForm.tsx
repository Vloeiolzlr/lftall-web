"use client";

import { isRichEmpty } from "@/lib/rich-text";
import { RichTextEditor } from "@/components/RichTextEditor";
import { useLocale, useTranslations } from "next-intl";
import { Link, useLocaleRouter } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { useEffect, useState } from "react";
import { ApiError, deletePosting, saveManagedPosting, savePosting, setPostingClosed, uploadFile } from "@/lib/api";
import { isApplyUrl, isWebUrl, ManagedExtra } from "@/lib/admin-managed";
import { readSession } from "@/lib/session";
import { GameTitle, PostingKind, PostingLevel } from "@/lib/types";
import { CAREERS, EMPLOYMENT_TYPES, GAMES, POSITIONS, REGIONS, STAFF_POSITIONS, TIERS } from "@/lib/postings";
import { Select } from "@/components/ui/Select";
import { DatePicker, localDay, toIso } from "@/components/ui/DatePicker";
import { Toggle } from "@/components/ui/Toggle";
import { findErrorAnchor, smoothScrollToEl } from "@/lib/scroll";
import { QuestionDraft, questionErrors, sameQuestions, toPayload } from "@/lib/apply-questions";
import { QuestionsEditor } from "./QuestionsEditor";
import { PostingDetail } from "./PostingDetail";
import { PreviewOrg, toPreviewPosting } from "@/lib/posting-preview";

type BlockKind = "text" | "list" | "image";

interface Block {
  id: number;
  kind: BlockKind;
  heading: string;
  body: string;
  items: string[];
  /** 이미지 블록 — 업로드 전에는 objectURL 미리보기 */
  imageUrl?: string;
  caption?: string;
  /** 고른 사진 원본 — 저장할 때 POST /api/uploads 로 올리고 imageUrl 을 서버 주소로 바꿉니다 */
  file?: File;
}

type Errors = Partial<Record<"title" | "game" | "position" | "region" | "employmentDetail" | "contact" | "apply" | "source" | "note", string>>;

let uid = 3;

/** 소제목 말고도 내용이 들어간 블록인지 — 서버는 소제목이 빈 블록을 말없이 버려요 */
const hasBlockContent = (b: Block) =>
  b.kind === "text" ? !isRichEmpty(b.body) : b.kind === "image" ? !!b.imageUrl : b.items.some((i) => i.trim());

/** 등록·수정이 공유하는 폼 값입니다. 수정 화면은 GET /api/postings/{id} 응답을 이 형태로 넘깁니다. */
export interface PostingFormValues {
  title: string;
  level: PostingLevel;
  game: "all" | GameTitle;
  kind: PostingKind;
  /** 모집 포지션 · 직무 여러 개 (lftall-api #121) — 고른 순서가 아니라 목록 순서. 빈 배열 = 아직 안 고름 */
  positions: string[];
  tier: string;
  career: string;
  employmentType: string;
  /** 고용 형태 "기타" 일 때 직접 쓴 내용 (lftall-api #132, 200자) — 다른 고용 형태면 서버가 버려요 */
  employmentDetail: string;
  region: string;
  deadline: string;
  always: boolean;
  discord: string;
  email: string;
  blocks: Block[];
  /** 지원서 질문 (lftall-api #102) — 비우면 지원 메시지만 받아요 */
  questions: QuestionDraft[];
  /** 영어 AI 번역 (#194, lftall-api #199) — 켜면 해외 선수가 /en 에서 영어로 봐요. 등록은 게시 때 묻고, 수정은 스위치 */
  translateEn: boolean;
}

const DEFAULTS: PostingFormValues = {
  title: "",
  level: "PRO",
  game: "all",
  kind: "PLAYER",
  positions: [],
  tier: "all",
  career: CAREERS[0],
  employmentType: "정규",
  employmentDetail: "",
  region: "all",
  deadline: "",
  always: false,
  discord: "",
  email: "",
  blocks: [
    { id: 1, kind: "list", heading: "이런 선수를 찾습니다", body: "", items: ["", ""] },
    { id: 2, kind: "text", heading: "전형 절차", body: "", items: [""] },
  ],
  questions: [],
  translateEn: false,
};

const cloneBlocks = (blocks: Block[]) => blocks.map((b) => ({ ...b, items: [...b.items] }));

/** 폼에서 실제로 편집되는 스칼라 필드 — 변경 여부 판정에 씁니다 */
const SCALARS = [
  "title", "level", "game", "kind", "tier", "career",
  "employmentType", "employmentDetail", "region", "deadline", "always", "discord", "email", "translateEn",
] as const;

export function PostingForm({
  orgName = "T1 Overwatch",
  mode = "create",
  initial,
  postingId,
  initialStatus = "OPEN",
  managed,
  orgGames,
  org,
}: {
  orgName?: string;
  /** 구단 종목 (#105) — 게임 목록을 이 종목들로만 보여줘요. 비었거나 없으면 전부 */
  orgGames?: string[];
  /** 「지원자 화면 미리보기」 창에 쓸 구단 정보 (#113) — 로고 · 인증 배지 · 지역. 없으면 이름만 */
  org?: PreviewOrg;
  mode?: "create" | "edit";
  /** 수정 모드의 초기값 — 저장 기준선이 되기도 합니다 */
  initial?: PostingFormValues;
  postingId?: string;
  initialStatus?: "OPEN" | "CLOSED";
  /** 대신 올린 공고 (lftall-api #110) — 관리자가 미가입 팀 공고를 올리고 고칩니다. orgId = 올릴 구단 (등록만).
   *  연락처 · 지원서 질문 대신 지원 링크 · 원문 링크 · 허락 메모를 받고, 마감 · 삭제는 공고 관리에서 */
  managed?: { orgId?: string; extra: ManagedExtra };
}) {
  const isEdit = mode === "edit";
  const [extra, setExtra] = useState<ManagedExtra>(() => managed?.extra ?? { externalApplyUrl: "", sourceUrl: "", permissionNote: "" });
  const [savedExtra, setSavedExtra] = useState<ManagedExtra>(extra);
  const backHref = managed ? "/admin/managed" : "/me/org";
  // 관리자가 대신 올리는 공고(/admin)는 한국어만이라, 그 모드에서만 보이는 문구는 한국어 그대로 둡니다 (L-3b, #141)
  const t = useTranslations("postingForm");
  const tq = useTranslations("questionsEditor");
  const L = useLabel();
  // 게임 목록 = 구단 종목만 (#105). 수정 중인 공고 게임이 구단 종목에서 빠졌어도 그 게임은 남겨 둬요
  const ownGames = GAMES.filter((g) => orgGames?.includes(g));
  const gameOptions: GameTitle[] = ownGames.length > 0 ? ownGames : [...GAMES];
  const base: PostingFormValues = initial ?? {
    ...DEFAULTS,
    // 처음 블록 소제목은 지금 언어로 (글 내용이라 저장된 뒤엔 그대로)
    blocks: [
      { id: 1, kind: "list", heading: t("blockWant"), body: "", items: ["", ""] },
      { id: 2, kind: "text", heading: t("blockProcess"), body: "", items: [""] },
    ],
    // 종목이 하나뿐인 구단은 처음부터 그 게임으로
    game: gameOptions.length === 1 ? gameOptions[0] : "all",
    deadline: toIso(new Date(Date.now() + 21 * 86400000)),
  };
  if (base.game !== "all" && !gameOptions.includes(base.game)) gameOptions.push(base.game);

  const [title, setTitle] = useState(base.title);
  const [level, setLevel] = useState<PostingLevel>(base.level);
  const [game, setGame] = useState<"all" | GameTitle>(base.game);
  const [kind, setKind] = useState<PostingKind>(base.kind);
  const [positions, setPositions] = useState<string[]>(base.positions);
  const [tier, setTier] = useState(base.tier);
  const [career, setCareer] = useState(base.career);
  const [employmentType, setEmploymentType] = useState<string>(base.employmentType);
  const [employmentDetail, setEmploymentDetail] = useState(base.employmentDetail ?? "");
  const [region, setRegion] = useState(base.region);
  const [deadline, setDeadline] = useState(base.deadline);
  const [always, setAlways] = useState(base.always);
  const [discord, setDiscord] = useState(base.discord);
  const [email, setEmail] = useState(base.email);
  const [translateEn, setTranslateEn] = useState(base.translateEn ?? false);
  // 등록 때 「해외 선수에게도 보여 줄까요?」 창 (#194)
  const [askTranslate, setAskTranslate] = useState(false);
  const [warnGame, setWarnGame] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [scrollToErr, setScrollToErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>(() => cloneBlocks(base.blocks));
  const [questions, setQuestions] = useState<QuestionDraft[]>(base.questions);
  const [qErrors, setQErrors] = useState<Record<number, string>>({});
  // 블록 id → "소제목을 입력하세요"
  const [blockErrs, setBlockErrs] = useState<Record<number, string>>({});

  // 저장된 값의 기준선 — 저장 성공 시 갱신되고 "변경 취소"의 기준이 됩니다
  const [saved, setSaved] = useState<PostingFormValues>(() => ({ ...base, blocks: cloneBlocks(base.blocks) }));
  const [status, setStatus] = useState(initialStatus);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // 지원자 화면 미리보기 창 (#113) — 지금 쓴 내용으로 공고 상세를 선수 시점에서 봐요
  const [previewOpen, setPreviewOpen] = useState(false);
  useEffect(() => {
    if (!previewOpen) return;
    // 창이 열린 동안 뒤 폼 스크롤을 막습니다
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [previewOpen]);
  const router = useLocaleRouter();
  // 영어 화면으로 쓰는 구단은 영어로 쓴다고 보고 번역을 묻지 않아요 (#194, 번역은 한국어 → 영어만)
  const englishUi = useLocale() === "en";
  const token = () => readSession()?.accessToken ?? null;
  const errText = (e: unknown) => (e instanceof ApiError ? e.message : t("err.saveFailed"));

  const current: PostingFormValues = {
    title, level, game, kind, positions, tier, career,
    employmentType, employmentDetail, region, deadline, always, discord, email, blocks, questions, translateEn,
  };
  // 서버는 positions 를 쓰고, position 은 그 첫 번째 (예전 화면용)
  const payload = { ...current, position: positions[0] ?? "all" };

  const dirty =
    (!!managed && (Object.keys(extra) as (keyof ManagedExtra)[]).some((k) => extra[k] !== savedExtra[k])) ||
    SCALARS.some((k) => current[k] !== saved[k]) ||
    positions.join("\u0000") !== saved.positions.join("\u0000") ||
    !sameQuestions(questions, saved.questions) ||
    blocks.length !== saved.blocks.length ||
    blocks.some((b, i) => {
      const o = saved.blocks[i];
      return (
        b.kind !== o.kind ||
        b.heading !== o.heading ||
        (b.body ?? "") !== (o.body ?? "") ||
        (b.imageUrl ?? "") !== (o.imageUrl ?? "") ||
        (b.caption ?? "") !== (o.caption ?? "") ||
        b.items.join("\u0000") !== o.items.join("\u0000")
      );
    });

  function apply(values: PostingFormValues) {
    setTitle(values.title);
    setLevel(values.level);
    setGame(values.game);
    setKind(values.kind);
    setPositions(values.positions);
    setTier(values.tier);
    setCareer(values.career);
    setEmploymentType(values.employmentType);
    setEmploymentDetail(values.employmentDetail ?? "");
    setRegion(values.region);
    setDeadline(values.deadline);
    setAlways(values.always);
    setDiscord(values.discord);
    setEmail(values.email);
    setTranslateEn(values.translateEn ?? false);
    setBlocks(cloneBlocks(values.blocks));
    setQuestions(values.questions);
    setQErrors({});
    setBlockErrs({});
    setErrors({});
    setReady(false);
    setWarnGame(false);
  }

  // 에러 문구가 렌더된 뒤 첫 에러로 스크롤합니다
  useEffect(() => {
    if (!scrollToErr) return;
    const el = findErrorAnchor(scrollToErr, "pf");
    setScrollToErr(null);
    if (el) smoothScrollToEl(el);
  }, [scrollToErr]);

  const isStaff = kind === "STAFF";
  // 스태프 직무는 게임과 무관하게 같은 세트, 요구 조건은 티어가 아니라 경력입니다.
  const positionOptions = isStaff ? STAFF_POSITIONS : game === "all" ? [] : POSITIONS[game];
  // 칩 토글 — 목록 순서대로 정렬해 둡니다 (탱커 · 딜러 · 힐러)
  const togglePosition = (p: string) => {
    setPositions((prev) =>
      prev.includes(p)
        ? prev.filter((x) => x !== p)
        : [...prev, p].sort((a, b) => positionOptions.indexOf(a) - positionOptions.indexOf(b))
    );
    setErrors((x) => ({ ...x, position: undefined }));
    touched();
  };
  const tiers = game === "all" ? [] : TIERS[game];
  const touched = () => {
    setReady(false);
    setWarnGame(false);
  };

  const patchBlock = (id: number, next: Partial<Block>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...next } : b)));
    if (next.heading !== undefined) setBlockErrs((x) => ({ ...x, [id]: "" }));
    setReady(false);
  };

  const dday = (() => {
    if (always || !deadline) return { label: L("상시모집"), tone: "neutral" as const };
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((localDay(deadline).getTime() - midnight.getTime()) / 86400000);
    if (diff <= 0) return { label: L("마감"), tone: "closed" as const };
    return { label: `D-${diff}`, tone: diff <= 7 ? ("urgent" as const) : ("neutral" as const) };
  })();

  function submit() {
    const e: Errors = {};
    if (!title.trim()) e.title = t("err.title");
    if (game === "all") e.game = t("err.game");
    if (positions.length === 0) e.position = isStaff ? t("err.staffPositions") : t("err.positions");
    if (region === "all") e.region = t("err.region");
    if (employmentType === "기타" && !employmentDetail.trim()) e.employmentDetail = t("err.employmentDetail");
    if (managed) {
      if (!isApplyUrl(extra.externalApplyUrl)) e.apply = "지원 링크를 https:// 주소나 mailto: 메일 주소로 넣어 주세요";
      if (extra.sourceUrl.trim() && !isWebUrl(extra.sourceUrl)) e.source = "원문 링크는 https:// 주소로 넣어 주세요";
      if (!extra.permissionNote.trim()) e.note = "허락받은 곳 · 날짜를 적어 주세요";
    } else if (!discord.trim() && !email.trim()) e.contact = t("err.contact");
    setErrors(e);
    // 내용은 있는데 소제목이 비면 저장 때 그 블록이 사라져요 → 저장 전에 막아요
    const be: Record<number, string> = {};
    for (const b of blocks) if (!b.heading.trim() && hasBlockContent(b)) be[b.id] = t("err.blockHeading");
    setBlockErrs(be);
    const firstB = blocks.find((b) => be[b.id]);
    const qe = questionErrors(questions, (k) => tq(`err.${k}`));
    setQErrors(qe);
    // 위에서부터 title → game → position → region → 상세 블록 → 지원서 질문 → contact 순서
    const keys = Object.keys(e).filter((k) => !["contact", "apply", "source", "note"].includes(k));
    const firstQ = questions.find((q) => qe[q.key]);
    if (keys.length > 0) {
      setScrollToErr(keys[0]);
      return;
    }
    if (firstB) {
      setScrollToErr(`b-${firstB.id}`);
      return;
    }
    if (firstQ) {
      setScrollToErr(`q-${firstQ.key}`);
      return;
    }
    const lastKey = (["apply", "source", "note"] as const).find((k) => e[k]);
    if (lastKey) {
      setScrollToErr(lastKey);
      return;
    }
    if (e.contact) {
      setScrollToErr("contact");
      return;
    }

    // 새 공고는 올리기 전에 영어 번역을 물어요 (#194). 대신 올리는 공고(관리자) · 영어 화면은 묻지 않고 번역 없이
    if (!isEdit && !managed && !englishUi) {
      setAskTranslate(true);
      return;
    }
    void persist();
  }

  // 이미지 블록은 먼저 올려 URL 로 바꾼 뒤 등록(POST) · 수정(PATCH) 합니다
  async function persist(translate = translateEn) {
    if (busy) return;
    setBusy(true);
    setSaveError(null);
    try {
      const withUrls = await Promise.all(
        blocks.map(async (b) => {
          const f = b.file;
          return f ? { ...b, imageUrl: await uploadFile(token(), f, "POSTING_IMAGE"), file: undefined } : b;
        })
      );
      const { postingId: id } = managed
        ? await saveManagedPosting(
            token(),
            { ...payload, translateEn: undefined, status, blocks: withUrls, questions: [] },
            extra,
            isEdit && postingId ? { postingId } : { orgId: managed.orgId ?? "" }
          )
        : await savePosting(
            token(),
            { ...payload, translateEn: translate, status, blocks: withUrls, questions: toPayload(questions) },
            isEdit ? postingId : undefined
          );
      // 올린 사진은 서버 주소로 바꿔 둡니다 — 다시 저장해도 또 올리지 않아요
      setBlocks(withUrls);
      if (isEdit) setSaved({ ...current, blocks: cloneBlocks(withUrls) });
      if (isEdit) setSavedExtra(extra);
      setReady(true);
      if (!isEdit) router.push(managed ? "/admin/managed" : `/postings/${id}`);
      else {
        // 수정은 "저장됐어요" 를 잠깐 보여 준 뒤 공고 상세(대신 올린 공고는 관리 목록)로 돌아가요 (#105)
        window.setTimeout(() => {
          router.push(managed ? "/admin/managed" : `/postings/${postingId}`);
          router.refresh();
        }, 1200);
      }
    } catch (e) {
      setSaveError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function removePosting() {
    if (!postingId || busy) return;
    setBusy(true);
    setSaveError(null);
    try {
      await deletePosting(token(), postingId);
      setDeleted(true);
      setConfirmDelete(false);
      router.push("/me/org");
    } catch (e) {
      setSaveError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleClosed() {
    if (!postingId || busy) return;
    const next = status === "OPEN" ? "CLOSED" : "OPEN";
    setBusy(true);
    setSaveError(null);
    try {
      await setPostingClosed(token(), postingId, next === "CLOSED");
      setStatus(next);
      setReady(false);
    } catch (e) {
      setSaveError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const filledBlocks = blocks.filter((b) => b.heading.trim() && hasBlockContent(b)).length;

  const checklist = [
    { ok: !!title.trim(), label: t("check.title") },
    { ok: game !== "all" && positions.length > 0, label: isStaff ? t("check.gameStaff") : t("check.gamePlayer") },
    { ok: region !== "all", label: t("check.region") },
    { ok: filledBlocks > 0, label: t("check.blocks", { n: filledBlocks }) },
    { ok: questions.length > 0, label: questions.length > 0 ? t("check.questions", { n: questions.length }) : t("check.questionsNone"), questions: true },
    managed
      ? { ok: isApplyUrl(extra.externalApplyUrl) && !!extra.permissionNote.trim(), label: "지원 링크 · 허락 메모" }
      : { ok: !!(discord.trim() || email.trim()), label: t("check.contact") },
  ].filter((c) => !(managed && "questions" in c));

  const previewTags = [
    { label: L(level === "PRO" ? "프로" : "아마추어"), tone: "fill" as const },
    { label: game === "all" ? t("gameUnset") : L(game), tone: "soft" as const },
    { label: positions.length === 0 ? (isStaff ? t("staffUnset") : t("positionUnset")) : positions.map(L).join(" · "), tone: "plain" as const },
    {
      label: isStaff ? t("careerTag", { career: L(career) }) : tier === "all" ? t("anyTier") : t("tierMin", { tier: L(tier) }),
      tone: "plain" as const,
    },
    { label: region === "all" ? t("regionUnset") : L(region), tone: "plain" as const },
    { label: L(employmentType), tone: "plain" as const },
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,356px)]">
      <div className="grid min-w-0 grid-cols-1 gap-5">
        {isEdit && (
          <section className="flex flex-wrap items-center gap-3 rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                  status === "OPEN"
                    ? "bg-accent-fill text-accent-fill-ink"
                    : "border border-hair bg-surface-2 text-dim"
                }`}
              >
                {status === "OPEN" ? t("open") : t("closed")}
              </span>
              {dirty && (
                <span className="inline-flex items-center rounded-badge bg-danger-soft px-2.5 py-1 text-[13px] font-semibold text-danger">
                  {t("unsaved")}
                </span>
              )}
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              {postingId && (
                <Link
                  href={`/postings/${postingId}`}
                  className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  {t("viewPosting")}
                </Link>
              )}
              {managed ? (
                <Link
                  href="/admin/postings"
                  className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-dim transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  마감 · 숨김 · 삭제는 공고 관리에서
                </Link>
              ) : (
              <>
              {/* TODO: PATCH /api/postings/{id}/close · /reopen */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void toggleClosed()}
                className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
              >
                {status === "OPEN" ? t("close") : t("reopen")}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-dim transition-colors hover:border-danger hover:text-danger"
              >
                {t("delete")}
              </button>
              </>
              )}
            </div>
          </section>
        )}

        {confirmDelete && (
          <section className="flex flex-wrap items-center gap-3 rounded-card border border-danger bg-danger-soft px-5 py-4">
            <div className="min-w-[240px] flex-1">
              <div className="text-[15px] font-bold text-danger">{t("deleteTitle")}</div>
              <div className="mt-1 text-[13px] leading-snug text-danger">
                {t("deleteBody")}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink"
              >
                {t("cancel")}
              </button>
              {/* TODO: DELETE /api/postings/{id} — 성공 시 /me/org 로 이동 */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void removePosting()}
                className="inline-flex h-10 items-center rounded-control bg-danger px-3.5 text-[15px] font-bold text-white"
              >
                {t("delete")}
              </button>
            </div>
          </section>
        )}

        <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
          <h2 className="mb-[18px] text-[17px] font-bold tracking-tight text-ink">{t("basic")}</h2>

          <div className="grid gap-4">
            <div>
              <label htmlFor="pf-title" className="mb-1.5 block text-[15px] font-semibold text-ink">
                {t("title")}
              </label>
              <input
                id="pf-title"
                value={title}
                maxLength={60}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setErrors((x) => ({ ...x, title: undefined }));
                  touched();
                }}
                placeholder={t("titlePh")}
                className={`h-11 w-full rounded-control border bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
                  errors.title ? "border-danger" : "border-hair"
                }`}
              />
              <div className="mt-1.5 flex gap-2.5">
                {errors.title && (
                  <span data-err="title" className="text-[13px] font-medium text-danger">
                    {errors.title}
                  </span>
                )}
                <span className="tabular ml-auto text-[13px] text-dim">{title.length} / 60</span>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                tall
                id="pf-game"
                label={t("game")}
                value={game}
                dirty={game !== "all"}
                onChange={(v) => {
                  setGame(v as "all" | GameTitle);
                  setPositions([]);
                  setTier("all");
                  setErrors((x) => ({ ...x, game: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: t("gamePick") }, ...gameOptions.map((g) => ({ value: g, label: L(g) }))]}
              />
              <Select
                tall
                id="pf-kind"
                label={t("kind")}
                value={kind}
                unsetValue=""
                onChange={(v) => {
                  setKind(v as PostingKind);
                  setPositions([]);
                  setTier("all");
                  setCareer(CAREERS[0]);
                  touched();
                }}
                options={[
                  { value: "PLAYER", label: t("kindPlayer") },
                  { value: "STAFF", label: t("kindStaff") },
                ]}
              />
              <div id="pf-position" className="sm:col-span-2">
                <div className="mb-1.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">{isStaff ? t("staffPositions") : t("positions")}</span>
                  <span className="text-[13px] text-dim">{t("multi")}</span>
                </div>
                {!isStaff && game === "all" ? (
                  <button
                    type="button"
                    onClick={() => setWarnGame(true)}
                    className={`h-11 w-full rounded-control border bg-bg px-3 text-left text-[15px] text-dim ${
                      warnGame || errors.position ? "border-danger" : "border-hair"
                    }`}
                  >
                    {t("pickGameForPositions")}
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {positionOptions.map((p) => {
                      const on = positions.includes(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          aria-pressed={on}
                          onClick={() => togglePosition(p)}
                          className={`inline-flex h-10 items-center rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                            on
                              ? "border-accent-fill bg-accent-soft text-accent"
                              : `bg-bg text-ink hover:border-accent-fill ${errors.position ? "border-danger" : "border-hair"}`
                          }`}
                        >
                          {L(p)}
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.position && (
                  <div data-err="position" className="mt-2 text-[13px] font-medium text-danger">
                    {errors.position}
                  </div>
                )}
              </div>
              {isStaff ? (
                <Select
                  tall
                  id="pf-career"
                  label={t("career")}
                  value={career}
                  unsetValue=""
                  onChange={(v) => {
                    setCareer(v);
                    touched();
                  }}
                  options={CAREERS.map((c) => ({ value: c, label: L(c) }))}
                />
              ) : (
                <Select
                  tall
                  id="pf-tier"
                  label={t("tier")}
                  value={tier}
                  dirty={tier !== "all"}
                  locked={game === "all"}
                  invalid={warnGame && game === "all"}
                  onLockedClick={() => setWarnGame(true)}
                  onChange={(v) => {
                    setTier(v);
                    touched();
                  }}
                  options={[
                    { value: "all", label: t("anyTier") },
                    ...tiers.map((tv) => ({ value: tv, label: t("tierMin", { tier: L(tv) }) })),
                  ]}
                />
              )}
              <Select
                tall
                id="pf-type"
                label={t("employment")}
                value={employmentType}
                unsetValue=""
                onChange={(v) => {
                  setEmploymentType(v);
                  setErrors((x) => ({ ...x, employmentDetail: undefined }));
                  touched();
                }}
                options={EMPLOYMENT_TYPES.map((et) => ({ value: et, label: et === "기타" ? t("employmentOther") : L(et) }))}
              />
              <Select
                tall
                id="pf-region"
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

            {employmentType === "기타" && (
              <div>
                <label htmlFor="pf-employmentDetail" className="mb-1.5 block text-[15px] font-semibold text-ink">
                  {t("employmentDetail")}
                </label>
                <textarea
                  id="pf-employmentDetail"
                  value={employmentDetail}
                  maxLength={200}
                  rows={2}
                  onChange={(e) => {
                    setEmploymentDetail(e.target.value);
                    setErrors((x) => ({ ...x, employmentDetail: undefined }));
                    touched();
                  }}
                  placeholder={t("employmentDetailPh")}
                  className={`w-full resize-y rounded-control border bg-bg px-3 py-2.5 text-[15px] leading-relaxed text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
                    errors.employmentDetail ? "border-danger" : "border-hair"
                  }`}
                />
                <div className="mt-1.5 flex gap-2.5">
                  {errors.employmentDetail ? (
                    <span data-err="employmentDetail" className="text-[13px] font-medium text-danger">
                      {errors.employmentDetail}
                    </span>
                  ) : (
                    <span className="text-[13px] text-dim">{t("employmentDetailHint")}</span>
                  )}
                  <span className="tabular ml-auto text-[13px] text-dim">{employmentDetail.length} / 200</span>
                </div>
              </div>
            )}

            {warnGame && (
              <div className="flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
                <span className="tabular flex-none text-[13px] font-semibold text-danger">!</span>
                <span className="text-[13px] font-medium text-danger">{t("pickGameFirst")}</span>
              </div>
            )}

            <div>
              <div className="mb-2 text-[15px] font-semibold text-ink">{t("deadline")}</div>
              <div className="flex flex-wrap items-center gap-3">
                <DatePicker
                  value={deadline}
                  disabled={always}
                  hint={dday.label}
                  onChange={(iso) => {
                    setDeadline(iso);
                    setAlways(false);
                    touched();
                  }}
                />
                <Toggle
                  checked={always}
                  onChange={(next) => {
                    setAlways(next);
                    touched();
                  }}
                  label={t("always")}
                  hint={t("alwaysHint")}
                />
              </div>
            </div>

            {/* 영어 번역 (#194) — 수정 화면만. 새 공고는 올릴 때 창으로 물어요 */}
            {isEdit && !managed && (
              <div>
                <div className="mb-2 text-[15px] font-semibold text-ink">{t("translateEn")}</div>
                <Toggle
                  checked={translateEn}
                  onChange={(next) => {
                    setTranslateEn(next);
                    touched();
                  }}
                  label={t("translateEnLabel")}
                  hint={t("translateEnHint")}
                />
              </div>
            )}
          </div>
        </section>

        <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
          <div className="mb-1.5 flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("details")}</h2>
            <span className="text-[13px] text-dim">{t("detailsHint")}</span>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5">
            {blocks.map((b) => (
              <div key={b.id} className="rounded-control border border-hair bg-bg p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2.5">
                  <input
                    value={b.heading}
                    onChange={(e) => patchBlock(b.id, { heading: e.target.value })}
                    placeholder={t("headingPh")}
                    className="h-[38px] min-w-[180px] flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] font-semibold text-ink"
                  />
                  <div className="flex gap-1 rounded-control bg-surface-2 p-[3px]">
                    {([
                      { k: "text", label: t("kindText") },
                      { k: "list", label: t("kindList") },
                      { k: "image", label: t("kindImage") },
                    ] as const).map((o) => (
                      <button
                        key={o.k}
                        type="button"
                        onClick={() =>
                          patchBlock(b.id, {
                            kind: o.k,
                            ...(o.k === "list" && b.items.length === 0 ? { items: [""] } : {}),
                          })
                        }
                        className={`h-[30px] rounded-control px-3 text-[13px] font-semibold ${
                          b.kind === o.k ? "bg-bg text-ink" : "text-dim"
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBlocks((prev) => prev.filter((x) => x.id !== b.id));
                      setReady(false);
                    }}
                    className="h-[30px] rounded-control border border-hair px-2.5 text-[13px] font-semibold text-dim transition-colors hover:border-danger hover:text-danger"
                  >
                    {t("delete")}
                  </button>
                </div>
                {blockErrs[b.id] && (
                  <div data-err={`b-${b.id}`} className="-mt-1.5 mb-3 text-[13px] font-medium text-danger">
                    {blockErrs[b.id]}
                  </div>
                )}

                {b.kind === "text" && (
                  // 글 편집기 — 줄바꿈 · 굵게 · 목록 · 색 · 링크 (#111). 5000자는 보이는 글자
                  <RichTextEditor
                    value={b.body}
                    onChange={(html) => patchBlock(b.id, { body: html })}
                    maxLength={5000}
                    placeholder={t("textPh")}
                  />
                )}

                {b.kind === "list" && (
                  <div className="grid grid-cols-1 gap-2">
                    {b.items.map((it, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 flex-none rounded-full bg-dim" />
                        <input
                          value={it}
                          onChange={(e) =>
                            patchBlock(b.id, { items: b.items.map((v, j) => (j === i ? e.target.value : v)) })
                          }
                          placeholder={t("itemPh")}
                          className="h-[38px] min-w-0 flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] text-ink"
                        />
                        <button
                          type="button"
                          onClick={() => patchBlock(b.id, { items: b.items.filter((_, j) => j !== i) })}
                          className="h-[38px] w-[38px] flex-none rounded-control border border-hair text-base text-dim transition-colors hover:border-danger hover:text-danger"
                          aria-label={t("itemRemove")}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => patchBlock(b.id, { items: [...b.items, ""] })}
                      className="h-9 justify-self-start rounded-control border border-dashed border-hair px-3 text-[13px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
                    >
                      {t("itemAdd")}
                    </button>
                  </div>
                )}

                {b.kind === "image" && (
                  <div className="grid gap-2.5">
                    <label className="relative flex h-[200px] cursor-pointer items-center justify-center overflow-hidden rounded-control border border-dashed border-hair bg-surface transition-[border-color] duration-200 ease-lfall hover:border-accent-fill">
                      {b.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="px-6 text-center text-[13px] text-dim">
                          {t("imageDrop")}
                        </span>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="absolute inset-0 cursor-pointer opacity-0"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          // 미리보기는 브라우저 안 주소, 실제 업로드는 저장할 때 (persist)
                          if (file) patchBlock(b.id, { imageUrl: URL.createObjectURL(file), file });
                        }}
                      />
                    </label>
                    <input
                      value={b.caption ?? ""}
                      onChange={(e) => patchBlock(b.id, { caption: e.target.value })}
                      placeholder={t("captionPh")}
                      className="h-[38px] rounded-control border border-hair bg-surface px-2.5 text-[15px] text-ink"
                    />
                    <p className="m-0 text-[13px] leading-snug text-dim">
                      {t("imageHint")}
                    </p>
                  </div>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                setBlocks((prev) => [
                  ...prev,
                  { id: ++uid, kind: "text", heading: "", body: "", items: [""] },
                ]);
                setReady(false);
              }}
              className="h-11 rounded-control border border-dashed border-hair text-[15px] font-semibold text-dim transition-colors hover:border-accent-fill hover:text-accent"
            >
              {t("blockAdd")}
            </button>
          </div>
        </section>

        {!managed && (
        <QuestionsEditor
          value={questions}
          errors={qErrors}
          onChange={(next) => {
            setQuestions(next);
            setQErrors({});
            setReady(false);
          }}
        />
        )}

        {managed && (
          <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
            <h2 className="mb-1.5 text-[17px] font-bold tracking-tight text-ink">대신 올린 공고</h2>
            <p className="mb-4 text-[13px] leading-relaxed text-dim">
              사이트 안 지원 대신 &quot;지원하러 가기&quot; 버튼이 이 링크로 보내요. 허락 메모는 관리자만 봐요.
            </p>
            <div className="grid gap-4">
              {([
                { key: "externalApplyUrl", err: "apply", label: "지원 링크", req: true, ph: "https://forms.gle/… 또는 mailto:team@example.com" },
                { key: "sourceUrl", err: "source", label: "원문 링크 (선택)", req: false, ph: "팀이 올린 X · 디스코드 글 주소 https://…" },
                { key: "permissionNote", err: "note", label: "허락 메모", req: true, ph: "예) 2026-10-22 X DM 으로 팀장 허락" },
              ] as const).map((fld) => (
                <div key={fld.key}>
                  <label htmlFor={`pf-${fld.err}`} className="mb-1.5 block text-[15px] font-semibold text-ink">
                    {fld.label} {fld.req && <span className="text-danger">*</span>}
                  </label>
                  <input
                    id={`pf-${fld.err}`}
                    value={extra[fld.key]}
                    maxLength={500}
                    onChange={(e) => {
                      const v = e.target.value;
                      setExtra((x) => ({ ...x, [fld.key]: v }));
                      setErrors((x) => ({ ...x, [fld.err]: undefined }));
                      touched();
                    }}
                    placeholder={fld.ph}
                    className={`h-11 w-full rounded-control border bg-bg px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${
                      errors[fld.err] ? "border-danger" : "border-hair"
                    }`}
                  />
                  {errors[fld.err] && (
                    <div data-err={fld.err} className="mt-2 text-[13px] font-medium text-danger">
                      {errors[fld.err]}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {!managed && (
        <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
          <h2 className="mb-1.5 text-[17px] font-bold tracking-tight text-ink">{t("contactTitle")}</h2>
          <p className="mb-4 text-[13px] leading-relaxed text-dim">
            {t("contactHint")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {([
              { id: "pf-discord", label: t("discord"), value: discord, set: setDiscord, ph: t("discordPh") },
              { id: "pf-email", label: t("email"), value: email, set: setEmail, ph: t("emailPh") },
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
          {errors.contact && (
            <div data-err="contact" className="mt-2 text-[13px] font-medium text-danger">
              {errors.contact}
            </div>
          )}
        </section>
        )}

        {saveError && (
          <section role="alert" className="rounded-card border border-danger bg-danger-soft px-5 py-4 text-[15px] font-semibold text-danger">
            {saveError}
          </section>
        )}
        {(ready || deleted) && !saveError && (
          <section role="status" className="rounded-card border border-accent-fill bg-accent-soft px-5 py-4">
            <div className="text-[15px] font-bold text-accent">
              {deleted ? t("deleted") : isEdit ? t("saved") : t("created")}
            </div>
            <p className="mt-1 text-[13px] text-accent">{deleted ? t("goManage") : isEdit ? (managed ? "대신 올리기로 돌아가요." : t("backToPosting")) : managed ? "대신 올리기로 이동해요." : t("goPosting")}</p>
          </section>
        )}

        {/* 1024 미만: 등록 · 저장 버튼을 화면 아래에 붙여 둡니다 (폼 끝에 오면 제자리) */}
        <div className="flex flex-wrap items-center gap-2.5 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-hair max-lg:bg-bg max-lg:py-3 max-sm:-mx-4 max-sm:px-4 sm:max-lg:-mx-6 sm:max-lg:px-6">
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            aria-busy={busy}
            className={`inline-flex h-[46px] items-center rounded-control px-5 text-[15px] font-bold transition-[filter,background-color,border-color] duration-200 ease-lfall ${
              isEdit && !dirty
                ? "cursor-default border border-hair text-ink hover:border-accent-fill hover:bg-surface-2"
                : "border border-transparent bg-accent-fill text-accent-fill-ink hover:brightness-95"
            }`}
          >
            {isEdit ? t("save") : t("submit")}
          </button>
          {isEdit ? (
            <button
              type="button"
              onClick={() => apply(saved)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              {t("discard")}
            </button>
          ) : managed ? null : (
            <button
              type="button"
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            >
              {t("draft")}
            </button>
          )}
          {!managed && (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              {t("applicantPreview")}
            </button>
          )}
          <Link href={managed ? backHref : isEdit ? "/me/org" : "/postings"} className="ml-auto text-[13px] font-semibold text-dim">
            {managed ? "대신 올리기로" : isEdit ? t("toManage") : t("cancel")}
          </Link>
        </div>
      </div>

      <aside className="grid min-w-0 grid-cols-1 gap-3 lg:sticky lg:top-[88px]">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[17px] font-bold text-ink">{t("preview")}</h2>
          <span className="text-[13px] text-dim">{t("previewHint")}</span>
        </div>

        <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
          <div className="flex gap-3.5">
            <span className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[13px] font-semibold text-dim">
              {orgName.slice(0, 3).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-1.5">
                <strong className={`truncate text-[17px] font-bold ${title.trim() ? "text-ink" : "text-dim"}`}>
                  {title.trim() || t("titleShown")}
                </strong>
                <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                  {t("verified")}
                </span>
              </div>
              <div className="mb-2 text-[15px] text-dim">{orgName}</div>
              <div className="flex flex-wrap gap-1.5">
                {previewTags.map((tag) => (
                  <span
                    key={tag.label}
                    className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                      tag.tone === "fill"
                        ? "bg-accent-fill text-accent-fill-ink"
                        : tag.tone === "soft"
                          ? "bg-accent-soft text-accent"
                          : "border border-hair bg-surface-2 text-dim"
                    }`}
                  >
                    {tag.label}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-none flex-col items-end gap-2 text-right">
              <span
                className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                  dday.tone === "urgent" ? "bg-danger-soft text-danger" : "border border-hair bg-surface-2 text-dim"
                }`}
              >
                {dday.label}
              </span>
              <span className="tabular text-[13px] text-dim max-sm:hidden">{always ? "#OPEN" : t("deadlineOn", { date: deadline })}</span>
            </div>
          </div>
        </div>

        <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
          <div className="mb-2.5 text-[15px] font-bold text-ink">{t("checklist")}</div>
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
      </aside>

      {/* 새 공고 올리기 전 「해외 선수에게도 보여 줄까요?」 (#194) — 고르면 바로 올라가요 */}
      {askTranslate && (
        <div
          role="dialog"
          aria-modal
          aria-labelledby="pf-translate-title"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAskTranslate(false);
          }}
        >
          <div className="w-full max-w-[440px] rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark sm:p-6">
            <h2 id="pf-translate-title" className="text-[17px] font-bold tracking-tight text-ink">{t("translateAsk.title")}</h2>
            <p className="mt-2 text-[15px] leading-[1.6] text-dim [text-wrap:pretty]">{t("translateAsk.body")}</p>
            <p className="mt-2 text-[13px] leading-snug text-dim [text-wrap:pretty]">{t("translateAsk.note")}</p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setAskTranslate(false);
                  void persist(false);
                }}
                className="inline-flex h-11 items-center justify-center rounded-control border border-hair bg-bg px-4 text-[15px] font-semibold text-ink"
              >
                {t("translateAsk.no")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setAskTranslate(false);
                  setTranslateEn(true);
                  void persist(true);
                }}
                className="inline-flex h-11 items-center justify-center rounded-control bg-accent-fill px-4 text-[15px] font-bold text-accent-fill-ink hover:brightness-95"
              >
                {t("translateAsk.yes")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 지원자 화면 미리보기 (#113) — 화면을 덮는 창. 안의 링크는 눌러도 이동하지 않아요 (쓰던 내용을 잃지 않게) */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal
          aria-label={t("applicantPreview")}
          className="fixed inset-0 z-[60] overflow-y-auto bg-bg"
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("a")) e.preventDefault();
          }}
        >
          <PostingDetail
            posting={toPreviewPosting(current, { orgName, org, postingId })}
            viewer={{ view: "ORG" }}
            previewOnly={{ onClose: () => setPreviewOpen(false) }}
          />
        </div>
      )}
    </div>
  );
}
