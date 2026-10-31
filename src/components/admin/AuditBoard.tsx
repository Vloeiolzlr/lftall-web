"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { exportAuditCsv, getAuditLog } from "@/lib/api";
import { AuditTone, adminTime } from "@/lib/admin";
import { AUDIT_KINDS, AUDIT_LIMIT, AUDIT_LINK_LABEL, AUDIT_RANGES, AuditEntry, AuditKind, AuditRange } from "@/lib/admin-audit";
import { Toast } from "@/components/ui/Dialog";
import { EntityAvatar } from "@/components/EntityAvatar";

const TONE: Record<AuditTone, string> = {
  approve: "bg-accent-soft text-accent",
  reject: "bg-danger-soft text-danger",
  suspend: "bg-danger-soft text-danger",
  hide: "bg-surface-2 text-ink",
  banner: "bg-surface-2 text-ink",
};
const PAGE = 10;
const rowLbl = "w-16 flex-none text-[13px] font-semibold text-dim";
const chipCls = (on: boolean, hot = false) =>
  `inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
    on ? "border-accent-fill bg-accent-soft text-accent" : `border-hair bg-bg hover:border-accent-fill ${hot ? "text-danger" : "text-ink"}`
  }`;

// 기간 · 처리 종류 · 검색어는 서버가 거르고(최대 1000건), 관리자는 받은 기록 안에서 화면이 거릅니다.
// 처음 목록은 page.tsx 가 "최근 30일" 로 받아 둔 값
export function AuditBoard({ initial }: { initial: AuditEntry[] }) {
  const [rows, setRows] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [q, setQ] = useState(""); // 입력이 멈추고 0.3초 뒤의 검색어 (서버에 보내는 값)
  const [range, setRange] = useState<AuditRange>("30");
  const [kind, setKind] = useState<AuditKind>("ALL");
  const [actor, setActor] = useState<string>("ALL");
  const [openId, setOpenId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [tick, setTick] = useState(0);
  const [width, setWidth] = useState(1280);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const m = () => setWidth(window.innerWidth);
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
    toastT.current = setTimeout(() => setToast(null), 2400);
  };
  // 필터가 바뀌면 처음 10건부터, 줄 등장 애니메이션 다시
  const refilter = (fn: () => void) => {
    fn();
    setLimit(PAGE);
    setOpenId(null);
    setTick((t) => t + 1);
  };

  useEffect(() => {
    const t = setTimeout(() => setQ(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // 기간 · 종류 · 검색어가 바뀌면 서버에서 다시 받기 (처음 값은 page.tsx 가 받은 것이라 건너뜀)
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let live = true;
    setLoading(true);
    getAuditLog(null, { range, kind, q })
      .then((xs) => {
        if (!live) return;
        setRows(xs);
        setLoadError(false);
        setTick((t) => t + 1);
      })
      .catch(() => live && setLoadError(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [range, kind, q]);

  const actors = useMemo(() => {
    const names = [...new Set(rows.map((e) => e.actor))];
    return actor !== "ALL" && !names.includes(actor) ? [...names, actor] : names;
  }, [rows, actor]);
  const list = useMemo(() => rows.filter((e) => actor === "ALL" || e.actor === actor), [rows, actor]);
  const shown = list.slice(0, limit);
  const hasFilter = !!(query || kind !== "ALL" || actor !== "ALL" || range !== "30");

  const wide = width >= 1200;
  const narrow = width < 760;
  const cols = narrow ? "grid-cols-[80px_minmax(0,1fr)]" : wide ? "grid-cols-[104px_168px_minmax(0,1.4fr)_minmax(0,1fr)]" : "grid-cols-[96px_150px_minmax(0,1fr)]";
  const rangeIdx = AUDIT_RANGES.findIndex((r) => r[0] === range);

  const onExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportAuditCsv(null, { range, kind, actor, q: query.trim() }, list);
      say(`${list.length}건을 CSV로 내보냈습니다 · 내보낸 기록도 남습니다`);
    } catch {
      say("내보내지 못했습니다. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="grid grid-cols-1 gap-3 rounded-card border border-hair bg-bg px-4 py-4 sm:px-[18px]">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative block max-w-[420px] flex-[1_1_260px]">
            <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-dim">
              ⌕
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => refilter(() => setQuery(e.target.value))}
              placeholder="대상 · 메모로 찾기 (회원명, 공고 제목…)"
              className="h-10 w-full rounded-control border border-hair bg-bg pl-[34px] pr-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
            />
          </label>
          <div className="relative grid grid-cols-[repeat(4,minmax(56px,1fr))] rounded-control bg-surface-2 p-1">
            <span
              aria-hidden
              className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/4)] rounded-control bg-bg shadow-card transition-transform duration-[280ms] ease-lfall dark:shadow-card-dark"
              style={{ transform: `translateX(${rangeIdx * 100}%)` }}
            />
            {AUDIT_RANGES.map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={range === v}
                onClick={() => range !== v && refilter(() => setRange(v))}
                className={`relative inline-flex h-[30px] items-center justify-center whitespace-nowrap px-2.5 text-[13px] font-bold transition-colors duration-200 ease-lfall ${range === v ? "text-ink" : "text-dim"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onExport}
            className="ml-auto inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
          >
            {busy ? "내보내는 중…" : "CSV 내보내기"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={rowLbl}>처리</span>
          {AUDIT_KINDS.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={kind === v} onClick={() => kind !== v && refilter(() => setKind(v))} className={chipCls(kind === v, v === "IRREVERSIBLE")}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={rowLbl}>관리자</span>
          {["ALL", ...actors].map((v) => (
            <button key={v} type="button" aria-pressed={actor === v} onClick={() => actor !== v && refilter(() => setActor(v))} className={chipCls(actor === v)}>
              {v === "ALL" ? "전체" : v}
              <span className="tabular font-bold opacity-80">{v === "ALL" ? rows.length : rows.filter((e) => e.actor === v).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-2 px-0.5">
        <strong className="tabular text-[15px] font-extrabold text-ink">{list.length.toLocaleString("ko-KR")}건</strong>
        <span className="text-[13px] text-dim">
          모든 관리자 처리는 자동으로 기록되며 수정·삭제할 수 없습니다<span className="max-sm:hidden"> · 3년 보관</span>
        </span>
        {loading && <span className="text-[13px] text-dim">불러오는 중…</span>}
        {loadError && <span className="text-[13px] font-semibold text-danger">불러오지 못했어요. 거르기를 다시 눌러 보세요</span>}
        {rows.length >= AUDIT_LIMIT && <span className="text-[13px] font-semibold text-danger">최근 {AUDIT_LIMIT.toLocaleString("ko-KR")}건까지만 보여요 · 기간을 좁히거나 검색해 보세요</span>}
        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              refilter(() => {
                setQuery("");
                setRange("30");
                setKind("ALL");
                setActor("ALL");
              })
            }
            className="ml-auto text-[13px] font-bold text-accent"
          >
            필터 초기화
          </button>
        )}
      </div>

      <section className="overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark">
        <div className={`grid ${cols} gap-2.5 bg-surface-2 px-3.5 py-2.5 text-[13px] font-bold text-dim sm:gap-3.5 sm:px-[18px]`}>
          <span>시각</span>
          {!narrow && <span>관리자</span>}
          <span>{narrow ? "처리 · 대상" : "처리 · 대상"}</span>
          {wide && <span>메모</span>}
        </div>

        {shown.map((e, i) => {
          const open = openId === e.id;
          const sup = e.actor.startsWith("최고관리자");
          const name = e.actor.replace(/^(최고관리자|운영자)\s/, "");
          return (
            <div
              key={`${e.id}-${tick}`}
              className={`border-t border-hair transition-[background-color] duration-200 ease-lfall ${open ? "bg-surface" : ""}`}
              style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both", animationDelay: `${Math.min(i, 10) * 22}ms` }}
            >
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : e.id)}
                className={`grid w-full ${cols} items-center gap-2.5 px-3.5 py-3 text-left sm:gap-3.5 sm:px-[18px] transition-[background-color] duration-200 hover:bg-surface`}
              >
                <span suppressHydrationWarning className="tabular text-[13px] text-dim">
                  {adminTime(e.at)}
                </span>
                {!narrow && (
                  <span className="flex min-w-0 items-center gap-2">
                    <EntityAvatar admin className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full border border-hair text-[13px] font-extrabold" fallback={name.slice(0, 1)} />
                    <span className="min-w-0 truncate text-[15px] font-semibold text-ink">{e.actor}</span>
                  </span>
                )}
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-bold ${TONE[e.tone]}`}>{e.action}</span>
                  <span className="min-w-0 truncate text-[15px] text-ink">{narrow ? `${name} · ${e.target}` : e.target}</span>
                </span>
                {wide && <span className="min-w-0 truncate text-[13px] text-dim">{e.note || "—"}</span>}
              </button>

              {open && (
                <div
                  className="mx-3.5 mb-3.5 grid gap-2 rounded-control border border-hair bg-bg p-3.5 sm:mx-[18px]"
                  style={{ animation: "lf-in-a .22s cubic-bezier(0.4,0,0.2,1) both" }}
                >
                  {(
                    [
                      ["시각", adminTime(e.at, true)],
                      ["관리자", e.actor],
                      ["처리", e.action],
                      ["대상", e.target],
                      ["메모", e.note || "—"],
                      ["접속 IP", e.ip || "—"],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="flex gap-3 text-[15px]">
                      <span className="w-[64px] flex-none text-[13px] text-dim sm:w-[84px]">{k}</span>
                      <span suppressHydrationWarning className="tabular min-w-0 text-ink [overflow-wrap:anywhere]">
                        {v}
                      </span>
                    </div>
                  ))}
                  {e.link && (
                    <Link href={auditHref(e)} className="mt-0.5 justify-self-start text-[13px] font-bold text-accent">
                      {AUDIT_LINK_LABEL[e.link]} →
                    </Link>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {list.length === 0 && (
          <div className="border-t border-hair px-5 py-9 text-center">
            <div className="text-[15px] font-bold text-ink">조건에 맞는 기록이 없어요</div>
            <p className="mt-1.5 text-[13px] text-dim">기간을 넓히거나 필터를 바꿔 보세요.</p>
          </div>
        )}
        {list.length > limit && (
          <div className="border-t border-hair px-[18px] py-3 text-center">
            <button
              type="button"
              onClick={() => setLimit((l) => l + PAGE)}
              className="inline-flex h-9 items-center rounded-control border border-hair bg-bg px-3.5 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            >
              더 보기 · {list.length - limit}건 남음
            </button>
          </div>
        )}
      </section>

      <Toast text={toast} />
    </main>
  );
}

/** 처리 기록 바로가기 — 대신 올리기는 대상 이름으로 탭을 골라요 ("선수 · " → 선수 탭, "클랜 · " · "모집 글 · " → 클랜 탭) */
function auditHref(e: AuditEntry) {
  if (e.link !== "managed") return `/admin/${e.link}`;
  if (e.target.startsWith("선수 · ")) return "/admin/managed?tab=players";
  if (e.target.startsWith("클랜 · ") || e.target.startsWith("모집 글 · ")) return "/admin/managed?tab=clans";
  return "/admin/managed";
}
