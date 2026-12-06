"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import type { Locale } from "@/i18n/config";
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  acceptClanWar,
  answerClanWarRequest,
  ApiError,
  cancelClanWar,
  declineClanWar,
  explainClanWarNoShow,
  proposeClanWarTime,
  reportClanWar,
  reportClanWarNoShow,
  requestClanWarCancel,
  saveClanWarLineup,
  uploadFile,
  withdrawClanWarRequest,
} from "@/lib/api";
import { readSession } from "@/lib/session";
import { boardWhenText } from "@/lib/clan-board";
import {
  CANCEL_REASONS,
  ClanWarData,
  ClanWarMatch,
  fmtDelta,
  forfeitScore,
  leagueIdx,
  leagueName,
  PLACEMENT_GAMES,
  ratingDeltas,
  SCORE_OPTIONS,
  WAR_STATE,
  WarHistory,
  WarState,
  WarTeam,
  warWhen,
} from "@/lib/clan-war";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { QuickDatePicker, shortDateLabel } from "@/components/ui/QuickDatePicker";
import { TimePicker } from "@/components/ui/TimePicker";
import { Shot, ShotsInput } from "@/components/ui/ShotsInput";

// 대전 신청은 대전 게시판에서만 — 여기서는 받은 · 잡힌 경기를 진행하고 기록을 봐요
type Tab = "active" | "history";
const EASE = "cubic-bezier(0.4,0,0.2,1)";
const ORDER: Record<WarState, number> = { INCOMING: 0, REPORT: 1, CONFIRM: 2, SCHEDULED: 3, DISPUTE: 4, WAITING: 5, OUTGOING: 6, DONE: 7 };
const flip = (r?: string) => (r ? r.split(" : ").reverse().join(" : ") : "");

const lbl = "mb-1.5 block text-[13px] font-semibold text-dim";
const primary =
  "inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const ghost =
  "inline-flex h-[46px] items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";

function Chip({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`tabular inline-flex items-center rounded-control border transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${className} ${
        on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
      }`}
    >
      {children}
    </button>
  );
}


const Logo = ({ src, size = 40, radius = "rounded-control" }: { src: string; size?: number; radius?: string }) => (
  <span
    className={`block flex-none border border-hair bg-white bg-[length:72%] bg-center bg-no-repeat ${radius}`}
    style={{ width: size, height: size, backgroundImage: `url(${src})` }}
  />
);

/** 게임 팀 전환 — 팀마다 보드를 따로 띄워 두고 숨겨서, 팀을 오가도 하던 내용이 남습니다 */
export function ClanWarBoard({ data }: { data: ClanWarData }) {
  const [game, setGame] = useState(data.teams[0].game);
  const [hot, setHot] = useState<Record<string, boolean>>({});
  const onHot = useCallback((g: string, v: boolean) => setHot((h) => (h[g] === v ? h : { ...h, [g]: v })), []);
  return (
    <>
      {data.teams.map((t) => (
        <div key={t.game} hidden={t.game !== game}>
          <TeamBoard clanTag={data.clan.tag} clanName={data.clan.name} team={t} teams={data.teams} game={game} setGame={setGame} hot={hot} onHot={onHot} />
        </div>
      ))}
    </>
  );
}

