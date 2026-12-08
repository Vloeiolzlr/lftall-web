"use client";

import { useEffect, useState } from "react";
import { getAdminApplicationNotificationLogs, getAdminMemberNotificationLogs, getAdminNotificationLogs } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import {
  ADMIN_NOTIFICATION_LOG_LIMIT,
  AdminDelivery,
  AdminNotificationLog,
  DELIVERY_REASON_LABEL,
  DELIVERY_STATUS_LABEL,
  DeliveryChannel,
  DeliveryStatus,
  NOTIFICATION_KIND_LABEL,
  NotificationKind,
  deliveryText,
} from "@/lib/admin-notification-logs";

/*
 * 관리자 알림 발송 기록 (lftall-api #179) — 사이트 알림 한 건 = 한 줄, DM · 이메일 결과 배지.
 * 줄을 누르면 실패 원문 · 시도 횟수 · 보낸 시각 · 받은 이메일이 펼쳐져요. 열람은 처리 기록에 안 남아요.
 * - AdminNotificationLogsBoard: /admin/notification-logs 「알림 발송 기록」 전체 페이지
 * - MemberNotificationLogs: 회원 관리 상세 「알림 기록」
 * - ApplicationAlertLine: 지원서 창의 "구단에 알림" 한 줄
 */

const ROLE_LABEL: Record<string, string> = { PLAYER: "선수", ORG: "구단", HOST: "주최자", ADMIN: "관리자" };
const CHIP_TONE: Record<DeliveryStatus, string> = {
  SENT: "bg-accent-soft text-accent",
  FAILED: "bg-danger-soft text-danger",
  PENDING: "border border-hair text-ink",
  SKIPPED: "bg-surface-2 text-dim",
};
const box = "rounded-control border border-dashed border-hair p-3.5 text-[13px]";

