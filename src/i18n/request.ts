import { headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale, LOCALE_HEADER } from "./config";

// 서버에서 화면을 그릴 때 쓸 언어와 번역 파일을 고릅니다 (L-1, #133).
// 언어는 middleware 가 붙인 헤더로 알아요 — 주소에 [locale] 폴더를 만들지 않는 방식이라 화면 파일을 옮기지 않아도 됩니다.
// next.config.mjs 의 createNextIntlPlugin() 이 이 파일을 찾아 씁니다.
export default getRequestConfig(async () => {
  const fromHeader = headers().get(LOCALE_HEADER);
  const locale = isLocale(fromHeader) ? fromHeader : DEFAULT_LOCALE;
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    // 시간은 서버가 UTC 로 주고, 화면은 한국 시간으로 보여 줍니다 (지금과 같게)
    timeZone: "Asia/Seoul",
  };
});
