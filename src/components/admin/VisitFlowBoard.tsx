"use client";

// 관리자 「방문 흐름」 (#161, 서버 lftall-api #173) — 어느 화면으로 들어와 어디서 나가는지, 가입 · 지원까지 얼마나 가는지.
// 방문 = 같은 브라우저 탭에서 30분 안에 이어진 화면들. 로그인 · 언어는 방문의 첫 화면 기준.
// 처음에는 비로그인 방문만 보여 줘요 (로그인한 회원은 이미 가입한 사람이라 따로 봐요)
import { ReactNode, useEffect, useState } from "react";
import { getVisitFlow } from "@/lib/api";
import { exitRate, kstDate, pct, VisitFlow, VisitFlowQuery, VisitPageRow } from "@/lib/admin-visits";

type Range = 7 | 30 | 90;
type Who = "OUT" | "IN" | "ALL";
type Lang = "ALL" | "ko" | "en";

const RANGES: [Range, string][] = [
  [7, "7일"],
  [30, "30일"],
  [90, "90일"],
];
const WHOS: [Who, string][] = [
  ["OUT", "비로그인"],
  ["IN", "로그인"],
  ["ALL", "전체"],
];
const LANGS: [Lang, string][] = [
  ["ALL", "모든 언어"],
  ["ko", "한국어"],
  ["en", "영어"],
];

/** 화면 이름 — 모르는 경로는 경로 그대로 */
const PAGE_NAME: Record<string, string> = {
  "/": "홈",
  "/postings": "공고 목록",
  "/postings/:id": "공고 상세",
  "/postings/new": "공고 올리기",
  "/players": "선수 목록",
  "/players/:id": "선수 프로필",
  "/orgs": "구단 목록",
  "/orgs/:id": "구단 프로필",
  "/clans": "클랜",
  "/clans/:id": "클랜 프로필",
  "/tournaments": "대회 목록",
  "/tournaments/:id": "대회 상세",
  "/signup": "가입",
  "/signup/social": "소셜 가입",
  "/login": "로그인",
  "/about": "소개",
  "/notices": "공지",
  "/games/overwatch": "오버워치 게임 페이지",
  "/games/valorant": "발로란트 게임 페이지",
  "/games/lol": "LoL 게임 페이지",
};

const fmt = (n: number) => n.toLocaleString("ko-KR");
const pctText = (v: number | null) => (v === null ? "-" : `${v}%`);

