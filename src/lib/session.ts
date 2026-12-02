"use client";

// 토큰 보관 위치를 한 곳으로 모아둡니다.
// MVP 는 localStorage, 이후 httpOnly 쿠키로 옮길 때 이 파일만 고치면 됩니다.
import { useEffect, useState } from "react";
import { ApiError, AuthTokens, USE_MOCK, auth } from "./api";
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

export type SessionUser = { role: UserRole; name: string; email: string; initial: string; avatarUrl?: string };

function toUser(t: AuthTokens | null): SessionUser | null {
  if (!t) return null;
  // 서버가 user 를 아직 안 내려주면 역할별 기본 표시
  const name = t.user?.displayName ?? (t.role === "ORG" ? "내 구단" : "내 계정");
  return {
    role: t.role,
    name,
    email: t.user?.email ?? "",
    initial: t.role === "ORG" ? name.replace(/\s/g, "").slice(0, 2).toUpperCase() : name.slice(0, 1).toUpperCase(),
    avatarUrl: t.user?.avatarUrl,
  };
}

/** 진짜 로그인 상태는 서버 쿠키(lftall_session)예요. 브라우저 저장소는 헤더 표시용 사본이라
 *  페이지를 처음 열 때 한 번 GET /api/auth/me 로 맞춥니다.
 *  - 소셜 로그인 직후: 저장소가 비어 있어도 쿠키가 있으니 채움
 *  - 쿠키가 만료 · 로그아웃됨(401): 저장소도 비움
 *  - 서버가 꺼져 있는 등 다른 실패: 그대로 둠 */
let syncing: Promise<void> | null = null;
function syncWithServer() {
  if (USE_MOCK) return;
  syncing ??= auth
    .me()
    .then((me) => {
      const prev = readSession();
      const next: AuthTokens = { ...prev, accessToken: prev?.accessToken ?? "", role: me.role, user: me.user };
      if (JSON.stringify(prev) !== JSON.stringify(next)) saveSession(next);
    })
    .catch((e) => {
      if (e instanceof ApiError && e.status === 401 && readSession()) clearSession();
    });
}

/** 로그아웃 — 서버 세션 · 쿠키를 지우고 저장소도 비웁니다. 서버가 실패해도 화면에서는 로그아웃 */
export async function logout() {
  if (!USE_MOCK) await auth.logout().catch(() => {});
  syncing = null;
  clearSession();
}

/** 헤더 등에서 쓰는 로그인 상태. 첫 렌더는 null(서버와 동일) → 마운트 후 실제 값으로 바뀝니다. */
export function useSessionUser() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setUser(toUser(readSession()));
    sync();
    setReady(true);
    syncWithServer();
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
  // 주최자 (#142) — 대회 게시판 (#122)
  return role === "ORG" ? "/me/org" : role === "HOST" ? "/tournaments" : "/postings";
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