function TeamBoard({
  clanTag,
  clanName,
  team,
  teams,
  game,
  setGame,
  hot,
  onHot,
}: {
  clanTag: string;
  clanName: string;
  team: WarTeam;
  teams: WarTeam[];
  game: string;
  setGame: (g: string) => void;
  hot: Record<string, boolean>;
  onHot: (g: string, v: boolean) => void;
}) {
  const t = useTranslations("clanWar");
  const L = useLabel();
  const locale = useLocale() as Locale;
  // 서버가 보내는 "10.09(목) 21:00" → 영어 화면이면 "10.09 (Thu) 21:00"
  const W = (s?: string) => (!s || locale === "ko" ? s ?? "" : boardWhenText(s));
  const clan = { tag: clanTag, name: clanName, rating: team.rating, rank: team.rank, size: team.size, record: team.record };
  const { roster, opponents } = team;
  const LI = (r: number) => leagueIdx(r, team.leagues);
  const LN = (r: number) => leagueName(r, team.leagues);
  const TLogo = (p: { size?: number; radius?: string }) => <Logo src={team.logo} {...p} />;
  const [tab, setTab] = useState<Tab>("active");
  const [tick, setTick] = useState(0);
  const [matches, setMatches] = useState(team.matches);
  const [history, setHistory] = useState<WarHistory[]>(team.history);
  const [rating, setRating] = useState(clan.rating);
  const [selId, setSelId] = useState<string | null>(null);
  const [wide, setWide] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 1100);
    m();
    window.addEventListener("resize", m);
    return () => {
      window.removeEventListener("resize", m);
      clearTimeout(toastT.current);
    };
  }, []);
  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2600);
  };
  const bump = () => setTick((t) => t + 1);
  const anim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`;

  // 내 리그 — 서버가 배정한 값. 레이팅으로 바뀌지 않고 승강전 결과로만 오르내립니다.
  // league 가 null 이면 배치 중 (배치 5경기 뒤 출전 명단 평균 티어로 정해져요)
  const placing = team.league === null;
  const [myIdx, setMyIdx] = useState(() => {
    const i = team.leagues.findIndex(([n]) => n === team.league);
    return i >= 0 ? i : LI(clan.rating);
  });
  const myLeague = team.leagues[myIdx][0];
  const leagueBadge = placing ? t("placing", { n: team.placementPlayed, total: PLACEMENT_GAMES }) : L(myLeague);
  const active = matches.filter((m) => m.state !== "DONE");
  const list = useMemo(() => [...active].sort((a, b) => ORDER[a.state] - ORDER[b.state]), [active]);
  const sel = list.find((x) => x.id === selId) ?? list[0];
  // 신고당한 노쇼 경기 — 기한 안에 아직 소명하지 않았으면 할 일
  const canExplain = (x: ClanWarMatch) => x.state === "DISPUTE" && x.noShowBy === "THEIRS" && !x.explained && (!x.explainUntil || Date.parse(x.explainUntil) > Date.now());
  const todo = (x: ClanWarMatch) => ["INCOMING", "REPORT", "CONFIRM"].includes(x.state) || (x.state === "SCHEDULED" && !x.lineup) || canExplain(x);
  const hasTodo = matches.some((x) => x.state !== "DONE" && todo(x));
  useEffect(() => onHot(team.game, hasTodo), [hasTodo, onHot, team.game]);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      // 서버 문구 그대로 (명단 조건 · 평균 티어 · 기한 지남 등)
      say(e instanceof ApiError && e.message ? e.message : t("failed"));
    } finally {
      setBusy(false);
    }
  };
  const patch = (id: string, p: Partial<ClanWarMatch>, text?: string) => {
    setMatches((xs) => xs.map((m) => (m.id === id ? { ...m, ...p } : m)));
    setModal(null);
    bump();
    if (text) say(text);
  };
  const remove = (id: string, text: string) => {
    setMatches((xs) => xs.filter((m) => m.id !== id));
    setSelId(null);
    bump();
    say(text);
  };
  const finish = (m: ClanWarMatch, score: string) => {
    const [a, b] = score.split(" : ").map(Number);
    const w = a > b;
    const d = ratingDeltas(clan.rating, m.oppRating, !!m.promo);
    const dd = w ? d.win : d.lose;
    setMatches((xs) => xs.filter((x) => x.id !== m.id));
    setRating((r) => r + dd);
    setHistory((h) => [{ res: w ? "W" : "L", tag: m.tag, opp: m.opp, kind: m.kind, date: `${new Date().getFullYear()}.${m.when.slice(0, 5)}`, score, delta: dd, judged: false }, ...h]);
    setSelId(null);
    setModal(null);
    bump();
    // 승강전: 아래 리그 팀이 이기면 승격, 위 리그 팀이 지면 강등 (두 클랜의 리그가 서로 바뀜)
    const op = LI(m.oppRating);
    const move = m.promo ? (w && op > myIdx ? 1 : !w && op < myIdx ? -1 : 0) : 0;
    if (move) setMyIdx((i) => i + move);
    say(
      move > 0
        ? t("toast.promoUp", { league: L(team.leagues[myIdx + 1][0]), d: fmtDelta(dd) })
        : move < 0
          ? t("toast.promoDown", { league: L(team.leagues[myIdx - 1][0]), d: fmtDelta(dd) })
          : t("toast.done", { d: fmtDelta(dd) })
    );
  };

  /* ── 모달 ── */
  const [modal, setModal] = useState<"lineup" | "result" | "propose" | "cancel" | "noshow" | "explain" | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [rs, setRs] = useState<string | null>(null);
  const [rsError, setRsError] = useState(false);
  // 시간 제안 · 일정 취소 · 노쇼 신고 · 결과 스크린샷
  const plus = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const [pDate, setPDate] = useState(plus(3));
  const [pTime, setPTime] = useState("21:00");
  const [pMsg, setPMsg] = useState("");
  const [cReason, setCReason] = useState<string | null>(null);
  const [nsText, setNsText] = useState("");
  const [shots, setShots] = useState<Shot[]>([]);
  const [exErr, setExErr] = useState<string | null>(null);
  const openEx = (k: "propose" | "cancel" | "noshow" | "explain") => {
    setPDate(plus(3));
    setPTime("21:00");
    setPMsg("");
    setCReason(null);
    setNsText("");
    setShots([]);
    setExErr(null);
    setModal(k);
  };
  const uploadShots = async () => {
    const token = readSession()?.accessToken ?? null;
    return Promise.all(shots.map((x) => uploadFile(token, x.file, "WAR_SHOT")));
  };


  const posOf = (n: string) => roster.find((r) => r[0] === n)?.[1] ?? "";
  const cnt = (pos: string) => (pos === "_ANY" ? Math.min(picks.length, 5) : picks.filter((n) => posOf(n) === pos).length);
  const subCount = Math.max(0, picks.length - 5);
  // 출전 명단 평균 티어 — 리그보다 두 단계 이상 높으면 저장 불가 (스머프 방지) · 배치 중에는 검사하지 않아요
  // 티어는 "마스터 2" 처럼 단계가 붙어 올 수 있어 이름만 봐요 · 티어를 안 넣은 선수는 평균에서 빠져요
  const leagueTierIdx = team.tiers.indexOf(myLeague);
  const tierIdx = (n: string) => team.tiers.indexOf((roster.find((r) => r[0] === n)?.[2] ?? "").split(" ")[0]);
  const pickTiers = picks.slice(0, 5).map(tierIdx).filter((i) => i >= 0);
  const avgIdx = pickTiers.length ? Math.round(pickTiers.reduce((a, b) => a + b, 0) / pickTiers.length) : -1;
  const avgTooHigh = !placing && avgIdx >= 0 && leagueTierIdx >= 0 && avgIdx - leagueTierIdx >= 2;
  const luOk = Object.entries(team.need).every(([p, n]) => cnt(p) >= n) && picks.length <= 7 && !avgTooHigh;

  /* ── 선택한 대전 상세 ── */
  let detail: ReactNode = null;
  if (sel) {
    const st = WAR_STATE[sel.state];
    const n2 = (k: string, tone: "accent" | "neutral" | "danger"): [string, string, "accent" | "neutral" | "danger"] => [t(`n.${k}.t`), t(`n.${k}.b`), tone];
    const d = ratingDeltas(clan.rating, sel.oppRating, !!sel.promo);
    const ours = sel.ourReport;
    const theirs = sel.theirReport ? flip(sel.theirReport) : null;
    const notice: [string, string, "accent" | "neutral" | "danger"] | null = (
      {
        INCOMING: n2("incoming", "neutral"),
        SCHEDULED: sel.lineup ? null : n2("lineup", "accent"),
        REPORT: n2("report", "accent"),
        CONFIRM: [t("n.confirm.t"), t("n.confirm.b", { opp: sel.opp, theirs: sel.theirReport ?? "", ours: flip(sel.theirReport) }), "accent"],
        WAITING: n2("waiting", "neutral"),
        DISPUTE: !sel.noShow
          ? n2("dispute", "danger")
          : sel.noShowBy === "THEIRS"
            ? sel.explained
              ? n2("explained", "neutral")
              : canExplain(sel)
                ? [t("n.accused.t"), t("n.accused.b", { until: sel.explainUntil ? t("n.accused.until", { when: W(warWhen(sel.explainUntil)) }) : t("n.accused.in24") }), "danger"]
                : n2("expired", "danger")
            : sel.explained
              ? n2("theyExplained", "danger")
              : n2("reported", "danger"),
        OUTGOING: n2("outgoing", "neutral"),
        DONE: null,
      } as Record<WarState, [string, string, "accent" | "neutral" | "danger"] | null>
    )[sel.state];
    const noticeCls = notice
      ? notice[2] === "accent"
        ? ["border-accent-fill bg-accent-soft", "text-accent"]
        : notice[2] === "danger"
          ? ["border-danger bg-danger-soft", "text-danger"]
          : ["border-hair bg-surface-2", "text-ink"]
      : ["", ""];

    // 일정 변경 · 취소 요청 띠
    const req = sel.req;
    const reqView: [string, string, boolean, string] | null = !req
      ? null
      : req.type === "RESCHEDULE"
        ? req.by === "THEIRS"
          ? [t("req.theirResched.t"), t("req.theirResched.b", { from: W(sel.when), to: W(req.when), note: req.note ? t("req.note", { note: req.note }) : "" }), true, t("req.agreeResched")]
          : [t("req.myResched.t"), t("req.myResched.b", { from: W(sel.when), to: W(req.when) }), false, ""]
        : req.by === "THEIRS"
          ? [t("req.theirCancel.t"), t("req.theirCancel.b", { reason: L(req.note) }), true, t("req.agreeCancel")]
          : [t("req.myCancel.t"), t("req.myCancel.b", { reason: L(req.note) }), false, ""];
    const answer = (ok: boolean) =>
      req &&
      run(async () => {
        await answerClanWarRequest(null, sel.id, ok);
        if (!ok) return patch(sel.id, { req: undefined }, req.type === "CANCEL" ? t("toast.cancelDeclined") : t("toast.reschedDeclined"));
        if (req.type === "CANCEL") return remove(sel.id, t("toast.canceled"));
        patch(sel.id, { when: req.when ?? sel.when, req: undefined }, t("toast.rescheduled", { when: W(req.when) }));
      });

    type Act = { label: string; run: () => void; kind?: "primary" | "danger" };
    const actions: Act[] = (
      {
        INCOMING: [
          { label: t("decline"), run: () => run(async () => { await declineClanWar(null, sel.id); remove(sel.id, t("toast.declined")); }) },
          { label: t("act.propose"), run: () => openEx("propose") },
          { label: t("act.accept"), kind: "primary", run: () => run(async () => { await acceptClanWar(null, sel.id); patch(sel.id, { state: "SCHEDULED" }, t("toast.accepted")); }) },
        ],
        OUTGOING: [{ label: t("act.cancelRequest"), kind: "danger", run: () => run(async () => { await cancelClanWar(null, sel.id); remove(sel.id, t("toast.requestCanceled")); }) }],
        SCHEDULED: [
          ...(sel.req
            ? []
            : [
                { label: t("act.cancelMatch"), run: () => openEx("cancel") },
                { label: t("act.reschedule"), run: () => openEx("propose") },
              ]),
          { label: sel.lineup ? t("act.editLineup") : t("act.setLineup"), kind: "primary", run: () => { setPicks(sel.lineup ? [...sel.lineup] : []); setModal("lineup"); } },
        ],
        REPORT: [
          { label: t("act.noShow"), run: () => openEx("noshow") },
          { label: t("act.report"), kind: "primary", run: () => { setRs(null); setRsError(false); setShots([]); setModal("result"); } },
        ],
        CONFIRM: [
          { label: t("act.reportOther"), run: () => { setRs(null); setRsError(false); setShots([]); setModal("result"); } },
          { label: t("act.confirmScore", { score: flip(sel.theirReport) }), kind: "primary", run: () => run(async () => { await reportClanWar(null, sel.id, flip(sel.theirReport)); finish(sel, flip(sel.theirReport)); }) },
        ],
        WAITING: [],
        DISPUTE: canExplain(sel) ? [{ label: t("act.explain"), kind: "primary", run: () => openEx("explain") }] : [],
        DONE: [],
      } as Record<WarState, Act[]>
    )[sel.state];
    const actionNote =
      { INCOMING: t("note.INCOMING"), SCHEDULED: sel.lineup ? t("note.lineupReady") : t("note.lineupNone"), REPORT: t("note.REPORT"), CONFIRM: t("note.CONFIRM"), DISPUTE: t("note.DISPUTE") }[
        sel.state as string
      ] ?? "";

    const WAR_STEPS = [1, 2, 3, 4, 5].map((i) => t(`step.${i}`));
    const Side = ({ tag, name, sub }: { tag: string; name: string; sub: string }) => (
      <div className="grid justify-items-center gap-2 text-center">
        <TLogo size={56} radius="rounded-card" />
        <div>
          <div className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{tag}]</div>
          <div className="text-[15px] font-extrabold text-ink [overflow-wrap:anywhere] sm:text-[17px]">{name}</div>
          <div className="tabular text-[13px] text-dim">{sub}</div>
        </div>
      </div>
    );

    detail = (
      <article
        id="war-detail"
        key={`${sel.id}-${tick}`}
        className="grid min-w-0 scroll-mt-[88px] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
        style={{ animation: anim }}
      >
        <div
          className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-hair p-4 sm:gap-4 sm:p-6"
          style={{ background: "radial-gradient(60% 140% at 50% 0%, color-mix(in oklch, var(--accent-fill) 8%, transparent), transparent 70%)" }}
        >
          <Side tag={clan.tag} name={clan.name} sub={`${rating.toLocaleString("ko-KR")} · ${leagueBadge}`} />
          <div className="grid justify-items-center gap-1">
            <span className={`tabular text-[24px] font-extrabold tracking-[-0.02em] sm:text-[32px] ${ours ? "text-ink" : "text-dim"}`}>{ours || (sel.state === "CONFIRM" ? "? : ?" : "vs")}</span>
            <span className={`rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${st.cls}`}>{t(`state.${sel.state}`)}</span>
          </div>
          <Side tag={sel.tag} name={sel.opp} sub={`${sel.oppRating.toLocaleString("ko-KR")} · ${L(LN(sel.oppRating))}`} />
        </div>

        <div className="grid gap-[22px] px-4 py-[22px] sm:px-6">
          {/* 640px 미만은 칸이 좁아 단계 이름을 막대 아래 한 줄로 */}
          <p className="text-[13px] font-extrabold text-ink sm:hidden">
            {st.step} / 5 · {WAR_STEPS[st.step - 1]}
          </p>
          <ol className="grid grid-cols-5 gap-1.5 max-sm:-mt-4">
            {WAR_STEPS.map((label, i) => (
              <li key={label} className="grid gap-1.5">
                <span
                  className="block h-1 rounded-sm transition-[background-color] duration-300 ease-lfall"
                  style={{ background: i < st.step ? (sel.state === "DISPUTE" && i === 3 ? "var(--danger)" : "var(--accent-fill)") : "var(--surface-2)" }}
                />
                <span className={`text-[13px] max-sm:hidden ${i === st.step - 1 ? "font-extrabold text-ink" : i < st.step ? "font-semibold text-ink" : "font-semibold text-dim"}`}>{label}</span>
              </li>
            ))}
          </ol>

          <dl className="tabular grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))]">
            {[
              [t("f.when"), W(sel.when)],
              [t("f.format"), `${L(sel.format)} · ${L(team.formats.find((f) => f[0] === sel.format)?.[1] ?? "")}`],
              [t("f.kind"), L(sel.kind)],
              [t("f.server"), `${L(team.game)} · ${L(team.server)}`],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-3 border-b border-hair py-[11px]">
                <dt className="w-[72px] flex-none text-[13px] text-dim">{k}</dt>
                <dd className="text-[15px] font-semibold text-ink">{v}</dd>
              </div>
            ))}
          </dl>

          {sel.msg && (sel.state === "INCOMING" || sel.state === "OUTGOING") && (
            <p className="rounded-control bg-surface-2 px-3 py-2.5 text-[15px] leading-relaxed text-ink">“{sel.msg}”</p>
          )}

          {sel.promo && (
            <div className="flex items-center gap-2.5 rounded-control bg-surface-2 px-3.5 py-2.5">
              <span className="flex-none rounded-badge bg-ink px-[7px] py-px text-[13px] font-extrabold text-bg">{t("promo")}</span>
              <span className="text-[13px] leading-relaxed text-ink">
                {t("promoLine", { league: L(myLeague), rank: clan.rank, opp: L(LN(sel.oppRating)) })}
              </span>
            </div>
          )}

          <div className="tabular grid grid-cols-2 gap-2">
            <div className="rounded-control bg-accent-soft px-3.5 py-3">
              <div className="text-[13px] text-ink">{t("ifWin")}</div>
              <div className="mt-0.5 text-[20px] font-extrabold text-accent">{fmtDelta(d.win)}</div>
            </div>
            <div className="rounded-control bg-danger-soft px-3.5 py-3">
              <div className="text-[13px] text-ink">{t("ifLose")}</div>
              <div className="mt-0.5 text-[20px] font-extrabold text-danger">{fmtDelta(d.lose)}</div>
            </div>
          </div>

          {sel.lineup && (
            <section>
              <div className="mb-2.5 flex items-baseline gap-2">
                <h3 className="text-[17px] font-extrabold text-ink">{t("lineup")}</h3>
                <span className="text-[13px] text-dim">{sel.state === "SCHEDULED" ? t("lineupEditable") : t("lineupFixed")}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sel.lineup.map((n) => (
                  <span key={n} className="inline-flex items-center gap-1.5 rounded-control border border-hair bg-surface px-2.5 py-1.5 text-[15px] font-semibold text-ink">
                    <span className="text-[13px] font-bold text-dim">{L(posOf(n))}</span>
                    {n}
                  </span>
                ))}
              </div>
            </section>
          )}

          {(sel.state === "DISPUTE" || sel.state === "WAITING" || sel.state === "CONFIRM") && (
            <section className="grid gap-2">
              <h3 className="text-[17px] font-extrabold text-ink">{t("reported")}</h3>
              <div className="tabular grid grid-cols-2 gap-2">
                <div className="rounded-control border border-hair bg-surface px-3.5 py-3">
                  <div className="text-[13px] text-dim">{t("ours", { tag: clan.tag })}</div>
                  <div className="mt-0.5 text-[20px] font-extrabold text-ink">{ours || t("notYet")}</div>
                </div>
                <div className={`rounded-control border px-3.5 py-3 ${sel.state === "DISPUTE" ? "border-danger bg-danger-soft" : "border-hair bg-surface"}`}>
                  <div className="text-[13px] text-dim">{t("theirs", { tag: sel.tag })}</div>
                  <div className={`mt-0.5 text-[20px] font-extrabold ${sel.state === "DISPUTE" ? "text-danger" : "text-ink"}`}>{theirs || t("notYet")}</div>
                </div>
              </div>
            </section>
          )}

          {reqView && (
            <div
              className={`grid gap-2 rounded-control border px-3.5 py-3 ${reqView[2] ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface-2"}`}
              style={{ animation: `lf-in-a .25s ${EASE} both` }}
            >
              <strong className={`text-[15px] font-extrabold ${reqView[2] ? "text-accent" : "text-ink"}`}>{reqView[0]}</strong>
              <span className="tabular text-[13px] leading-relaxed text-ink">{reqView[1]}</span>
              <div className="flex flex-wrap gap-2">
                {reqView[2] ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => answer(false)}
                      className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-bold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-danger hover:text-danger"
                    >
                      {t("decline")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => answer(true)}
                      className="inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                    >
                      {reqView[3]}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await withdrawClanWarRequest(null, sel.id);
                        patch(sel.id, { req: undefined }, t("toast.withdrawn"));
                      })
                    }
                    className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  >
                    {t("withdraw")}
                  </button>
                )}
              </div>
            </div>
          )}

          {notice && (
            <div className={`grid gap-1 rounded-control border px-3.5 py-3 ${noticeCls[0]}`}>
              <strong className={`text-[15px] font-extrabold ${noticeCls[1]}`}>{notice[0]}</strong>
              <span className="text-[13px] leading-relaxed text-ink">{notice[1]}</span>
            </div>
          )}
        </div>

        {actions.length > 0 && (
          <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3.5 sm:px-6">
            <span className="min-w-[180px] flex-1 text-[13px] text-dim">{actionNote}</span>
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                disabled={busy}
                onClick={a.run}
                className={`inline-flex h-11 items-center rounded-control border px-[18px] text-[15px] font-extrabold transition-[filter,border-color,color] duration-200 ease-lfall hover:brightness-95 ${
                  a.kind === "primary" ? "border-transparent bg-accent-fill text-accent-fill-ink" : a.kind === "danger" ? "border-danger bg-transparent text-danger" : "border-hair bg-transparent text-ink"
                }`}
                style={a.kind === "primary" ? primaryShadow : undefined}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </article>
    );
  }

  const tabs: [Tab, string, string, boolean][] = [
    ["active", t("tab.active"), String(active.length), active.some(todo)],
    ["history", t("tab.history"), String(history.length), false],
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="flex flex-wrap items-end gap-4">
            {/* 기준 너비 280px — 좁은 화면에선 점수 카드가 아래 줄로 내려가요 (flex-1 이면 글이 한 단어씩 눌려요) */}
            <div className="min-w-0 flex-[1_1_280px]">
              <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{t("title")}</h1>
              <p className="mt-1.5 text-[15px] text-dim">{t("desc")}</p>
            </div>
            <div className="tabular flex items-center gap-3 rounded-card border border-hair px-3.5 py-2.5" style={{ background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}>
              <TLogo />
              <div>
                <div className="text-[13px] font-extrabold tracking-[.04em] text-dim">{t("teamLine", { tag: clan.tag, game: L(team.game), server: L(team.server) })}</div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="text-[20px] font-extrabold text-ink">{rating.toLocaleString("ko-KR")}</span>
                  <span className="rounded-badge bg-accent-soft px-1.5 text-[13px] font-extrabold text-accent">{leagueBadge}</span>
                  <span className="text-[13px] text-dim">
                    {placing ? t("placingRank") : t("rank", { rank: clan.rank, size: clan.size })} · {L(clan.record)}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-[18px] flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-dim">{t("team")}</span>
            {teams.map((tm) => {
              const on = game === tm.game;
              const dot = tm.game === team.game ? hasTodo : !!hot[tm.game];
              return (
                <button
                  key={tm.game}
                  type="button"
                  aria-pressed={on}
                  onClick={() => !on && setGame(tm.game)}
                  className={`inline-flex h-10 items-center gap-2 rounded-control border py-0 pl-1.5 pr-3 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair text-ink"
                  }`}
                  style={on ? undefined : { background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
                >
                  <Logo src={tm.logo} size={28} radius="rounded-md" />
                  {L(tm.game)}
                  {dot && <span aria-label={t("hasTodo")} className="h-[7px] w-[7px] rounded-full bg-accent-fill" />}
                </button>
              );
            })}
            <span className="ml-2 text-[13px] text-dim">{t("teamsNote")}</span>
          </div>
          <div role="tablist" className="mt-4 flex flex-wrap gap-5 sm:gap-6">
            {tabs.map(([v, label, count, hot]) => {
              const on = tab === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    if (!on) {
                      setTab(v);
                      bump();
                    }
                  }}
                  className={`relative inline-flex items-center gap-2 pb-3 text-[17px] tracking-[-0.01em] transition-colors duration-200 ease-lfall ${on ? "font-bold text-ink" : "font-medium text-dim"}`}
                >
                  {label}
                  {count && (
                    <span
                      className={`tabular rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${
                        hot ? "bg-accent-fill text-accent-fill-ink" : on ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                  <span
                    className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-accent-fill transition-transform duration-[280ms] ease-lfall"
                    style={{ transform: on ? "scaleX(1)" : "scaleX(0)" }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-6 sm:px-6">
        {tab === "active" && (
          <div className={`grid items-start gap-4 ${wide ? "grid-cols-[320px_minmax(0,1fr)]" : "grid-cols-1"}`}>
            <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${wide ? "sticky top-[88px]" : ""}`}>
              {list.map((x) => {
                const on = sel?.id === x.id;
                const st = WAR_STATE[x.state];
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => {
                      if (!on) {
                        setSelId(x.id);
                        bump();
                        // 좁은 화면은 상세가 목록 아래라 상세로 내려 줍니다
                        if (!wide) setTimeout(() => document.getElementById("war-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
                      }
                    }}
                    className={`grid min-w-0 gap-2 rounded-card border bg-bg px-3.5 py-[13px] text-left transition-[border-color,box-shadow] duration-200 ease-lfall hover:border-accent-fill ${
                      on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className={`rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${st.cls}`}>{t(`state.${x.state}`)}</span>
                      <span className="rounded-badge border border-hair px-1.5 text-[13px] font-semibold text-dim">{L(x.kind)}</span>
                      {x.promo && <span className="rounded-badge bg-ink px-1.5 text-[13px] font-extrabold text-bg">{t("promo")}</span>}
                      {todo(x) && <span aria-label={t("myTodo")} className="ml-auto h-2 w-2 rounded-full bg-accent-fill" />}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="text-[13px] text-dim">vs</span>
                      <span className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{x.tag}]</span>
                      <span className="truncate text-[15px] font-bold text-ink">{x.opp}</span>
                    </span>
                    <span className="tabular text-[13px] text-dim">
                      {W(x.when)} · {L(x.format)}
                    </span>
                  </button>
                );
              })}
              {list.length === 0 && (
                <div className="rounded-card border border-dashed border-hair px-4 py-7 text-center">
                  <div className="text-[15px] font-bold text-ink">{t("noActive")}</div>
                  <Link href="/clans/board" className="mt-2.5 inline-block text-[13px] font-extrabold text-accent">
                    {t("findOpp")}
                  </Link>
                </div>
              )}
            </div>
            {detail}
          </div>
        )}

        {tab === "history" && history.length === 0 && (
          <div className="rounded-card border border-dashed border-hair px-4 py-9 text-center" style={{ animation: anim }}>
            <div className="text-[17px] font-extrabold text-ink">{t("noHistory")}</div>
            <p className="mt-1.5 text-[15px] text-dim">{t("noHistoryDesc")}</p>
          </div>
        )}
        {tab === "history" && history.length > 0 && (
          <div className="overflow-hidden rounded-card border border-hair bg-surface" style={{ animation: anim }}>
            {history.map((x, i) => (
              <div
                key={`${x.tag}-${x.date}-${i}`}
                className={`grid grid-cols-[44px_minmax(0,1fr)_auto_auto] items-center gap-2.5 px-3 py-3.5 sm:gap-3.5 sm:px-4 ${i ? "border-t border-hair" : ""}`}
                style={{ animation: anim, animationDelay: `${Math.min(i, 8) * 30}ms` }}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-control text-[15px] font-extrabold ${
                    x.res === "W" ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"
                  }`}
                >
                  {x.res === "W" ? t("win") : t("lose")}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] text-dim">vs</span>
                    <span className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{x.tag}]</span>
                    <span className="text-[15px] font-bold text-ink">{x.opp}</span>
                    <span className="rounded-badge border border-hair px-1.5 text-[13px] font-semibold text-dim">{L(x.kind)}</span>
                    {x.judged && <span className="rounded-badge bg-surface-2 px-1.5 text-[13px] font-bold text-ink">{t("judged")}</span>}
                  </div>
                  <div className="tabular mt-0.5 text-[13px] text-dim">{x.date}</div>
                </div>
                <span className="tabular text-[17px] font-extrabold text-ink">{x.score}</span>
                <span className={`tabular min-w-[52px] text-right text-[15px] font-extrabold ${x.delta >= 0 ? "text-accent" : "text-danger"}`}>{fmtDelta(x.delta)}</span>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* ── 출전 명단 ── */}
      {modal === "lineup" && sel && (
        <Dialog onClose={() => setModal(null)} maxWidth={560} label="출전 명단 정하기">
          <h2 className="text-[17px] font-extrabold text-ink">출전 명단 정하기</h2>
          <p className="mt-1.5 text-[13px] text-dim">{team.needNote} 경기 1시간 전까지 바꿀 수 있어요.</p>
          <div className="tabular mt-3.5 flex flex-wrap gap-2">
            {Object.entries(team.need).map(([p, n]) => (
              <span key={p} className={`inline-flex items-center rounded-control px-2.5 py-1.5 text-[13px] font-extrabold ${cnt(p) >= n ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink"}`}>
                {p === "_ANY" ? "선수" : p} {cnt(p)}/{n}
              </span>
            ))}
            <span className="inline-flex items-center rounded-control bg-accent-soft px-2.5 py-1.5 text-[13px] font-extrabold text-accent">교체 {Math.min(subCount, 2)}/2</span>
          </div>
          <div className="mt-3 grid gap-1.5">
            {roster.map(([nick, pos, tier]) => {
              const on = picks.includes(nick);
              const full = !on && picks.length >= 7;
              const isSub = on && (team.need._ANY ? picks.indexOf(nick) >= 5 : picks.filter((n) => posOf(n) === pos).indexOf(nick) >= (team.need[pos] ?? 0));
              return (
                <button
                  key={nick}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={full}
                  onClick={() => setPicks((xs) => (on ? xs.filter((n) => n !== nick) : [...xs, nick]))}
                  className={`flex w-full items-center gap-3 rounded-control border px-3 py-[9px] text-left transition-[border-color,background-color] duration-200 ease-lfall disabled:cursor-not-allowed disabled:opacity-45 ${
                    on ? "border-accent-fill" : "border-hair bg-bg"
                  }`}
                  style={on ? { background: "color-mix(in srgb, var(--accent-fill) 6%, var(--bg))" } : undefined}
                >
                  <span
                    className={`flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[13px] font-extrabold text-accent-fill-ink ${
                      on ? "border-accent-fill bg-accent-fill" : "border-hair bg-bg"
                    }`}
                  >
                    {on ? "✓" : ""}
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] font-bold text-ink">{nick}</span>
                  <span className="tabular text-[13px] text-dim">
                    {pos} · {tier}
                  </span>
                  {isSub && <span className="rounded-badge bg-surface-2 px-1.5 text-[13px] font-bold text-ink">교체</span>}
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!luOk || busy}
              onClick={() =>
                run(async () => {
                  await saveClanWarLineup(null, sel.id, picks);
                  patch(sel.id, { lineup: picks.slice(0, 5) }, "출전 명단을 저장했어요 · 선수들에게 디스코드로 알렸어요");
                })
              }
              className={primary}
            >
              명단 저장
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
            <span className={`text-[13px] ${luOk ? "text-accent" : "text-dim"}`}>
              {luOk ? (subCount ? `주전 5 · 교체 ${subCount}` : "주전 5명 완료") : Object.entries(team.need).map(([p, n]) => `${p === "_ANY" ? "선수" : p} ${cnt(p)}/${n}`).join(" · ")}
            </span>
          </div>
          <div className={`tabular mt-3 flex items-center gap-2 rounded-control px-3 py-2.5 text-[13px] leading-[1.55] text-ink ${avgTooHigh ? "bg-danger-soft" : "bg-surface-2"}`}>
            <strong className={`flex-none font-extrabold ${avgTooHigh ? "text-danger" : "text-accent"}`}>{avgTooHigh ? "×" : "✓"}</strong>
            <span>
              {placing
                ? `배치 중이라 평균 티어 제한이 없어요 · 배치 ${PLACEMENT_GAMES}경기 출전 명단의 평균 티어로 리그가 정해져요.`
                : avgIdx < 0
                  ? `출전 명단 평균 티어가 ${myLeague}보다 두 단계 이상 높으면 저장할 수 없어요.`
                  : avgTooHigh
                    ? `주전 평균 ${team.tiers[avgIdx]} — ${myLeague} 리그보다 두 단계 이상 높아 저장할 수 없어요.`
                    : `주전 평균 ${team.tiers[avgIdx]} · ${myLeague} 리그 기준 문제없어요.`}
            </span>
          </div>
        </Dialog>
      )}

      {/* ── 결과 입력 ── */}
      {modal === "result" && sel && (
        <Dialog onClose={() => setModal(null)} maxWidth={500} label="결과 입력">
          <h2 className="text-[17px] font-extrabold text-ink">결과 입력</h2>
          <p className="mt-1.5 text-[13px] text-dim">{clan.tag} 기준 {team.unit} 스코어예요. 상대도 따로 입력하고, 같으면 바로 확정돼요.</p>
          <div className="tabular mt-4 grid grid-cols-3 gap-1.5">
            {(SCORE_OPTIONS[sel.format] ?? SCORE_OPTIONS["5판 3선승"]).map((sc) => {
              const [a, b] = sc.split(" : ").map(Number);
              const on = rs === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setRs(sc);
                    setRsError(false);
                  }}
                  className={`grid justify-items-center gap-0.5 rounded-control border py-2.5 transition-[border-color,background-color] duration-200 ease-lfall ${
                    on ? "border-accent-fill bg-accent-soft" : "border-hair bg-surface"
                  }`}
                >
                  <span className="text-[20px] font-extrabold text-ink">{sc}</span>
                  <span className={`text-[13px] font-bold ${a > b ? "text-accent" : "text-danger"}`}>{a > b ? "승" : "패"}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3.5">
            <span className="mb-2 flex flex-wrap items-baseline gap-2">
              <span className="text-[15px] font-bold text-ink">결과 화면 스크린샷</span>
              <span className="text-[13px] text-dim">권장 · 결과가 엇갈리면 운영팀이 이 사진으로 판정해요</span>
              <span className="tabular ml-auto text-[13px] text-dim">{shots.length} / 5</span>
            </span>
            <ShotsInput value={shots} onChange={setShots} />
          </div>
          {rsError && <p className="mt-2.5 text-[13px] font-semibold text-danger">세트 스코어를 골라 주세요.</p>}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!rs) return setRsError(true);
                run(async () => {
                  await reportClanWar(null, sel.id, rs, await uploadShots());
                  if (sel.state === "CONFIRM") {
                    if (flip(sel.theirReport) === rs) return finish(sel, rs);
                    return patch(sel.id, { state: "DISPUTE", ourReport: rs }, "결과가 서로 달라 운영팀 판정으로 넘겼어요");
                  }
                  patch(sel.id, { state: "WAITING", ourReport: rs }, "결과를 보냈어요 · 상대가 같은 결과를 입력하면 확정돼요");
                });
              }}
              className={primary}
            >
              결과 보내기
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {(modal === "propose" || modal === "cancel" || modal === "noshow" || modal === "explain") && sel && (
        <Dialog
          onClose={() => setModal(null)}
          maxWidth={520}
          label={modal === "propose" ? "시간 제안" : modal === "cancel" ? "경기 취소 요청" : modal === "explain" ? "노쇼 소명" : "노쇼 신고"}
        >
          <h2 className="text-[17px] font-extrabold text-ink">
            {modal === "propose" ? (sel.state === "INCOMING" ? "다른 시간 제안" : "일정 바꾸기") : modal === "cancel" ? "경기 취소 요청" : modal === "explain" ? "노쇼 소명" : "노쇼 신고"}
          </h2>
          <p className="tabular mt-1.5 text-[13px] leading-relaxed text-dim">
            [{sel.tag}] {sel.opp} · {modal === "propose" ? `지금 ${sel.when} · 상대가 수락하면 바뀌어요` : modal === "cancel" ? `${sel.when} · 상대 동의가 있어야 취소돼요` : `${sel.when} · ${sel.format}`}
          </p>

          {modal === "propose" && (
            <>
              <span className={`${lbl} mt-[18px]`}>날짜</span>
              {/* 이미 잡힌 경기를 옮기는 거라 내일부터 */}
              <QuickDatePicker value={pDate} onChange={setPDate} minDays={1} maxDays={14} />
              <span className={`${lbl} mt-3.5`}>시간</span>
              <TimePicker value={pTime} onChange={setPTime} />
              <label className="mt-3.5 block">
                <span className="mb-1.5 flex items-baseline">
                  <span className="text-[13px] font-semibold text-dim">한마디 (선택)</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{pMsg.length} / 100</span>
                </span>
                <input
                  value={pMsg}
                  onChange={(e) => setPMsg(e.target.value.slice(0, 100))}
                  placeholder="예) 목요일은 선수 한 명이 빠져서요, 금요일 어떠세요?"
                  className="h-11 w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
                />
              </label>
            </>
          )}

          {modal === "cancel" && (
            <>
              <span className={`${lbl} mt-[18px]`}>취소 사유</span>
              <div className="flex flex-wrap gap-1.5">
                {CANCEL_REASONS.map((r) => (
                  <Chip
                    key={r}
                    on={cReason === r}
                    onClick={() => {
                      setCReason(r);
                      setExErr(null);
                    }}
                    className="h-9 px-3 text-[15px] font-bold"
                  >
                    {r}
                  </Chip>
                ))}
              </div>
              <p className="mt-3 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-relaxed text-ink">
                상대가 동의하면 경기가 사라지고 <strong>레이팅 · 기록에 남지 않아요</strong>. 24시간 안에 답이 없거나 거절하면 원래 일정대로 진행돼요. 경기 2시간 전부터는 취소할 수 없어요.
              </p>
            </>
          )}

          {(modal === "noshow" || modal === "explain") && (
            <>
              <label className="mt-[18px] block">
                <span className="mb-1.5 flex items-baseline">
                  <span className="text-[13px] font-semibold text-dim">{modal === "explain" ? "소명 내용 (필수)" : "상황 설명"}</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{nsText.length} / 300</span>
                </span>
                <textarea
                  value={nsText}
                  onChange={(e) => {
                    setNsText(e.target.value.slice(0, 300));
                    setExErr(null);
                  }}
                  rows={3}
                  placeholder={
                    modal === "explain"
                      ? "예) 21:00에 대기실에 있었는데 상대 방 코드가 오지 않았어요. 디스코드 대화를 첨부해요."
                      : "예) 21:00 방을 열고 30분 기다렸지만 상대가 들어오지 않았어요. 디스코드로도 답이 없었어요."
                  }
                  className="block w-full resize-y rounded-control border border-hair bg-surface px-3 py-2.5 text-[15px] leading-[1.6] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
                />
              </label>
              <span className="mb-2 mt-3.5 flex flex-wrap items-baseline gap-2">
                <span className="text-[13px] font-semibold text-dim">{modal === "explain" ? "증빙 스크린샷 · 선택" : "증빙 스크린샷 · 1장 이상"}</span>
                <span className="text-[13px] text-dim">대기실 · 디스코드 대화 화면</span>
                <span className="tabular ml-auto text-[13px] text-dim">{shots.length} / 5</span>
              </span>
              <ShotsInput
                value={shots}
                onChange={(v) => {
                  setShots(v);
                  setExErr(null);
                }}
              />
              {modal === "explain" ? (
                <p className="mt-3 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-relaxed text-ink">
                  소명은 <strong>한 번만</strong> 보낼 수 있어요. 보내면 몰수 처리가 멈추고, 운영팀이 양쪽 증빙을 보고 판정해요.
                </p>
              ) : (
                <p className="mt-3 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-relaxed text-ink">
                  상대에게 바로 알림이 가요. <strong>24시간 안에 소명하지 않으면 몰수승</strong>(우리 기준 {forfeitScore(sel.format)})으로 처리하고, 소명하면 양쪽 증빙으로 운영팀이 판정해요.
                </p>
              )}
            </>
          )}

          {exErr && <p className="mt-2.5 text-[13px] font-semibold text-danger">{exErr}</p>}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (modal === "propose") {
                  const when = `${shortDateLabel(pDate)} ${pTime}`;
                  return run(async () => {
                    await proposeClanWarTime(null, sel.id, `${pDate}T${pTime}`, pMsg.trim());
                    if (sel.state === "INCOMING")
                      return patch(sel.id, { state: "OUTGOING", when: `${when} 역제안`, msg: pMsg.trim() || "이 시간은 어떠세요?" }, "다른 시간을 제안했어요 · 상대가 수락하면 확정돼요");
                    patch(sel.id, { req: { type: "RESCHEDULE", by: "MINE", when, note: pMsg.trim() } }, "일정 변경을 요청했어요 · 사이트 알림 · 디스코드 DM으로 전달했어요");
                  });
                }
                if (modal === "cancel") {
                  if (!cReason) return setExErr("취소 사유를 골라 주세요.");
                  return run(async () => {
                    await requestClanWarCancel(null, sel.id, cReason);
                    patch(sel.id, { req: { type: "CANCEL", by: "MINE", note: cReason } }, "경기 취소를 요청했어요 · 상대가 동의하면 취소돼요");
                  });
                }
                if (modal === "explain") {
                  if (!nsText.trim()) return setExErr("소명 내용을 써 주세요.");
                  return run(async () => {
                    await explainClanWarNoShow(null, sel.id, nsText.trim(), await uploadShots());
                    patch(sel.id, { explained: true }, "소명을 보냈어요 · 운영팀이 양쪽 증빙으로 판정해요");
                  });
                }
                if (shots.length === 0) return setExErr("증빙 스크린샷을 1장 이상 올려 주세요.");
                run(async () => {
                  await reportClanWarNoShow(null, sel.id, nsText.trim(), await uploadShots());
                  patch(sel.id, { state: "DISPUTE", noShow: true, noShowBy: "MINE", explained: false, ourReport: forfeitScore(sel.format) }, "노쇼 신고를 접수했어요 · 상대에게 소명 요청이 갔어요");
                });
              }}
              className={`inline-flex h-[46px] items-center rounded-control px-[22px] text-[15px] font-extrabold transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45 ${
                modal === "noshow" ? "bg-danger text-white" : "bg-accent-fill text-accent-fill-ink"
              }`}
            >
              {busy ? "보내는 중…" : modal === "propose" ? "제안 보내기" : modal === "cancel" ? "취소 요청 보내기" : modal === "explain" ? "소명 보내기" : "노쇼 신고하기"}
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </>
  );
}
