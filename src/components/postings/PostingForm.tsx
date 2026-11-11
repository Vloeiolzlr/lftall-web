"use client";

import { isRichEmpty } from "@/lib/rich-text";
import { RichTextEditor } from "@/components/RichTextEditor";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
};

const cloneBlocks = (blocks: Block[]) => blocks.map((b) => ({ ...b, items: [...b.items] }));

/** 폼에서 실제로 편집되는 스칼라 필드 — 변경 여부 판정에 씁니다 */
const SCALARS = [
  "title", "level", "game", "kind", "tier", "career",
  "employmentType", "employmentDetail", "region", "deadline", "always", "discord", "email",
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
  // 게임 목록 = 구단 종목만 (#105). 수정 중인 공고 게임이 구단 종목에서 빠졌어도 그 게임은 남겨 둬요
  const ownGames = GAMES.filter((g) => orgGames?.includes(g));
  const gameOptions: GameTitle[] = ownGames.length > 0 ? ownGames : [...GAMES];
  const base: PostingFormValues = initial ?? {
    ...DEFAULTS,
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
  const [warnGame, setWarnGame] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [scrollToErr, setScrollToErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>(() => cloneBlocks(base.blocks));
  const [questions, setQuestions] = useState<QuestionDraft[]>(base.questions);
  const [qErrors, setQErrors] = useState<Record<number, string>>({});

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
  const router = useRouter();
  const token = () => readSession()?.accessToken ?? null;
  const errText = (e: unknown) => (e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요");

  const current: PostingFormValues = {
    title, level, game, kind, positions, tier, career,
    employmentType, employmentDetail, region, deadline, always, discord, email, blocks, questions,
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
    setBlocks(cloneBlocks(values.blocks));
    setQuestions(values.questions);
    setQErrors({});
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
    setReady(false);
  };

  const dday = (() => {
    if (always || !deadline) return { label: "상시모집", tone: "neutral" as const };
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((localDay(deadline).getTime() - midnight.getTime()) / 86400000);
    if (diff <= 0) return { label: "마감", tone: "closed" as const };
    return { label: `D-${diff}`, tone: diff <= 7 ? ("urgent" as const) : ("neutral" as const) };
  })();

  function submit() {
    const e: Errors = {};
    if (!title.trim()) e.title = "공고 제목을 입력하세요";
    if (game === "all") e.game = "게임을 선택하세요";
    if (positions.length === 0) e.position = isStaff ? "직무를 하나 이상 선택하세요" : "포지션을 하나 이상 선택하세요";
    if (region === "all") e.region = "지역을 선택하세요";
    if (employmentType === "기타" && !employmentDetail.trim()) e.employmentDetail = "고용 형태를 직접 적어 주세요";
    if (managed) {
      if (!isApplyUrl(extra.externalApplyUrl)) e.apply = "지원 링크를 https:// 주소나 mailto: 메일 주소로 넣어 주세요";
      if (extra.sourceUrl.trim() && !isWebUrl(extra.sourceUrl)) e.source = "원문 링크는 https:// 주소로 넣어 주세요";
      if (!extra.permissionNote.trim()) e.note = "허락받은 곳 · 날짜를 적어 주세요";
    } else if (!discord.trim() && !email.trim()) e.contact = "디스코드나 이메일 중 하나는 반드시 남겨주세요";
    setErrors(e);
    const qe = questionErrors(questions);
    setQErrors(qe);
    // 위에서부터 title → game → position → region → 지원서 질문 → contact 순서
    const keys = Object.keys(e).filter((k) => !["contact", "apply", "source", "note"].includes(k));
    const firstQ = questions.find((q) => qe[q.key]);
    if (keys.length > 0) {
      setScrollToErr(keys[0]);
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

    void persist();
  }

  // 이미지 블록은 먼저 올려 URL 로 바꾼 뒤 등록(POST) · 수정(PATCH) 합니다
  async function persist() {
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
            { ...payload, status, blocks: withUrls, questions: [] },
            extra,
            isEdit && postingId ? { postingId } : { orgId: managed.orgId ?? "" }
          )
        : await savePosting(
            token(),
            { ...payload, status, blocks: withUrls, questions: toPayload(questions) },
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

  const filledBlocks = blocks.filter((b) => {
    if (!b.heading.trim()) return false;
    if (b.kind === "text") return !isRichEmpty(b.body);
    if (b.kind === "image") return !!b.imageUrl;
    return b.items.some((i) => i.trim());
  }).length;

  const checklist = [
    { ok: !!title.trim(), label: "제목 입력" },
    { ok: game !== "all" && positions.length > 0, label: isStaff ? "게임 · 직무 선택" : "게임 · 포지션 선택" },
    { ok: region !== "all", label: "지역 선택" },
    { ok: filledBlocks > 0, label: `상세 설명 블록 (${filledBlocks}개 작성)` },
    { ok: questions.length > 0, label: questions.length > 0 ? `지원서 질문 ${questions.length}개` : "지원서 질문 (선택)" },
    managed
      ? { ok: isApplyUrl(extra.externalApplyUrl) && !!extra.permissionNote.trim(), label: "지원 링크 · 허락 메모" }
      : { ok: !!(discord.trim() || email.trim()), label: "문의 채널 1개 이상" },
  ].filter((c) => !(managed && c.label.startsWith("지원서 질문")));

  const previewTags = [
    { label: level === "PRO" ? "프로" : "아마추어", tone: "fill" as const },
    { label: game === "all" ? "게임 미정" : game, tone: "soft" as const },
    { label: positions.length === 0 ? (isStaff ? "직무 미정" : "포지션 미정") : positions.join(" · "), tone: "plain" as const },
    {
      label: isStaff ? `경력 ${career}` : tier === "all" ? "티어 무관" : `${tier} 이상`,
      tone: "plain" as const,
    },
    { label: region === "all" ? "지역 미정" : region, tone: "plain" as const },
    { label: employmentType, tone: "plain" as const },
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
                {status === "OPEN" ? "모집 중" : "마감"}
              </span>
              {dirty && (
                <span className="inline-flex items-center rounded-badge bg-danger-soft px-2.5 py-1 text-[13px] font-semibold text-danger">
                  저장하지 않은 변경
                </span>
              )}
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              {postingId && (
                <Link
                  href={`/postings/${postingId}`}
                  className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  공고 보기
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
                {status === "OPEN" ? "마감 처리" : "다시 모집"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-dim transition-colors hover:border-danger hover:text-danger"
              >
                삭제
              </button>
              </>
              )}
            </div>
          </section>
        )}

        {confirmDelete && (
          <section className="flex flex-wrap items-center gap-3 rounded-card border border-danger bg-danger-soft px-5 py-4">
            <div className="min-w-[240px] flex-1">
              <div className="text-[15px] font-bold text-danger">이 공고를 삭제할까요?</div>
              <div className="mt-1 text-[13px] leading-snug text-danger">
                삭제하면 되돌릴 수 없습니다. 지원 문의를 더 받고 싶지 않다면 마감 처리를 권합니다.
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink"
              >
                취소
              </button>
              {/* TODO: DELETE /api/postings/{id} — 성공 시 /me/org 로 이동 */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void removePosting()}
                className="inline-flex h-10 items-center rounded-control bg-danger px-3.5 text-[15px] font-bold text-white"
              >
                삭제
              </button>
            </div>
          </section>
        )}

        <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
          <h2 className="mb-[18px] text-[17px] font-bold tracking-tight text-ink">기본 정보</h2>

          <div className="grid gap-4">
            <div>
              <label htmlFor="pf-title" className="mb-1.5 block text-[15px] font-semibold text-ink">
                공고 제목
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
                placeholder="예: 오버워치 2 로스터 메인탱커 영입"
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
              <div className="mb-2 text-[15px] font-semibold text-ink">카테고리</div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {([
                  { v: "PRO", t: "프로", d: "구단 정식 로스터 · 계약 조건 명시" },
                  { v: "AMATEUR", t: "아마추어", d: "클럽 · 대학 게임단 · 오픈 디비전" },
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
                label="게임"
                value={game}
                dirty={game !== "all"}
                onChange={(v) => {
                  setGame(v as "all" | GameTitle);
                  setPositions([]);
                  setTier("all");
                  setErrors((x) => ({ ...x, game: undefined }));
                  touched();
                }}
                options={[{ value: "all", label: "게임 선택" }, ...gameOptions.map((g) => ({ value: g, label: g }))]}
              />
              <Select
                tall
                id="pf-kind"
                label="모집 구분"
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
                  { value: "PLAYER", label: "선수" },
                  { value: "STAFF", label: "스태프 (감독 · 코치 등)" },
                ]}
              />
              <div id="pf-position" className="sm:col-span-2">
                <div className="mb-1.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">{isStaff ? "직무" : "포지션"}</span>
                  <span className="text-[13px] text-dim">여러 개 고를 수 있어요</span>
                </div>
                {!isStaff && game === "all" ? (
                  <button
                    type="button"
                    onClick={() => setWarnGame(true)}
                    className={`h-11 w-full rounded-control border bg-bg px-3 text-left text-[15px] text-dim ${
                      warnGame || errors.position ? "border-danger" : "border-hair"
                    }`}
                  >
                    게임을 고르면 포지션이 나와요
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
                          {p}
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
                  label="요구 경력"
                  value={career}
                  unsetValue=""
                  onChange={(v) => {
                    setCareer(v);
                    touched();
                  }}
                  options={CAREERS.map((c) => ({ value: c, label: c }))}
                />
              ) : (
                <Select
                  tall
                  id="pf-tier"
                  label="요구 티어"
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
                    { value: "all", label: "티어 무관" },
                    ...tiers.map((t) => ({ value: t, label: `${t} 이상` })),
                  ]}
                />
              )}
              <Select
                tall
                id="pf-type"
                label="고용형태"
                value={employmentType}
                unsetValue=""
                onChange={(v) => {
                  setEmploymentType(v);
                  setErrors((x) => ({ ...x, employmentDetail: undefined }));
                  touched();
                }}
                options={EMPLOYMENT_TYPES.map((t) => ({ value: t, label: t === "기타" ? "기타 (직접 입력)" : t }))}
              />
              <Select
                tall
                id="pf-region"
                label="지역"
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

            {employmentType === "기타" && (
              <div>
                <label htmlFor="pf-employmentDetail" className="mb-1.5 block text-[15px] font-semibold text-ink">
                  고용 형태 직접 입력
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
                  placeholder="예: 트라이아웃 후 정규 계약, 3개월 계약 후 연장 협의"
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
                    <span className="text-[13px] text-dim">카드에는 &quot;기타&quot; 로, 공고 상세에는 이 내용으로 보여요</span>
                  )}
                  <span className="tabular ml-auto text-[13px] text-dim">{employmentDetail.length} / 200</span>
                </div>
              </div>
            )}

            {warnGame && (
              <div className="flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
                <span className="tabular flex-none text-[13px] font-semibold text-danger">!</span>
                <span className="text-[13px] font-medium text-danger">게임을 먼저 선택해주세요</span>
              </div>
            )}

            <div>
              <div className="mb-2 text-[15px] font-semibold text-ink">마감일</div>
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
                  label="상시모집"
                  hint="마감일 없음"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
          <div className="mb-1.5 flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-[17px] font-bold tracking-tight text-ink">상세 설명</h2>
            <span className="text-[13px] text-dim">블록마다 문단 · 목록 · 이미지를 고를 수 있습니다</span>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5">
            {blocks.map((b) => (
              <div key={b.id} className="rounded-control border border-hair bg-bg p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2.5">
                  <input
                    value={b.heading}
                    onChange={(e) => patchBlock(b.id, { heading: e.target.value })}
                    placeholder="소제목 (예: 이런 선수를 찾습니다)"
                    className="h-[38px] min-w-[180px] flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] font-semibold text-ink"
                  />
                  <div className="flex gap-1 rounded-control bg-surface-2 p-[3px]">
                    {([
                      { k: "text", label: "문단" },
                      { k: "list", label: "목록" },
                      { k: "image", label: "이미지" },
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
                    삭제
                  </button>
                </div>

                {b.kind === "text" && (
                  // 글 편집기 — 줄바꿈 · 굵게 · 목록 · 색 · 링크 (#111). 5000자는 보이는 글자
                  <RichTextEditor
                    value={b.body}
                    onChange={(html) => patchBlock(b.id, { body: html })}
                    maxLength={5000}
                    placeholder="문단으로 설명을 적어주세요."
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
                          placeholder="항목을 적어주세요"
                          className="h-[38px] min-w-0 flex-1 rounded-control border border-hair bg-surface px-2.5 text-[15px] text-ink"
                        />
                        <button
                          type="button"
                          onClick={() => patchBlock(b.id, { items: b.items.filter((_, j) => j !== i) })}
                          className="h-[38px] w-[38px] flex-none rounded-control border border-hair text-base text-dim transition-colors hover:border-danger hover:text-danger"
                          aria-label="항목 삭제"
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
                      + 항목 추가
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
                          이미지를 끌어다 놓거나 클릭해서 선택 — 전형 일정표, 로스터 사진 등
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
                      placeholder="이미지 설명 (선택) — 예: 2026 시즌 전형 일정표"
                      className="h-[38px] rounded-control border border-hair bg-surface px-2.5 text-[15px] text-ink"
                    />
                    <p className="m-0 text-[13px] leading-snug text-dim">
                      권장 가로 1200px 이상 · JPG·PNG. 업로드는 서버 연동 후 활성화됩니다.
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
              + 블록 추가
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
          <h2 className="mb-1.5 text-[17px] font-bold tracking-tight text-ink">지원 문의 채널</h2>
          <p className="mb-4 text-[13px] leading-relaxed text-dim">
            선수가 직접 연락할 채널을 남겨주세요.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {([
              { id: "pf-discord", label: "디스코드", value: discord, set: setDiscord, ph: "예: t1-ow-scout#4417" },
              { id: "pf-email", label: "이메일", value: email, set: setEmail, ph: "예: scout.ow@t1.gg" },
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
              {deleted ? "공고를 삭제했어요" : isEdit ? "변경사항을 저장했어요" : "공고를 등록했어요"}
            </div>
            <p className="mt-1 text-[13px] text-accent">{deleted ? "구단 관리로 이동해요." : isEdit ? (managed ? "대신 올리기로 돌아가요." : "공고 상세로 돌아가요.") : managed ? "대신 올리기로 이동해요." : "공고 상세로 이동해요."}</p>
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
            {isEdit ? "변경사항 저장" : "공고 등록"}
          </button>
          {isEdit ? (
            <button
              type="button"
              onClick={() => apply(saved)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              변경 취소
            </button>
          ) : managed ? null : (
            <button
              type="button"
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            >
              임시 저장
            </button>
          )}
          {!managed && (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              지원자 화면 미리보기
            </button>
          )}
          <Link href={managed ? backHref : isEdit ? "/me/org" : "/postings"} className="ml-auto text-[13px] font-semibold text-dim">
            {managed ? "대신 올리기로" : isEdit ? "구단 관리로" : "취소"}
          </Link>
        </div>
      </div>

      <aside className="grid min-w-0 grid-cols-1 gap-3 lg:sticky lg:top-[88px]">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[17px] font-bold text-ink">미리보기</h2>
          <span className="text-[13px] text-dim">목록에 이렇게 보입니다</span>
        </div>

        <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
          <div className="flex gap-3.5">
            <span className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[13px] font-semibold text-dim">
              {orgName.slice(0, 3).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-1.5">
                <strong className={`truncate text-[17px] font-bold ${title.trim() ? "text-ink" : "text-dim"}`}>
                  {title.trim() || "공고 제목이 여기에 표시됩니다"}
                </strong>
                <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                  인증
                </span>
              </div>
              <div className="mb-2 text-[15px] text-dim">{orgName}</div>
              <div className="flex flex-wrap gap-1.5">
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
            <div className="flex flex-none flex-col items-end gap-2 text-right">
              <span
                className={`inline-flex items-center rounded-badge px-2.5 py-1 text-[13px] font-semibold ${
                  dday.tone === "urgent" ? "bg-danger-soft text-danger" : "border border-hair bg-surface-2 text-dim"
                }`}
              >
                {dday.label}
              </span>
              <span className="tabular text-[13px] text-dim max-sm:hidden">{always ? "#OPEN" : `${deadline} 마감`}</span>
            </div>
          </div>
        </div>

        <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
          <div className="mb-2.5 text-[15px] font-bold text-ink">작성 체크리스트</div>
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

      {/* 지원자 화면 미리보기 (#113) — 화면을 덮는 창. 안의 링크는 눌러도 이동하지 않아요 (쓰던 내용을 잃지 않게) */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal
          aria-label="지원자 화면 미리보기"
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
