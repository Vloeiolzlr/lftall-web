"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { localePath, type Locale } from "@/i18n/config";
import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, applyBoardPost, cancelBoardApply, closeBoardPost, createBoardPost, updateBoardPost, USE_MOCK } from "@/lib/api";
import {
  avgTier,
  BOARD_KIND,
  BOARD_MAX_DAYS,
  BoardForm,
  BoardGame,
  BoardGameData,
  BoardKind,
  BoardPosition,
  BoardPost,
  BoardViewer,
  boardWhen,
  boardWhenText,
  dayDiff,
  fromIso,
  isoOf,
  OW_BOARD,
  relDay,
  RosterMember,
  shortDate,
  startOfToday,
  tierScore,
} from "@/lib/clan-board";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { TimePicker } from "@/components/ui/TimePicker";
import { DOW_BY, MONTHS_EN } from "@/components/ui/DatePicker";
import { shortDateLabel } from "@/components/ui/QuickDatePicker";
import { LinkText } from "@/components/LinkText";

type KindFilter = "ALL" | BoardKind;
const KINDS: KindFilter[] = ["ALL", "MATCH", "MERC_WANTED", "MERC_OFFER"];
/** 지금 보고 있는 게임의 설정 — 명단 상자 · 신청창까지 같은 값을 씁니다 */
const CfgCtx = createContext<BoardGame>(OW_BOARD);
const EASE = "cubic-bezier(0.4,0,0.2,1)";
/** 서버 에러 문구 그대로 (디스코드 미연결 · 리그 다름 · 글 수 제한 등) */
const errText = (e: unknown, fallback: string) => (e instanceof ApiError && e.message ? e.message : fallback);
const p2 = (n: number) => String(n).padStart(2, "0");
/** 화면 언어 도구 — 글 종류 · 짧은 포지션 · 일시 · 경기 방식 줄 (서버 값은 한국어 그대로) */
function useBoardText() {
  const t = useTranslations("board");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const cfg = useContext(CfgCtx);
  const ko = locale === "ko";
  return {
    t,
    L,
    locale,
    kind: (k: BoardKind) => ({ label: t(`kind.${k}.label`), cta: t(`kind.${k}.cta`), sub: t(`kind.${k}.sub`), cls: BOARD_KIND[k].cls }),
    short: (pos: string) => (ko ? cfg.posShort[pos] : t.has(`posShort.${pos}`) ? t(`posShort.${pos}`) : L(pos)),
    when: (x: BoardPost) => (ko ? x.when : x.startsAt ? boardWhen(x.startsAt, undefined, "en") : boardWhenText(x.when)),
    meta: (s: string) => (ko ? s : s.split(" · ").map((p) => L(p)).join(" · ")),
    tier: (s: string) => (ko ? s : L(s)),
  };
}

const lbl = "mb-1.5 block text-[13px] font-semibold text-dim";
const field =
  "w-full rounded-control border bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const primary =
  "inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const ghost =
  "inline-flex h-[46px] items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";

function Chip({ on, onClick, children, size = "md", tone = "accent" }: { on: boolean; onClick: () => void; children: ReactNode; size?: "sm" | "md" | "lg"; tone?: "accent" }) {
  const h = size === "sm" ? "h-8 px-3 text-[13px] font-semibold" : size === "lg" ? "h-[38px] px-3.5 text-[15px] font-semibold" : "h-9 px-3 text-[15px] font-bold";
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`tabular inline-flex items-center rounded-control border transition-[border-color,background-color,color] duration-200 ease-lfall ${h} ${
        on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
      }`}
      data-tone={tone}
    >
      {children}
    </button>
  );
}

/** 명단 + 평균 티어 */
function RosterBox({ title, roster, footer }: { title: string; roster: RosterMember[]; footer?: ReactNode }) {
  const cfg = useContext(CfgCtx);
  const bt = useBoardText();
  return (
    <div className="grid gap-2 rounded-control border border-hair bg-bg px-3 py-2.5">
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span className="text-[13px] font-bold text-ink">{title}</span>
        <span className="tabular ml-auto text-[13px] text-dim">
          {bt.t("avg")} <strong className="font-extrabold text-ink">{bt.tier(avgTier(roster, cfg))}</strong>
        </span>
      </div>
      <div className="grid gap-1">
        {roster.map(([name, pos, tier]) => {
          return (
            <div key={name} className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2 text-[13px]">
              <span className="justify-self-start rounded-badge bg-surface-2 px-1.5 py-px font-bold text-dim">{bt.short(pos)}</span>
              <span className="truncate font-semibold text-ink">{name}</span>
              <span className="tabular font-bold text-ink">{bt.tier(tier)}</span>
            </div>
          );
        })}
      </div>
      {footer}
    </div>
  );
}

