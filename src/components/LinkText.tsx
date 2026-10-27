// 사용자가 쓴 글 속 주소(http · https)를 누를 수 있는 링크로 바꿔요.
// 새 탭으로 열고, 남이 쓴 글이라 rel 에 nofollow · ugc 를 붙입니다. 끝에 붙은 문장부호는 링크에서 뺍니다.
const URL_RE = /https?:\/\/[^\s<>"'`]+/g;
const TRAIL_RE = /[.,!?;:'")\]}>~…。、」』]+$/;

// 서버가 빈 소개를 빼고 줄 때가 있어서 없는 값(null · undefined)은 빈 글로 봅니다
export function LinkText({ text: raw }: { text: string | null | undefined }) {
  const text = raw ?? "";
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const start = m.index ?? 0;
    const url = m[0].replace(TRAIL_RE, "");
    if (!url.includes("://") || url.length <= 8) continue;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <a
        key={start}
        href={url}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className="font-semibold text-accent underline underline-offset-2 [overflow-wrap:anywhere]"
      >
        {url}
      </a>,
    );
    last = start + url.length;
  }
  if (last === 0) return <>{text}</>;
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