function DeliveryChip({ label, d }: { label: string; d?: AdminDelivery }) {
  if (!d) return <span className="rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-dim">{label} -</span>;
  return (
    <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${CHIP_TONE[d.status]}`}>
      {label} {deliveryText(d)}
    </span>
  );
}

function DeliveryDetail({ label, d }: { label: string; d?: AdminDelivery }) {
  return (
    <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-2 text-[13px]">
      <span className="font-semibold text-dim">{label}</span>
      {!d ? (
        <span className="text-dim">이 알림은 {label} 대상이 아니에요</span>
      ) : (
        <span className="min-w-0 break-words text-ink">
          {DELIVERY_STATUS_LABEL[d.status]}
          {d.reason ? ` · ${DELIVERY_REASON_LABEL[d.reason]}` : ""}
          {d.attempts > 0 ? ` · ${d.attempts}번 시도` : ""}
          {d.sentAt ? ` · ${adminTime(d.sentAt, true)} 보냄` : ""}
          {d.to ? ` · ${d.to}` : ""}
          {d.error && <span className="mt-0.5 block font-mono text-[12px] text-danger">{d.error}</span>}
        </span>
      )}
    </div>
  );
}

/** 목록 — showMember = 받는 회원 이름 · 역할 · 이메일 표시 (회원 상세 안에서는 끔) */
export function NotificationLogRows({ list, showMember = true }: { list: AdminNotificationLog[]; showMember?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="grid border-t border-hair">
      {list.map((l) => {
        const isOpen = open === l.notificationId;
        return (
          <div key={l.notificationId} className="border-b border-hair">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : l.notificationId)}
              aria-expanded={isOpen}
              className="grid w-full grid-cols-[96px_minmax(0,1fr)] items-start gap-3 py-3 text-left transition-[background-color] duration-200 ease-lfall hover:bg-surface"
            >
              <span className="tabular text-[13px] text-dim" suppressHydrationWarning>
                {adminTime(l.at)}
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-ink">{NOTIFICATION_KIND_LABEL[l.kind]}</span>
                  <span className="truncate text-[15px] font-semibold text-ink">{l.title}</span>
                </span>
                {showMember && (
                  <span className="mt-[3px] block truncate text-[13px] text-dim">
                    {[l.member.name, ROLE_LABEL[l.member.role] ?? l.member.role, l.member.email].filter(Boolean).join(" · ")}
                  </span>
                )}
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className={`rounded-badge px-[7px] py-px text-[13px] font-bold ${l.read ? "bg-surface-2 text-dim" : "bg-accent-soft text-accent"}`}>
                    사이트 {l.read ? "읽음" : "안 읽음"}
                  </span>
                  <DeliveryChip label="DM" d={l.dm} />
                  <DeliveryChip label="이메일" d={l.email} />
                </span>
              </span>
            </button>
            {isOpen && (
              <div className="ml-0 grid gap-1.5 pb-3 sm:ml-[108px]">
                <DeliveryDetail label="DM" d={l.dm} />
                <DeliveryDetail label="이메일" d={l.email} />
                <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-2 text-[13px]">
                  <span className="font-semibold text-dim">링크</span>
                  <span className="min-w-0 break-all text-dim">{l.href}</span>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const KINDS: ["" | NotificationKind, string][] = [["", "전체 종류"], ...(Object.entries(NOTIFICATION_KIND_LABEL) as [NotificationKind, string][])];
const CHANNELS: ["" | DeliveryChannel, string][] = [["", "DM · 이메일"], ["DM", "DM"], ["EMAIL", "이메일"]];
const RESULTS: ["" | DeliveryStatus, string][] = [["", "모든 결과"], ["FAILED", "실패"], ["SKIPPED", "안 보냄"], ["PENDING", "보내는 중"], ["SENT", "보냄"]];

function Chips<T extends string>({ items, value, onPick }: { items: [T, string][]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([v, label]) => (
        <button
          key={v || "ALL"}
          type="button"
          onClick={() => onPick(v)}
          aria-pressed={value === v}
          className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
            value === v ? "border-ink bg-ink text-bg" : "border-hair bg-surface text-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** /admin/notification-logs 「알림 발송 기록」 — 최근 90일, 최근 알림순 200건 + 검색 · 종류 · 채널 · 결과 거르기 */
export function AdminNotificationLogsBoard() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"" | NotificationKind>("");
  const [channel, setChannel] = useState<"" | DeliveryChannel>("");
  const [result, setResult] = useState<"" | DeliveryStatus>("");
  const [list, setList] = useState<AdminNotificationLog[] | null>(null);
  const [error, setError] = useState(false);

  // 입력이 멈추고 0.3초 뒤에 검색
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().slice(0, 100)), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let alive = true;
    setError(false);
    getAdminNotificationLogs(null, { q: query || undefined, kind: kind || undefined, channel: channel || undefined, result: result || undefined })
      .then((r) => alive && setList(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [query, kind, channel, result]);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-[22px] font-extrabold tracking-[-0.02em] text-ink">알림 발송 기록</h1>
        <p className="mt-1 text-[13px] text-dim">
          최근 90일 · 최근 알림순 최대 {ADMIN_NOTIFICATION_LOG_LIMIT}건. 실패는 서버가 1분 · 5분 · 30분 뒤 자동으로 다시 보내요.
        </p>
      </div>
      <input
        type="search"
        value={q}
        maxLength={100}
        onChange={(e) => setQ(e.target.value)}
        placeholder="받는 회원 이름 · 이메일 · 알림 제목"
        aria-label="알림 기록 검색"
        className="h-11 w-full max-w-[420px] rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
      />
      <div className="grid gap-2">
        <Chips items={RESULTS} value={result} onPick={setResult} />
        <Chips items={CHANNELS} value={channel} onPick={setChannel} />
        <Chips items={KINDS} value={kind} onPick={setKind} />
      </div>
      {list && <span className="tabular text-[13px] text-dim">{list.length}건</span>}

      {error ? (
        <p className={`${box} text-danger`}>알림 기록을 불러오지 못했어요.</p>
      ) : !list ? (
        <p className={`${box} text-dim`}>불러오는 중…</p>
      ) : list.length === 0 ? (
        <p className={`${box} text-dim`}>맞는 알림이 없습니다.</p>
      ) : (
        <NotificationLogRows list={list} />
      )}
    </div>
  );
}

const MEMBER_PREVIEW = 5;

/** 회원 관리 상세 「알림 기록」 — 최근 5건, 「더 보기」로 전부(최대 200건) */
export function MemberNotificationLogs({ memberId }: { memberId: string }) {
  const [list, setList] = useState<AdminNotificationLog[] | null>(null);
  const [error, setError] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let alive = true;
    setList(null);
    setError(false);
    setAll(false);
    getAdminMemberNotificationLogs(null, memberId)
      .then((r) => alive && setList(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [memberId]);

  const shown = list && !all ? list.slice(0, MEMBER_PREVIEW) : list;
  return (
    <section>
      <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
        <h3 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">알림 기록</h3>
        {list && <span className="tabular text-[13px] text-dim">최근 90일 {list.length}건</span>}
      </div>
      {error ? (
        <p className={`${box} text-danger`}>알림 기록을 불러오지 못했어요.</p>
      ) : !shown ? (
        <p className={`${box} text-dim`}>불러오는 중…</p>
      ) : shown.length === 0 ? (
        <p className={`${box} text-dim`}>받은 알림이 없습니다.</p>
      ) : (
        <>
          <NotificationLogRows list={shown} showMember={false} />
          {list && list.length > MEMBER_PREVIEW && !all && (
            <button type="button" onClick={() => setAll(true)} className="mt-2 text-[13px] font-semibold text-accent hover:underline">
              {list.length - MEMBER_PREVIEW}건 더 보기
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** 지원서 창 "구단에 알림" — 그 지원으로 구단에 간 「새 지원자」 알림의 사이트 · DM · 이메일 결과 */
export function ApplicationAlertLine({ applicationId }: { applicationId: string }) {
  const [list, setList] = useState<AdminNotificationLog[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    getAdminApplicationNotificationLogs(null, applicationId)
      .then((r) => alive && setList(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [applicationId]);

  return (
    <div>
      <div className="mb-1.5 text-[13px] font-semibold text-dim">구단에 알림</div>
      {error ? (
        <p className="text-[15px] text-danger">알림 기록을 불러오지 못했어요.</p>
      ) : !list ? (
        <p className="text-[15px] text-dim">불러오는 중…</p>
      ) : list.length === 0 ? (
        <p className="text-[15px] text-dim">기록 없음 (90일 지남 · 대신 올린 공고 등)</p>
      ) : (
        <NotificationLogRows list={list} showMember />
      )}
    </div>
  );
}
