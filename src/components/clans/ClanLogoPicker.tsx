"use client";

// 클랜 로고 고르기 · 바꾸기 · 지우기 (lftall-api #118) — 클랜 등록 · 클랜 관리 설정 · 관리자 대신 만들기 공용.
// 고르면 바로 CLAN_LOGO 로 올리고 주소만 들고 있어요. 클랜 등록은 봇 초대로 디스코드에 다녀오면 화면이 새로 열려서
// File 은 사라지지만 주소는 임시 저장에 남길 수 있어요. 로고가 없으면 게임 로고(없으면 태그)를 보여 줍니다.
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ApiError, uploadFile } from "@/lib/api";
import { gameLogoOf } from "@/components/EntityAvatar";

const MAX = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

/** 로고 칸 — 올린 로고 → 게임 로고(흰 바탕) → 태그 글자 */
export function ClanLogoTile({ url, game, tag, className = "" }: { url?: string | null; game?: string | null; tag?: string; className?: string }) {
  const base = `flex flex-none items-center justify-center overflow-hidden border border-hair ${className}`;
  if (url) {
    return (
      <span className={`${base} bg-bg`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }
  const logo = gameLogoOf(game);
  if (logo) {
    return (
      <span aria-hidden className={`${base} bg-white`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" className="h-full w-full object-contain p-[15%]" />
      </span>
    );
  }
  return <span className={`${base} tabular bg-surface-2 text-[13px] font-extrabold tracking-[.04em] text-dim`}>{tag || "—"}</span>;
}

export function ClanLogoPicker({
  value,
  onChange,
  game,
  tag,
  token = null,
  disabled = false,
  hint,
}: {
  /** 올린 로고 주소 (없으면 null) */
  value: string | null;
  onChange: (url: string | null) => void;
  /** 로고가 없을 때 보여 줄 게임 (대표 팀) */
  game?: string | null;
  tag?: string;
  token?: string | null;
  /** 클랜장이 아니면 보기만 */
  disabled?: boolean;
  hint?: string;
}) {
  const t = useTranslations("clanLogo");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file?: File | null) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError(t("errType"));
    if (file.size > MAX) return setError(t("errSize"));
    setError(null);
    setBusy(true);
    try {
      onChange(await uploadFile(token, file, "CLAN_LOGO"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("errUpload"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-3.5">
      <ClanLogoTile url={value} game={game} tag={tag} className="h-16 w-16 rounded-card" />
      <div className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">
          {t("label")} <span className="font-medium text-dim">{t("optional")}</span>
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-dim">{hint ?? t("hint")}</span>
        {error && <span className="mt-1 block text-[13px] font-semibold text-danger">{error}</span>}
      </div>
      {!disabled && (
        <div className="flex flex-none flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
          <label
            className={`relative inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}
          >
            {busy ? t("uploading") : value ? t("change") : t("pick")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {value && !busy && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                onChange(null);
              }}
              className="text-[13px] font-semibold text-dim hover:text-danger"
            >
              {t("remove")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