function Chips<T extends string | number>({ label, value, items, onPick }: { label: string; value: T; items: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {items.map(([v, text]) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          onClick={() => onPick(v)}
          className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
            value === v ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-hair bg-surface p-4">
      <h2 className="m-0 text-[17px] font-bold text-ink">{title}</h2>
      {hint && <p className="m-0 mt-1 text-[14px] text-dim">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-card border border-hair bg-surface p-4">
      <p className="m-0 text-[14px] font-semibold text-dim">{label}</p>
      <p className="tabular m-0 mt-1 text-[24px] font-extrabold text-ink">{value}</p>
      {sub && <p className="m-0 mt-0.5 text-[13px] text-dim">{sub}</p>}
    </div>
  );
}

function PageName({ path }: { path: string }) {
  return (
    <span className="grid">
      <span className="font-semibold text-ink">{PAGE_NAME[path] ?? path}</span>
      {PAGE_NAME[path] && <span className="text-[13px] text-dim">{path}</span>}
    </span>
  );
}

/** 막대 한 줄 (가장 큰 값 대비) */
function Bar({ value, max }: { value: number; max: number }) {
  const w = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <span className="block h-2 w-full overflow-hidden rounded-full bg-bg" aria-hidden>
      <span className="block h-full rounded-full bg-accent-fill" style={{ width: `${w}%` }} />
    </span>
  );
}

function PageTable({ rows, cols }: { rows: VisitPageRow[]; cols: [string, (p: VisitPageRow) => string][] }) {
  if (rows.length === 0) return <p className="m-0 text-[15px] text-dim">아직 기록이 없어요.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-collapse text-[15px]">
        <thead>
          <tr className="text-left text-[13px] text-dim">
            <th className="py-2 pr-3 font-semibold">화면</th>
            {cols.map(([h]) => (
              <th key={h} className="py-2 pl-3 text-right font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.path} className="border-t border-hair">
              <td className="py-2 pr-3">
                <PageName path={p.path} />
              </td>
              {cols.map(([h, f]) => (
                <td key={h} className="tabular py-2 pl-3 text-right text-ink">
                  {f(p)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Funnel({ steps }: { steps: [string, number][] }) {
  const first = steps[0]?.[1] ?? 0;
  return (
    <ol className="m-0 grid list-none gap-3 p-0">
      {steps.map(([label, n], i) => (
        <li key={label} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-3 text-[15px]">
            <span className="font-semibold text-ink">
              {i + 1}. {label}
            </span>
            <span className="tabular text-ink">
              {fmt(n)}
              {i > 0 && (
                <span className="ml-2 text-[13px] text-dim">
                  앞 단계의 {pctText(pct(n, steps[i - 1][1]))} · 처음의 {pctText(pct(n, first))}
                </span>
              )}
            </span>
          </div>
          <Bar value={n} max={first} />
        </li>
      ))}
    </ol>
  );
}

export function VisitFlowBoard() {
  const [range, setRange] = useState<Range>(7);
  const [who, setWho] = useState<Who>("OUT");
  const [lang, setLang] = useState<Lang>("ALL");
  const [data, setData] = useState<VisitFlow | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    const q: VisitFlowQuery = {
      from: kstDate(range - 1),
      to: kstDate(0),
      ...(who === "ALL" ? {} : { loggedIn: who === "IN" }),
      ...(lang === "ALL" ? {} : { locale: lang }),
    };
    setData(null);
    setError(false);
    getVisitFlow(null, q)
      .then((d) => live && setData(d))
      .catch(() => live && setError(true));
    return () => {
      live = false;
    };
  }, [range, who, lang]);

  const byExits = data ? [...data.pages].sort((a, b) => b.exits - a.exits).slice(0, 15) : [];
  const byEntries = data ? [...data.pages].filter((p) => p.entries > 0).sort((a, b) => b.entries - a.entries).slice(0, 10) : [];
  const refMax = data ? Math.max(0, ...data.referrers.map((r) => r.visits)) : 0;

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Chips label="기간" value={range} items={RANGES} onPick={setRange} />
        <Chips label="로그인" value={who} items={WHOS} onPick={setWho} />
        <Chips label="언어" value={lang} items={LANGS} onPick={setLang} />
      </div>

      <p className="m-0 text-[15px] text-dim">
        방문은 같은 브라우저 탭에서 30분 안에 이어서 본 화면들이에요. 로그인 · 언어는 방문의 첫 화면 기준이고, 관리자 계정 · 검색 로봇은 빠져요.
      </p>

      {error && <p className="m-0 text-[15px] text-danger">불러오지 못했어요. 새로고침해 주세요.</p>}
      {!data && !error && <p className="m-0 text-[15px] text-dim">불러오는 중…</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="방문" value={fmt(data.visits)} sub={`${data.from} ~ ${data.to}`} />
            <Stat label="본 화면" value={fmt(data.views)} sub={`방문당 ${data.visits ? (data.views / data.visits).toFixed(1) : "-"}개`} />
            <Stat label="한 화면만 보고 나감" value={pctText(pct(data.bounces, data.visits))} sub={`${fmt(data.bounces)}번`} />
            <Stat label="가입 완료" value={fmt(data.signup.done)} sub={`방문의 ${pctText(pct(data.signup.done, data.signup.visits))}`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="많이 나간 화면" hint="그 화면을 마지막으로 보고 사이트를 떠난 방문이에요. 이탈률 = 나간 방문 ÷ 그 화면을 연 수">
              <PageTable
                rows={byExits}
                cols={[
                  ["나감", (p) => fmt(p.exits)],
                  ["이탈률", (p) => pctText(exitRate(p))],
                  ["연 수", (p) => fmt(p.views)],
                ]}
              />
            </Card>
            <Card title="처음 들어온 화면" hint="바로 나감 = 그 화면 하나만 보고 떠난 비율이에요.">
              <PageTable
                rows={byEntries}
                cols={[
                  ["들어옴", (p) => fmt(p.entries)],
                  ["바로 나감", (p) => pctText(pct(p.bounces, p.entries))],
                ]}
              />
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="가입 퍼널" hint="같은 방문 안에서 가입 화면까지 왔는지, 가입을 끝냈는지 봐요 (이메일 · 소셜).">
              <Funnel
                steps={[
                  ["방문", data.signup.visits],
                  ["가입 화면까지 옴", data.signup.signupPage],
                  ["가입 완료", data.signup.done],
                ]}
              />
            </Card>
            <Card title="공고 지원 퍼널" hint="공고 상세를 본 방문 중 지원 창을 열고, 지원을 끝낸 방문이에요. 지원은 로그인해야 해서 「전체」로 보면 정확해요.">
              <Funnel
                steps={[
                  ["공고 상세 봄", data.apply.postingPage],
                  ["지원 창 엶", data.apply.opened],
                  ["지원 완료", data.apply.done],
                ]}
              />
            </Card>
          </div>

          <Card title="들어온 곳" hint="방문의 첫 화면을 열기 직전에 있던 사이트예요. 「바로 들어옴」 = 주소 입력 · 즐겨찾기 · 앱 안 링크 등">
            {data.referrers.length === 0 ? (
              <p className="m-0 text-[15px] text-dim">아직 기록이 없어요.</p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {data.referrers.map((r) => (
                  <li key={r.host ?? "-"} className="grid grid-cols-[minmax(0,180px)_1fr_auto] items-center gap-3 text-[15px]">
                    <span className="truncate font-semibold text-ink">{r.host ?? "바로 들어옴"}</span>
                    <Bar value={r.visits} max={refMax} />
                    <span className="tabular text-ink">{fmt(r.visits)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {data.rawFrom !== data.from && (
            <p className="m-0 text-[14px] text-dim">
              들어온 곳 · 퍼널은 {data.rawFrom}부터예요. 자세한 기록은 90일만 남기고, 그 전은 화면별 합계만 남겨요.
            </p>
          )}
        </>
      )}
    </div>
  );
}
