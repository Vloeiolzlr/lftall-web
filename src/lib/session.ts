"use client";

// 토큰 보관 위치를 한 곳으로 모아둡니다.
// MVP 는 localStorage, 이후 httpOnly 쿠키로 옮길 때 이 파일만 고치면 됩니다.
import { useEffect, useState } from "react";
import { AuthTokens } from "./api";
import { UserRole } from "./types";

const KEY = "lfall-session";
/** 같은 탭에서 로그인·로그아웃하면 헤더가 바로 바뀌도록 알립니다 (다른 탭은 storage 이벤트) */
const EVENT = "lftall:session";

export function saveSession(t: AuthTokens) {
  window.localStorage.setItem(KEY, JSON.stringify(t));
  window.dispatchEvent(new Event(EVENT));
}

export function readSession(): AuthTokens | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AuthTokens) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export type SessionUser = { role: UserRole; name: string; email: string; initial: string };

function toUser(t: AuthTokens | null): SessionUser | null {
  if (!t) return null;
  // 서버가 user 를 아직 안 내려주면 역할별 기본 표시
  const name = t.user?.displayName ?? (t.role === "ORG" ? "내 구단" : "내 계정");
  return {
    role: t.role,
    name,
    email: t.user?.email ?? "",
    initial: t.role === "ORG" ? name.replace(/\s/g, "").slice(0, 2).toUpperCase() : name.slice(0, 1).toUpperCase(),
  };
}

/** 헤더 등에서 쓰는 로그인 상태. 첫 렌더는 null(서버와 동일) → 마운트 후 실제 값으로 바뀝니다. */
export function useSessionUser() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setUser(toUser(readSession()));
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return { user, ready };
}

/** 로그인 직후 이동할 경로 — 역할별 분기 지점을 한 곳에 둡니다. */
export function landingPathFor(role: UserRole) {
  return role === "ORG" ? "/me/org" : "/postings";
}

/** ?next= 로 받은 복귀 경로 검증 — 같은 오리진의 절대 경로만 허용합니다(오픈 리다이렉트 방지). */
export function safeNextPath(next: string | null | undefined) {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

/** 로그인 성공 후 이동할 곳: ?next= 가 있으면 그쪽, 없으면 역할별 기본 화면 */
export function postLoginPath(role: UserRole, next?: string | null) {
  return safeNextPath(next) ?? landingPathFor(role);
}