/** 게임 전환 — 게임마다 게시판을 따로 띄워 두고 숨겨서, 오가도 보낸 신청 · 올린 글이 남습니다 */
export function ClanBoard({ boards }: { boards: BoardGameData[] }) {
  const t = useTranslations("board");
  const L = useLabel();
  const [game, setGame] = useState(boards[0].cfg.game);
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(boards.map((b) => [b.cfg.game, b.posts.length])));
  const bar = (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[13px] font-bold text-dim">{t("game")}</span>
      {boards.map((b) => {
        const on = game === b.cfg.game;
        return (
          <button
            key={b.cfg.game}
            type="button"
            aria-pressed={on}
            onClick={() => !on && setGame(b.cfg.game)}
            className={`inline-flex h-10 items-center gap-2 rounded-control border py-0 pl-1.5 pr-3 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
              on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair text-ink"
            }`}
            style={on ? undefined : { background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
          >
            <span
              className="block h-7 w-7 flex-none rounded-md border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat"
              style={{ backgroundImage: `url(${b.cfg.logo})` }}
            />
            {L(b.cfg.game)}
            <span className="tabular text-[13px] font-bold opacity-80">{counts[b.cfg.game]}</span>
          </button>
        );
      })}
    </div>
  );
  return (
    <>
      {boards.map((b) => (
        <div key={b.cfg.game} hidden={b.cfg.game !== game}>
          <CfgCtx.Provider value={b.cfg}>
            <GameBoard
              initial={b.posts}
              viewer={b.viewer}
              gameBar={bar}
              onCount={(n) => setCounts((c) => (c[b.cfg.game] === n ? c : { ...c, [b.cfg.game]: n }))}
            />
          </CfgCtx.Provider>
        </div>
      ))}
    </>
  );
}

function GameBoard({ initial, viewer, gameBar, onCount }: { initial: BoardPost[]; viewer: BoardViewer; gameBar: ReactNode; onCount: (n: number) => void }) {
  const cfg = useContext(CfgCtx);
  const bt = useBoardText();
  const { t, L } = bt;
  const tp = useTranslations("datePicker");
  const isClan = !!viewer.clan;
  const myRoster = viewer.clan?.roster ?? [];
  const myLeague = isClan ? viewer.clan!.league : cfg.tierLeague[viewer.bestTier.split(" ")[0]];

  const [posts, setPosts] = useState(initial);
  useEffect(() => onCount(posts.length), [posts.length, onCount]);
  const [kind, setKind] = useState<KindFilter>("ALL");
  const [league, setLeague] = useState("ALL");
  const [pos, setPos] = useState<"ALL" | BoardPosition>("ALL");
  const [filterOpen, setFilterOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [applied, setApplied] = useState<Record<string, true>>({});
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();
  const say = (msg: string) => {
    clearTimeout(toastT.current);
    setToast(msg);
    toastT.current = setTimeout(() => setToast(null), 2600);
  };
  useEffect(() => () => clearTimeout(toastT.current), []);

  const base = useMemo(() => posts.filter((x) => (league === "ALL" || x.league === league) && (pos === "ALL" || x.needs.includes(pos))), [posts, league, pos]);
  const list = useMemo(() => base.filter((x) => kind === "ALL" || x.kind === kind).sort((a, b) => a.hoursLeft - b.hoursLeft), [base, kind]);
  const refilter = <T,>(set: (v: T) => void, v: T) => {
    set(v);
    setTick((t) => t + 1);
  };

  /* ── 신청창 ── */
  const [applyId, setApplyId] = useState<string | null>(null);
  const [aPos, setAPos] = useState<BoardPosition | null>(null);
  const [aMsg, setAMsg] = useState("");
  const [aTried, setATried] = useState(false);
  const [busy, setBusy] = useState(false);
  const target = posts.find((x) => x.id === applyId);

  const openApply = (x: BoardPost) => {
    const opts = [...new Set(x.needs)];
    setApplyId(x.id);
    setAPos(x.kind === "MERC_WANTED" && opts.length === 1 ? opts[0] : null);
    setAMsg("");
    setATried(false);
  };
  const submitApply = async () => {
    if (!target || busy) return;
    if (target.kind === "MERC_WANTED" && !aPos) {
      setATried(true);
      return;
    }
    setBusy(true);
    try {
      await applyBoardPost(null, target.id, { position: aPos ?? undefined, message: aMsg.trim() });
      setApplied((a) => ({ ...a, [target.id]: true }));
      setApplyId(null);
      say(target.kind === "MERC_OFFER" ? t("toast.offered", { name: target.author }) : t("toast.applied", { name: target.author }));
    } catch (e) {
      say(errText(e, t("err.send")));
    } finally {
      setBusy(false);
    }
  };
  const cancelApply = async (x: BoardPost) => {
    try {
      await cancelBoardApply(null, x.id);
      setApplied((a) => {
        const n = { ...a };
        delete n[x.id];
        return n;
      });
      say(t("toast.canceled"));
    } catch (e) {
      say(errText(e, t("err.cancel")));
    }
  };

  /* ── 글쓰기 ── */
  const today = startOfToday();
  const todayIso = isoOf(today);
  const addDays = (n: number) => isoOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
  const maxIso = addDays(BOARD_MAX_DAYS);

  const [writeOpen, setWriteOpen] = useState(false);
  const [wKind, setWKind] = useState<BoardKind>(isClan ? "MATCH" : "MERC_OFFER");
  const [wTitle, setWTitle] = useState("");
  const [wPos, setWPos] = useState<BoardPosition[]>([]);
  const [wDate, setWDate] = useState(todayIso);
  const [calOpen, setCalOpen] = useState(false);
  const [calOffset, setCalOffset] = useState(0);
  const [wTime, setWTime] = useState("21:00");
  const [wFmt, setWFmt] = useState(cfg.formats[0]);
  const [wBody, setWBody] = useState("");
  const [wRoster, setWRoster] = useState<string[]>(myRoster.slice(0, 6).map((m) => m[0]));
  const [wMin, setWMin] = useState(cfg.minTiers[2]);
  const [tried, setTried] = useState(false);
  const wK: BoardKind = isClan ? wKind : "MERC_OFFER";

  // 수정 중인 글 — 종류는 잠그고 같은 창을 채워서 엽니다
  const [editId, setEditId] = useState<string | null>(null);
  const openEdit = (x: BoardPost) => {
    setEditId(x.id);
    setWriteOpen(true);
    setTried(false);
    setCalOpen(false);
    setWKind(x.kind);
    setWTitle(x.title);
    setWPos([...x.needs]);
    setWBody(x.body === "—" ? "" : x.body);
    if (x.roster) setWRoster(x.roster.map((m) => m[0]));
    if (x.minTier) setWMin(x.minTier);
    // 서버 글이면 경기 시각 · 방식도 채워요
    if (x.startsAt) {
      const d = new Date(x.startsAt);
      setWDate(isoOf(d));
      setWTime(`${p2(d.getHours())}:${p2(d.getMinutes())}`);
    }
    const f = x.meta.split(" · ")[0];
    if (cfg.formats.includes(f)) setWFmt(f);
  };

  const openWrite = () => {
    setEditId(null);
    setWriteOpen(true);
    setTried(false);
    setWKind(isClan ? "MATCH" : "MERC_OFFER");
    setWTitle("");
    setWPos([]);
    setWBody("");
    setWDate(todayIso);
    setCalOpen(false);
  };

  const now = new Date();
  const startH = dayDiff(wDate, today) * 24 + Number(wTime.slice(0, 2)) + Number(wTime.slice(3, 5)) / 60 - (now.getHours() + now.getMinutes() / 60);
  const titleOk = wTitle.trim().length >= 4;
  const posOk = wK === "MATCH" || wPos.length > 0;
  const timeOk = startH > 0;
  const rosterOk = wK === "MATCH" ? wRoster.length >= 5 : wK === "MERC_WANTED" ? wRoster.length >= 1 : true;
  const wErrorText = !titleOk
    ? t("err.title")
    : !posOk
      ? t("err.pos")
      : !rosterOk
        ? wK === "MATCH"
          ? t("err.rosterMatch")
          : t("err.rosterMerc")
        : !timeOk
          ? t("err.past")
          : null;
  const pickedRoster = myRoster.filter((m) => wRoster.includes(m[0]));

  const submitWrite = async () => {
    if (wErrorText) {
      setTried(true);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const dd = dayDiff(wDate, today);
      const myTier = wK === "MERC_OFFER" && wPos[0] ? viewer.tiers[wPos[0]] : undefined;
      const post: BoardPost = {
        id: "",
        kind: wK,
        league: myLeague,
        title: wTitle.trim(),
        when: `${dd <= 1 ? relDay(wDate) : shortDate(wDate)} ${wTime}`,
        startsAt: new Date(`${wDate}T${wTime}`).toISOString(),
        hoursLeft: Math.max(1, Math.round(startH)),
        meta: wK === "MERC_OFFER" ? "" : `${wFmt} · ${wK === "MATCH" ? "상대 구함" : "매치"}`,
        needs: wK === "MATCH" ? [] : wPos,
        body: wBody.trim() || "—",
        author: isClan ? viewer.clan!.name : viewer.name,
        tag: isClan ? viewer.clan!.tag : "",
        authorMeta: isClan ? viewer.clan!.rank : "선수",
        roster: wK !== "MERC_OFFER" ? pickedRoster : undefined,
        minTier: wK === "MERC_WANTED" ? wMin : undefined,
        mercTier: myTier && wPos[0] ? [wPos[0], myTier] : undefined,
        mine: true,
      };
      // 서버 요청 — 화면 문구(when · meta · authorMeta)는 빼고 원본 값만, 시각은 UTC ISO
      const form: BoardForm = {
        game: cfg.code,
        kind: wK,
        title: post.title,
        needs: post.needs,
        startsAt: new Date(`${wDate}T${wTime}`).toISOString(),
        format: wFmt,
        body: wBody.trim(),
        roster: post.roster,
        minTier: post.minTier && post.minTier !== "상관없음" ? post.minTier : undefined,
      };
      if (editId) {
        await updateBoardPost(null, editId, form);
        setPosts((xs) => xs.map((y) => (y.id === editId ? { ...post, id: editId } : y)));
        setWriteOpen(false);
        setEditId(null);
        setTick((t) => t + 1);
        say(t("toast.edited"));
        return;
      }
      const { id } = await createBoardPost(null, form);
      setPosts((xs) => [{ ...post, id }, ...xs]);
      setWriteOpen(false);
      setKind("ALL");
      setTick((t) => t + 1);
      say(t("toast.posted"));
    } catch (e) {
      say(errText(e, t("err.post")));
    } finally {
      setBusy(false);
    }
  };

  // 달력
  const calBase = new Date(today.getFullYear(), today.getMonth() + calOffset, 1);
  const cy = calBase.getFullYear();
  const cm = calBase.getMonth();
  const lead = calBase.getDay();
  const last = new Date(cy, cm + 1, 0).getDate();
  const cells = Math.ceil((lead + last) / 7) * 7;
  const maxD = fromIso(maxIso);
  const lastOffset = (maxD.getFullYear() - today.getFullYear()) * 12 + maxD.getMonth() - today.getMonth();
  const sat = (6 - today.getDay() + 7) % 7 || 7;
  const quick: [string, string][] = [
    [t("today"), addDays(0)],
    [t("tomorrow"), addDays(1)],
    [t("thisSat"), addDays(sat)],
  ];
  const isQuick = quick.some(([, v]) => v === wDate);
  const toggleCal = () => {
    const d = fromIso(wDate);
    setCalOffset((d.getFullYear() - today.getFullYear()) * 12 + d.getMonth() - today.getMonth());
    setCalOpen((o) => !o);
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto flex w-full max-w-[1280px] flex-wrap items-end gap-4 px-4 pb-[26px] pt-6 sm:px-6 sm:pt-8">
          <div className="min-w-[260px] flex-1">
            <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{t("title")}</h1>
            <p className="mt-2 text-[15px] text-dim [text-wrap:pretty]">{t("desc")}</p>
          </div>
          {viewer.readOnly === "login" ? (
            <Link href={`/login?next=${encodeURIComponent(localePath("/clans/board", bt.locale))}`} className={primary} style={primaryShadow}>
              {t("loginToWrite")}
            </Link>
          ) : viewer.readOnly ? (
            <span className="max-w-[320px] text-[13px] text-dim">{t(`readOnly.${viewer.readOnly}`)}</span>
          ) : (
            <button type="button" onClick={openWrite} className={primary} style={primaryShadow}>
              {t("write")}
            </button>
          )}
        </div>
      </section>

      <main className="mx-auto grid w-full max-w-[1280px] content-start gap-4 px-4 pb-24 pt-5 sm:px-6">
        {/* 필터 */}
        <div className="grid content-start gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {gameBar}
            <span className="ml-1.5 text-[13px] text-dim">
              {isClan ? t("ourTeam", { game: L(cfg.game) }) : ""}
              {t(`hint.${cfg.code}`)}
            </span>
          </div>
          <div className="grid max-w-full grid-cols-2 items-center gap-1 self-start rounded-control border border-hair bg-surface p-1 sm:flex sm:flex-wrap sm:justify-self-start">
            {KINDS.map((v) => {
              const on = kind === v;
              const label = v === "ALL" ? t("all") : t(`kind.${v}.label`);
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={on}
                  onClick={() => !on && refilter(setKind, v)}
                  className={`inline-flex h-9 min-w-0 flex-none sm:min-w-[112px] items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3.5 text-[15px] font-bold transition-[background-color,color,box-shadow] duration-200 ease-lfall hover:text-ink ${
                    on ? "bg-bg text-ink shadow-card dark:shadow-card-dark" : "text-dim"
                  }`}
                >
                  {label}
                  <span className="tabular text-[13px] font-bold opacity-80">{base.filter((x) => v === "ALL" || x.kind === v).length}</span>
                </button>
              );
            })}
          </div>
          {/* 640px 미만은 리그 · 포지션 칩을 「필터」 버튼 뒤로 접습니다 */}
          <div className="flex items-center gap-2 sm:hidden">
            <button
              type="button"
              aria-expanded={filterOpen}
              onClick={() => setFilterOpen((o) => !o)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-control border px-3.5 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                filterOpen || league !== "ALL" || pos !== "ALL" ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
              }`}
            >
              {t("filter")}
              {(league !== "ALL" ? 1 : 0) + (pos !== "ALL" ? 1 : 0) > 0 && (
                <span className="tabular text-[13px]">{(league !== "ALL" ? 1 : 0) + (pos !== "ALL" ? 1 : 0)}</span>
              )}
            </button>
            <span className="tabular ml-auto text-[13px] text-dim">{t("count", { n: list.length })}</span>
          </div>
          <div className={`${filterOpen ? "flex" : "hidden"} flex-wrap items-center gap-1.5 sm:flex`}>
            <span className="mr-1 text-[13px] font-semibold text-dim">{t("league")}</span>
            {[["ALL", t("all")], ...cfg.leagues.map((l) => [l, L(l)])].map(([v, label]) => (
              <Chip key={v} size="sm" on={league === v} onClick={() => league !== v && refilter(setLeague, v)}>
                {label}
              </Chip>
            ))}
            <span className="ml-3 mr-1 text-[13px] font-semibold text-dim">{t("position")}</span>
            {([["ALL", t("all")], ...cfg.positions.map((x) => [x, L(x)])] as ["ALL" | BoardPosition, string][]).map(([v, label]) => (
              <Chip key={v} size="sm" on={pos === v} onClick={() => pos !== v && refilter(setPos, v)}>
                {label}
              </Chip>
            ))}
            <span className="tabular ml-auto text-[13px] text-dim">{L(cfg.game)} · {cfg.server} · {t("count", { n: list.length })}</span>
          </div>
        </div>

        {/* 목록 */}
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr))]">
          {list.map((x, i) => {
            const k = bt.kind(x.kind);
            const mine = !!x.mine || x.author === (isClan ? viewer.clan!.name : viewer.name);
            const soon = x.hoursLeft <= 3;
            const sent = !!applied[x.id];
            // 상대 구함·용병 지원은 클랜만 · 용병 구함은 선수(용병)만 / 상대 구함은 같은 리그끼리만 (클랜대전과 같은 규칙)
            const allowed = x.kind === "MERC_WANTED" ? !isClan : isClan;
            const reach = x.kind !== "MATCH" || x.league === myLeague || !!x.promo;
            // 작성자 화면 — 서버가 준 href, 목업은 예전 주소
            const authorHref = x.href ?? (USE_MOCK ? (x.tag ? `/clans/${x.tag.toLowerCase()}` : `/players/${x.author}`) : null);
            const needs = Object.entries(x.needs.reduce<Record<string, number>>((a, n) => ((a[n] = (a[n] || 0) + 1), a), {}));
            return (
              <article
                key={`${x.id}-${tick}`}
                className={`flex flex-col gap-3 rounded-card border bg-surface p-4 transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill ${
                  mine ? "border-accent-fill" : "border-hair"
                }`}
                style={{ animation: `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`, animationDelay: `${Math.min(i, 8) * 30}ms` }}
              >
                <div className="flex items-center gap-2">
                  <span className={`rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${k.cls}`}>{k.label}</span>
                  <span className="rounded-badge border border-hair px-[7px] py-px text-[13px] font-bold text-dim">
                    {x.kind === "MERC_OFFER" ? L(x.league) : t("leagueOf", { league: L(x.league) })}
                  </span>
                  {mine && <span className="text-[13px] font-bold text-accent">{t("mine")}</span>}
                  <span className={`tabular ml-auto rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${soon ? "bg-danger-soft text-danger" : "bg-surface-2 text-dim"}`}>
                    {x.hoursLeft < 1 ? t("soon") : x.hoursLeft < 24 ? t("inHours", { n: x.hoursLeft }) : t("inDays", { n: Math.floor(x.hoursLeft / 24) })}
                  </span>
                </div>
                <div>
                  <h2 className="text-[17px] font-extrabold leading-[1.4] tracking-[-0.01em] text-ink [overflow-wrap:anywhere] [text-wrap:pretty]">{x.title}</h2>
                  <div className="tabular mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[13px] text-dim">
                    <span className="font-bold text-ink">{bt.when(x)}</span>
                    {x.meta && <span>{bt.meta(x.meta)}</span>}
                  </div>
                </div>

                {needs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 text-[13px] font-semibold text-dim">{x.kind === "MERC_OFFER" ? t("canPlay") : t("needPos")}</span>
                    {needs.map(([n, c]) => (
                      <span
                        key={n}
                        className={`inline-flex h-7 items-center gap-1 rounded-control border px-2.5 text-[13px] font-bold ${
                          pos === n ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
                        }`}
                      >
                        {L(n)}
                        {c > 1 && <span className="tabular font-extrabold">× {c}</span>}
                      </span>
                    ))}
                  </div>
                )}

                {x.mercTier && (
                  <div className="flex flex-wrap items-center gap-2 rounded-control border border-hair bg-bg px-3 py-2.5">
                    <span className="text-[13px] font-bold text-ink">{t("mercTier")}</span>
                    <span className="rounded-badge bg-surface-2 px-1.5 py-px text-[13px] font-bold text-dim">{bt.short(x.mercTier[0])}</span>
                    <strong className="tabular text-[17px] font-extrabold text-ink">{bt.tier(x.mercTier[1])}</strong>
                    <span className="ml-auto text-[13px] text-dim">{t("byProfile")}</span>
                  </div>
                )}

                {x.roster && x.roster.length > 0 && (
                  <RosterBox
                    title={x.kind === "MATCH" ? t("expectedRoster") : t("currentRoster", { n: x.roster.length, slots: x.needs.length })}
                    roster={x.roster}
                    footer={
                      x.minTier && x.minTier !== "상관없음" ? (
                        <div className="tabular flex items-center gap-1.5 border-t border-dashed border-hair pt-2 text-[13px] text-dim">
                          {t("wantTier")} <strong className="font-extrabold text-accent">{t("tierUp", { tier: bt.tier(x.minTier) })}</strong>
                        </div>
                      ) : undefined
                    }
                  />
                )}

                <p className="min-w-0 whitespace-pre-line text-[15px] leading-relaxed text-ink [overflow-wrap:anywhere]">
                  <LinkText text={x.body} />
                </p>

                <div className="mt-auto flex items-center gap-2.5 border-t border-hair pt-3">
                  <span
                    className={`block h-8 w-8 flex-none border border-hair bg-white bg-[length:72%] bg-center bg-no-repeat ${x.tag ? "rounded-control" : "rounded-full"}`}
                    style={{ backgroundImage: `url(${cfg.logo})` }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-1.5">
                      {x.tag && <span className="tabular flex-none text-[13px] font-extrabold tracking-[.04em] text-dim">[{x.tag}]</span>}
                      {authorHref ? (
                        <Link href={authorHref} className="truncate text-[15px] font-bold text-ink hover:text-accent">
                          {x.author}
                        </Link>
                      ) : (
                        <span className="truncate text-[15px] font-bold text-ink">{x.author}</span>
                      )}
                    </span>
                    <span className="tabular block text-[13px] text-dim">{bt.tier(x.authorMeta)}</span>
                  </span>
                  {viewer.readOnly === "login" && !mine && (
                    <Link
                      href={`/login?next=${encodeURIComponent(localePath("/clans/board", bt.locale))}`}
                      className="inline-flex h-9 flex-none items-center rounded-control border border-hair px-3.5 text-[13px] font-extrabold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                    >
                      {t("loginTo", { cta: k.cta })}
                    </Link>
                  )}
                  {!viewer.readOnly && !mine && allowed && reach && !sent && (
                    <button
                      type="button"
                      onClick={() => openApply(x)}
                      className="inline-flex h-9 flex-none items-center rounded-control bg-accent-fill px-3.5 text-[13px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                    >
                      {x.kind === "MATCH" && x.promo ? t("promoApply") : k.cta}
                    </button>
                  )}
                  {sent && (
                    <span className="inline-flex flex-none items-center gap-2">
                      <span className="rounded-badge bg-accent-soft px-2 py-[3px] text-[13px] font-extrabold text-accent">{t("waiting")}</span>
                      <button type="button" onClick={() => cancelApply(x)} className="text-[13px] font-bold text-dim hover:text-danger">
                        {t("cancel")}
                      </button>
                    </span>
                  )}
                  {mine && (
                    <span className="flex flex-none gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(x)}
                        className="inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink hover:border-accent-fill"
                      >
                        {t("edit")}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await closeBoardPost(null, x.id);
                            setPosts((xs) => xs.filter((y) => y.id !== x.id));
                            setTick((t) => t + 1);
                            say(t("toast.closed"));
                          } catch (e) {
                            say(errText(e, t("err.close")));
                          }
                        }}
                        className="inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink hover:border-accent-fill"
                      >
                        {t("closePost")}
                      </button>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {list.length === 0 && (
          <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
            <div className="text-[17px] font-extrabold text-ink">{t("empty")}</div>
            <p className="mt-1.5 text-[15px] text-dim">{t("emptyNote")}</p>
          </div>
        )}

        <div className="grid gap-1 rounded-control bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink">
          <strong className="text-[15px] font-extrabold">{t("rules.title")}</strong>
          <span>{t.rich("rules.r1", { b: (c) => <strong>{c}</strong> })}</span>
          <span>{t("rules.r2")}</span>
          <span>{t.rich("rules.r3", { b: (c) => <strong>{c}</strong> })}</span>
          <span>
            {t.rich("rules.r4", {
              link: (c) => (
                <Link href="/postings" className="font-bold text-accent">
                  {c}
                </Link>
              ),
            })}
          </span>
          <span>{t.rich("rules.r5", { b: (c) => <strong>{c}</strong> })}</span>
        </div>
      </main>

      {/* ── 신청창 ── */}
      {target && (
        <ApplyModal
          post={target}
          viewer={viewer}
          myRoster={pickedRoster.slice(0, 4)}
          aPos={aPos}
          setAPos={(p) => {
            setAPos(p);
            setATried(false);
          }}
          aMsg={aMsg}
          setAMsg={setAMsg}
          error={aTried && target.kind === "MERC_WANTED" && !aPos}
          busy={busy}
          onSubmit={submitApply}
          onClose={() => setApplyId(null)}
        />
      )}

      {/* ── 글쓰기 ── */}
      {writeOpen && (
        <Dialog onClose={() => setWriteOpen(false)} maxWidth={560} label={t("write")}>
          <h2 className="text-[17px] font-extrabold text-ink">{editId ? t("w.editTitle") : t("write")}</h2>
          {editId && (
            <p className="mt-1.5 text-[13px] text-dim">{t("w.editNote")}</p>
          )}

          <span className={`${lbl} mt-4`}>{t("w.kind")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(BOARD_KIND) as BoardKind[]).map((v) => {
              const on = wK === v;
              const locked = !isClan && v !== "MERC_OFFER";
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={on}
                  disabled={locked || (!!editId && v !== wK)}
                  onClick={() => {
                    setWKind(v);
                    setWPos([]);
                  }}
                  className={`grid gap-0.5 rounded-control border px-3 py-2.5 text-left transition-[border-color,background-color] duration-200 ease-lfall disabled:cursor-not-allowed disabled:opacity-45 ${
                    on ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface"
                  }`}
                >
                  <span className={`text-[15px] font-extrabold ${on ? "text-accent" : "text-ink"}`}>{bt.kind(v).label}</span>
                  <span className="text-[13px] leading-snug text-dim">{bt.kind(v).sub}</span>
                </button>
              );
            })}
          </div>
          {!isClan && <p className="mt-1.5 text-[13px] text-dim">{t("w.clanOnly")}</p>}

          <label className="mt-3.5 block">
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">{t("w.title")}</span>
              <span className="tabular ml-auto text-[13px] text-dim">{wTitle.length} / 40</span>
            </span>
            <input
              value={wTitle}
              onChange={(e) => setWTitle(e.target.value.slice(0, 40))}
              placeholder={
                t(`w.titlePh.${wK}`)
              }
              className={`${field} h-11 ${tried && !titleOk ? "border-danger" : "border-hair"}`}
            />
          </label>

          <span className={`${lbl} mt-3.5`}>
            {t(`w.pos.${wK}`)}
          </span>
          <div className={`flex flex-wrap gap-1.5 ${wK === "MATCH" ? "opacity-40" : ""}`}>
            {cfg.positions.map((p) => {
              const n = wPos.filter((y) => y === p).length;
              return (
                <Chip
                  key={p}
                  size="lg"
                  on={n > 0}
                  onClick={() => {
                    if (wK === "MATCH") return;
                    if (wK === "MERC_OFFER") return setWPos(n ? [] : [p]);
                    setWPos((xs) => (n >= 2 ? xs.filter((y) => y !== p) : [...xs, p]));
                  }}
                >
                  {n > 1 ? t("w.posN", { pos: L(p), n }) : L(p)}
                </Chip>
              );
            })}
          </div>

          {wK === "MERC_OFFER" && (
            <div className="tabular mt-3 flex flex-wrap items-center gap-2 rounded-control border border-hair bg-surface px-3 py-2.5 text-[15px]">
              <span className="text-[13px] font-semibold text-dim">{t("w.myTier")}</span>
              <strong className="font-extrabold text-ink">{wPos[0] ? `${L(wPos[0])} · ${viewer.tiers[wPos[0]] ? bt.tier(viewer.tiers[wPos[0]]!) : t("w.noTier")}` : t("w.pickPos")}</strong>
              <Link href="/me/profile" className="ml-auto text-[13px] font-bold text-accent">
                {t("w.fixProfile")}
              </Link>
            </div>
          )}

          {(wK === "MATCH" || wK === "MERC_WANTED") && (
            <>
              <span className="mb-1.5 mt-3.5 flex items-baseline gap-2">
                <span className="text-[13px] font-semibold text-dim">{wK === "MATCH" ? t("w.rosterMatch") : t("w.rosterMerc")}</span>
                <span className="tabular ml-auto text-[13px] text-dim">
                  {t("w.rosterCount", { n: wRoster.length })} <strong className="text-ink">{bt.tier(avgTier(pickedRoster, cfg))}</strong>
                </span>
              </span>
              <div className="grid gap-1.5 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
                {myRoster.map(([name, p, tier]) => {
                  const on = wRoster.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => setWRoster((xs) => (on ? xs.filter((n) => n !== name) : [...xs, name]))}
                      className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 rounded-control border px-2.5 py-2 text-left transition-[border-color,background-color] duration-200 ease-lfall ${
                        on ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface"
                      }`}
                    >
                      <span
                        className={`row-span-2 flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border text-[13px] font-extrabold text-accent-fill-ink ${
                          on ? "border-accent-fill bg-accent-fill" : "border-hair bg-bg"
                        }`}
                      >
                        {on ? "✓" : ""}
                      </span>
                      <span className="truncate text-[15px] font-bold text-ink">{name}</span>
                      <span className="tabular text-[13px] text-dim">
                        {L(p)} · {bt.tier(tier)}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[13px] text-dim">{t("w.rosterNote")}</p>
            </>
          )}

          {wK === "MERC_WANTED" && (
            <>
              <span className={`${lbl} mt-3.5`}>{t("w.minTier")}</span>
              <div className="flex flex-wrap gap-1.5">
                {cfg.minTiers.map((mt) => (
                  <Chip key={mt} on={wMin === mt} onClick={() => setWMin(mt)}>
                    {bt.tier(mt)}
                  </Chip>
                ))}
              </div>
            </>
          )}

          <span className={`${lbl} mt-3.5`}>{t("w.date")}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {quick.map(([label, v]) => (
              <Chip
                key={label}
                on={wDate === v}
                onClick={() => {
                  setWDate(v);
                  setCalOpen(false);
                }}
              >
                {label}
              </Chip>
            ))}
            <button
              type="button"
              onClick={toggleCal}
              aria-expanded={calOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-control border px-3 text-[15px] font-bold transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
                calOpen || !isQuick ? "border-accent-fill" : "border-hair"
              } ${!isQuick ? "bg-accent-soft text-accent" : "bg-bg text-ink"}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none opacity-70">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M8 3v4M16 3v4M3 11h18" />
              </svg>
              <span className="tabular">{isQuick ? tp("otherDate") : shortDateLabel(wDate, bt.locale)}</span>
              {!isQuick && <span className="tabular ml-0.5 text-[13px] font-semibold text-dim">{tp("rel", { d: String(dayDiff(wDate, today)) })}</span>}
            </button>
          </div>

          {calOpen && (
            <div
              className="mt-2 w-full max-w-[312px] rounded-card border border-hair bg-bg p-3.5 shadow-[0_12px_28px_rgba(16,16,16,.12)]"
              style={{ animation: `lf-in-a .2s ${EASE} both` }}
            >
              <div className="mb-2.5 flex items-center gap-2">
                <button
                  type="button"
                  aria-label={tp("prevMonth")}
                  disabled={calOffset <= 0}
                  onClick={() => setCalOffset((o) => o - 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill disabled:opacity-35"
                >
                  ‹
                </button>
                <span className="tabular flex-1 text-center text-[15px] font-extrabold text-ink">
                  {tp("month", { y: cy, m: cm + 1, month: MONTHS_EN[cm] })}
                </span>
                <button
                  type="button"
                  aria-label={tp("nextMonth")}
                  disabled={calOffset >= lastOffset}
                  onClick={() => setCalOffset((o) => o + 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-control border border-hair text-[17px] text-ink hover:border-accent-fill disabled:opacity-35"
                >
                  ›
                </button>
              </div>
              <div className="mb-1 grid grid-cols-7 gap-0.5">
                {DOW_BY[bt.locale].map((d, i) => (
                  <span key={d} className={`text-center text-[13px] font-semibold ${i === 0 || i === 6 ? "text-accent" : "text-dim"}`}>
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {Array.from({ length: cells }, (_, i) => {
                  const n = i - lead + 1;
                  if (n < 1 || n > last) return <span key={i} />;
                  const v = isoOf(new Date(cy, cm, n));
                  const out = v < todayIso || v > maxIso;
                  const on = v === wDate;
                  const isToday = v === todayIso;
                  const dow = (lead + n - 1) % 7;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={out}
                      aria-pressed={on}
                      onClick={() => {
                        setWDate(v);
                        setCalOpen(false);
                      }}
                      className={`tabular h-9 rounded-control text-[15px] transition-[background-color,color] duration-150 ease-lfall disabled:cursor-default disabled:opacity-35 ${
                        on
                          ? "bg-accent-fill font-extrabold text-accent-fill-ink"
                          : `${isToday ? "font-extrabold shadow-[inset_0_0_0_1.5px_var(--accent-fill)]" : "font-medium"} ${
                              out ? "text-dim" : dow === 0 || dow === 6 ? "text-accent" : "text-ink"
                            } enabled:hover:bg-surface-2`
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
              <div className="tabular mt-3 flex items-center gap-2 border-t border-hair pt-2.5 text-[13px] text-dim">
                <span className="block h-2 w-2 flex-none rounded-full shadow-[inset_0_0_0_1.5px_var(--accent-fill)]" />
                {tp("today")}
                <span className="ml-auto">{tp("range", { from: "0", to: "14" })}</span>
              </div>
            </div>
          )}

          <span className={`${lbl} mt-3.5`}>{t("w.time")}</span>
          <TimePicker value={wTime} onChange={setWTime} />

          {wK !== "MERC_OFFER" && (
            <>
              <span className={`${lbl} mt-3.5`}>{t("w.format")}</span>
              <div className="flex flex-wrap gap-1.5">
                {cfg.formats.map((f) => (
                  <Chip key={f} on={wFmt === f} onClick={() => setWFmt(f)}>
                    {L(f)}
                  </Chip>
                ))}
              </div>
            </>
          )}

          <label className="mt-3.5 block">
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">{t("w.body")}</span>
              <span className="tabular ml-auto text-[13px] text-dim">{wBody.length} / 200</span>
            </span>
            <textarea
              value={wBody}
              onChange={(e) => setWBody(e.target.value.slice(0, 200))}
              rows={3}
              placeholder={wK === "MERC_OFFER" ? t(`ph.${cfg.code}.body`) : t("w.bodyPh")}
              className={`${field} block resize-y border-hair py-3 leading-relaxed`}
            />
          </label>
          {tried && wErrorText && <p className="mt-2 text-[13px] font-semibold text-danger">{wErrorText}</p>}

          <div className="tabular mt-3.5 flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] text-ink">
            <span className="flex-none rounded-badge border border-hair bg-bg px-[7px] font-bold">
              {isClan ? t("leagueOf", { league: L(myLeague) }) : L(myLeague)}
            </span>
            <span>{isClan ? t("w.leagueClan") : t("w.leaguePlayer", { tier: bt.tier(viewer.bestTier) })}</span>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={submitWrite} className={primary}>
              {busy ? (editId ? t("w.saving") : t("w.posting")) : editId ? t("w.save") : t("w.post")}
            </button>
            <button type="button" onClick={() => setWriteOpen(false)} className={ghost}>
              {t("cancel")}
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </>
  );
}

function ApplyModal({
  post,
  viewer,
  myRoster,
  aPos,
  setAPos,
  aMsg,
  setAMsg,
  error,
  busy,
  onSubmit,
  onClose,
}: {
  post: BoardPost;
  viewer: BoardViewer;
  myRoster: RosterMember[];
  aPos: BoardPosition | null;
  setAPos: (p: BoardPosition) => void;
  aMsg: string;
  setAMsg: (v: string) => void;
  error: boolean;
  busy: boolean;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const cfg = useContext(CfgCtx);
  const bt = useBoardText();
  const { t, L } = bt;
  const isClan = !!viewer.clan;
  const k = bt.kind(post.kind);
  const opts = [...new Set(post.needs)];
  const roster = post.kind !== "MERC_OFFER" ? post.roster : undefined;

  // 평균 변화 — 용병 구함에 선수가 신청: 상대 명단 + 나 / 용병 지원에 클랜이 제안: 우리 명단 4명 + 용병
  let impact: { label: string; tier: string; before: string; after: string; below: boolean } | null = null;
  if (post.kind === "MERC_WANTED" && roster) {
    const p = aPos ?? opts[0];
    const mine = viewer.tiers[p] ?? viewer.bestTier;
    impact = {
      label: t("a.myTier", { pos: L(p) }),
      tier: mine,
      before: avgTier(roster, cfg),
      after: avgTier([...roster, [viewer.name, p, mine]], cfg),
      below: !!post.minTier && post.minTier !== "상관없음" && tierScore(mine, cfg) < tierScore(post.minTier, cfg),
    };
  }
  if (post.kind === "MERC_OFFER" && post.mercTier) {
    const [p, mt] = post.mercTier;
    impact = { label: t("a.mercTier", { pos: L(p) }), tier: mt, before: avgTier(myRoster, cfg), after: avgTier([...myRoster, ["merc", p, mt]], cfg), below: false };
  }

  const title = t(`a.title.${post.kind}`);
  return (
    <Dialog onClose={onClose} maxWidth={520} label={title}>
      <h2 className="text-[17px] font-extrabold text-ink">{title}</h2>

      <div className="mt-3.5 grid gap-1.5 rounded-control border border-hair bg-surface px-3.5 py-3">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-bold ${k.cls}`}>{k.label}</span>
          <span className="min-w-0 truncate text-[15px] font-bold text-ink">{post.title}</span>
        </span>
        <span className="tabular text-[13px] text-dim">
          {[bt.when(post), bt.meta(post.meta), `${post.tag ? `[${post.tag}] ` : ""}${post.author}`].filter(Boolean).join(" · ")}
        </span>
      </div>
      {roster && roster.length > 0 && (
        <div className="mt-2">
          <RosterBox title={post.kind === "MATCH" ? t("a.theirExpected") : t("a.theirCurrent")} roster={roster} />
        </div>
      )}

      <span className={`${lbl} mt-4`}>{isClan ? t("a.byClan") : t("a.byPlayer")}</span>
      <div className="flex min-w-0 items-center gap-2.5 rounded-control border border-hair px-3 py-2.5">
        <span
          className={`block h-8 w-8 flex-none border border-hair bg-white bg-[length:72%] bg-center bg-no-repeat ${isClan ? "rounded-control" : "rounded-full"}`}
          style={{ backgroundImage: `url(${cfg.logo})` }}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold text-ink">{isClan ? `[${viewer.clan!.tag}] ${viewer.clan!.name}` : viewer.name}</span>
          <span className="tabular block text-[13px] text-dim">{isClan ? t("a.clanLink", { rank: bt.tier(viewer.clan!.rank) }) : t("a.playerLink")}</span>
        </span>
        <span className="flex-none text-[13px] text-dim">{t("a.sentWith")}</span>
      </div>

      {impact && (
        <div className="mt-3 grid gap-1.5 rounded-control bg-accent-soft px-3.5 py-3">
          <div className="tabular flex flex-wrap items-center gap-2 text-[15px] text-ink">
            <span className="text-[13px] font-bold text-dim">{impact.label}</span>
            <strong className="font-extrabold">{bt.tier(impact.tier)}</strong>
            <span className="ml-auto text-[13px] text-dim">{t("avg")}</span>
            <span className="font-bold">{bt.tier(impact.before)}</span>
            <span aria-hidden className="text-dim">
              →
            </span>
            <strong className="font-extrabold text-accent">{bt.tier(impact.after)}</strong>
          </div>
          {impact.below && (
            <span className="text-[13px] font-semibold text-danger">{t("a.below", { tier: bt.tier(post.minTier ?? "") })}</span>
          )}
        </div>
      )}

      {post.kind === "MERC_WANTED" && (
        <>
          <span className={`${lbl} mt-3.5`}>{t("a.whichPos")}</span>
          <div className="flex flex-wrap gap-1.5">
            {opts.map((o) => (
              <Chip key={o} size="lg" on={aPos === o} onClick={() => setAPos(o)}>
                {L(o)}
              </Chip>
            ))}
          </div>
        </>
      )}

      <label className="mt-3.5 block">
        <span className="mb-1.5 flex items-baseline gap-2">
          <span className="text-[13px] font-semibold text-dim">{t("a.msg")}</span>
          <span className="tabular ml-auto text-[13px] text-dim">{aMsg.length} / 150</span>
        </span>
        <textarea
          value={aMsg}
          onChange={(e) => setAMsg(e.target.value.slice(0, 150))}
          rows={3}
          placeholder={
            post.kind === "MERC_WANTED" ? t(`ph.${cfg.code}.merc`) : t(`a.msgPh.${post.kind}`)
          }
          className={`${field} block resize-y border-hair py-3 leading-relaxed`}
        />
      </label>

      <p className="mt-3.5 flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-[1.55] text-ink">
        <span aria-hidden className="block h-[18px] w-[18px] flex-none rounded-[5px] bg-white bg-[length:80%] bg-center bg-no-repeat" style={{ backgroundImage: "url(/brand/discord.png)" }} />
        <span>{t.rich("a.discordNote", { b: (c) => <strong>{c}</strong> })}</span>
      </p>

      <ol className="mt-3.5 grid list-decimal gap-1.5 rounded-control bg-surface-2 py-3 pl-8 pr-3.5 text-[13px] leading-[1.55] text-ink">
        <li>{t.rich("a.step1", { b: (c) => <strong>{c}</strong> })}</li>
        <li>{t.rich("a.step2", { b: (c) => <strong>{c}</strong> })}</li>
        <li>{t("a.step3")}</li>
      </ol>

      {post.kind === "MATCH" && (
        <p className="mt-2.5 rounded-control bg-accent-soft px-3 py-2.5 text-[13px] leading-[1.55] text-ink">
          {t.rich("a.matchNote", { b: (c) => <strong>{c}</strong> })}
        </p>
      )}
      {error && <p className="mt-2.5 text-[13px] font-semibold text-danger">{t("err.pos")}</p>}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button type="button" disabled={busy} onClick={onSubmit} className={primary} style={primaryShadow}>
          {busy ? t("a.sending") : t(`a.send.${post.kind}`)}
        </button>
        <button type="button" onClick={onClose} className={ghost}>
          {t("cancel")}
        </button>
      </div>
    </Dialog>
  );
}
