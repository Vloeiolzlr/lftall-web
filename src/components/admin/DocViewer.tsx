"use client";

import { useEffect, useState } from "react";
import { VerifyDoc } from "@/lib/admin-verify";

const extTone = (ext: string) => (ext === "PDF" ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink");
const tool =
  "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-control border border-hair bg-bg px-2.5 text-[13px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2 disabled:cursor-default disabled:opacity-40 disabled:hover:border-hair disabled:hover:bg-bg";

// 제출 서류 목록 + 뷰어. 서류·쪽이 바뀌면 종이가 페이드로 다시 나타납니다.
// 서버 모드: doc.url (/api/admin/uploads/{id}) 을 그대로 씁니다 — 관리자 쿠키로 열면 5분짜리 서명 URL 로 이동.
// PDF 는 브라우저 PDF 뷰어(<iframe>, #page=N), 이미지는 <img>. 목업은 url 이 없어 자리표시만 보입니다.
export function DocViewer({ docs, wide, uploadedAt }: { docs: VerifyDoc[]; wide: boolean; uploadedAt: string }) {
  const [idx, setIdx] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState<string | null>(null); // 못 불러온 docId

  // 다른 신청으로 바뀌면 처음으로
  useEffect(() => {
    setIdx(0);
    setPage(1);
    setZoom(100);
    setFailed(null);
  }, [docs]);

  const doc = docs[Math.min(idx, docs.length - 1)];
  if (!doc) return null;
  const isImg = doc.ext !== "PDF";
  const pg = Math.min(page, doc.pages);
  const bump = () => setTick((t) => t + 1);

  return (
    <div className={`grid items-start gap-3 ${wide ? "grid-cols-[232px_minmax(0,1fr)]" : "grid-cols-1"}`}>
      <div role="tablist" aria-label="제출 서류" className="grid content-start gap-1.5">
        {docs.map((d, i) => {
          const on = i === idx;
          return (
            <button
              key={d.docId}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setIdx(i);
                setPage(1);
                bump();
              }}
              className={`flex w-full items-center gap-2.5 rounded-control border px-3 py-2.5 text-left transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
                on ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg"
              }`}
            >
              <span className={`tabular flex h-9 w-9 flex-none items-center justify-center rounded-md text-[13px] font-extrabold ${extTone(d.ext)}`}>{d.ext}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-ink">{d.type}</span>
                <span className="tabular mt-0.5 block text-[13px] text-dim">
                  {d.ext === "PDF" ? `${d.pages}쪽 · ` : ""}
                  {d.sizeLabel}
                </span>
              </span>
              <span className="tabular flex-none text-[13px] font-bold text-dim">{String(i + 1).padStart(2, "0")}</span>
            </button>
          );
        })}
      </div>

      <div className="grid min-w-0 overflow-hidden rounded-card border border-hair bg-surface">
        <div className="flex flex-wrap items-center gap-2 border-b border-hair bg-bg px-3 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className={`tabular flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-extrabold ${extTone(doc.ext)}`}>{doc.ext}</span>
            <span className="tabular min-w-0 truncate text-[15px] font-semibold text-ink">{doc.fileName}</span>
          </div>
          {/* 640px 미만: 쪽 · 확대 · 새 창은 파일 이름 아래 한 줄로 */}
          <div className="flex items-center gap-1.5 max-sm:w-full max-sm:justify-between sm:flex-none">
            {doc.pages > 1 && (
              <div className="flex items-center gap-1">
                <button type="button" aria-label="이전 쪽" disabled={pg <= 1} onClick={() => { setPage(pg - 1); bump(); }} className={tool}>‹</button>
                <span className="tabular min-w-11 text-center text-[13px] font-bold text-ink">{pg} / {doc.pages}</span>
                <button type="button" aria-label="다음 쪽" disabled={pg >= doc.pages} onClick={() => { setPage(pg + 1); bump(); }} className={tool}>›</button>
              </div>
            )}
            {/* 확대 · 축소는 640px 미만에서 숨김 (휴대폰은 손가락으로 확대) */}
            <div className="flex items-center gap-1 max-sm:hidden">
              <button type="button" aria-label="축소" disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)} className={tool}>−</button>
              <span className="tabular min-w-11 text-center text-[13px] font-bold text-ink">{zoom}%</span>
              <button type="button" aria-label="확대" disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)} className={tool}>+</button>
            </div>
            {doc.url ? (
              <a href={doc.url} target="_blank" rel="noreferrer" className={`${tool} whitespace-nowrap`}>새 창 ↗</a>
            ) : (
              <button type="button" disabled className={`${tool} whitespace-nowrap`}>새 창 ↗</button>
            )}
          </div>
        </div>

        <div className="h-[340px] overflow-auto bg-surface-2 p-3 sm:h-[420px] sm:p-6">
          <div
            key={`${doc.docId}-${pg}-${tick}`}
            className="mx-auto grid max-w-full place-items-center rounded border border-hair bg-bg shadow-[0_6px_20px_rgba(16,16,16,.08)] transition-[width] duration-[250ms] ease-lfall"
            style={{
              width: Math.round((isImg ? 520 : 420) * (zoom / 100)),
              aspectRatio: isImg ? "4 / 3" : "1 / 1.414",
              animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both",
            }}
          >
            {doc.url && failed !== doc.docId ? (
              isImg ? (
                // eslint-disable-next-line @next/next/no-img-element -- 서명 URL 로 이동하는 관리자 전용 주소라 next/image 최적화를 쓰지 않음
                <img src={doc.url} alt={doc.type} onError={() => setFailed(doc.docId)} className="h-full w-full object-contain" />
              ) : (
                <iframe src={`${doc.url}#page=${pg}`} title={`${doc.type} ${pg}쪽`} className="h-full w-full rounded" />
              )
            ) : (
              <div className="grid justify-items-center gap-1.5 p-5 text-center">
                <span className="text-[15px] font-bold text-ink">{doc.type}</span>
                <span className="tabular text-[13px] text-dim">
                  {failed === doc.docId
                    ? "서류를 불러오지 못했어요 · 새 창으로 열어 보세요"
                    : isImg
                      ? "이미지 원본이 여기에 표시됩니다"
                      : `${pg}쪽 · 서류 원본이 여기에 표시됩니다`}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="tabular flex flex-wrap gap-x-3.5 gap-y-1.5 border-t border-hair bg-bg px-3 py-2.5 text-[13px] text-dim">
          <span>{doc.ext === "PDF" ? `${doc.pages}쪽 · ` : ""}{doc.sizeLabel}</span>
          <span>{uploadedAt} 업로드</span>
          <span className="ml-auto">개인정보는 확인 후 외부에 저장하지 마세요</span>
        </div>
      </div>
    </div>
  );
}
