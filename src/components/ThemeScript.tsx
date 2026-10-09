// 첫 페인트 전에 .dark 를 적용해, 새로고침 때 밝은 화면이 번쩍이는 걸 막습니다.
export function ThemeScript() {
  const js = `(function(){try{var s=localStorage.getItem("lfall-theme");var d=s?s==="dark":matchMedia("(prefers-color-scheme: dark)").matches;var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
