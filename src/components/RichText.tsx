import { createElement, type ReactNode } from "react";
import parse, { domToReact, Element, type DOMNode, type HTMLReactParserOptions } from "html-react-parser";
import { LinkText } from "@/components/LinkText";
import { isRichHtml, RICH_CLASS, RICH_COLORS } from "@/lib/rich-text";

// 사용자가 쓴 글 보여 주기 (#111).
// - 편집기 HTML: 허용한 태그 · 속성만 그림 (서버 #136 이 이미 정리하지만 한 번 더). 나머지 태그는 벗기고 글만 남김
// - 예전 평문: 줄바꿈을 살리고 주소는 링크로 (LinkText)

const TAGS = new Set(["p", "br", "strong", "em", "u", "s", "h3", "ul", "ol", "li", "a", "span"]);
const DROP = new Set(["script", "style", "iframe", "object", "embed", "template", "noscript"]);
const COLORS = new Set<string>(RICH_COLORS.map((c) => c.value));

const options: HTMLReactParserOptions = {
  replace(node) {
    if (!(node instanceof Element)) return undefined; // 글자는 그대로 (React 가 이스케이프)
    const tag = node.name.toLowerCase();
    if (DROP.has(tag)) return <></>;
    const children = node.children.length ? domToReact(node.children as DOMNode[], options) : null;
    if (!TAGS.has(tag)) return <>{children}</>;
    if (tag === "br") return <br />;
    if (tag === "a") {
      const href = node.attribs.href ?? "";
      if (!/^https?:\/\//i.test(href)) return <>{children}</>;
      return (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc">
          {children}
        </a>
      );
    }
    if (tag === "span") {
      const color = node.attribs["data-color"];
      return COLORS.has(color) ? <span data-color={color}>{children}</span> : <>{children}</>;
    }
    return createElement(tag, null, children);
  },
};

export function RichText({ text, className = "" }: { text: string | null | undefined; className?: string }) {
  const v = text?.trim() ?? "";
  if (!v) return null;
  if (isRichHtml(v)) {
    return <div className={`${RICH_CLASS} ${className}`}>{parse(v, options) as ReactNode}</div>;
  }
  return (
    <div className={`whitespace-pre-line [overflow-wrap:anywhere] ${className}`}>
      <LinkText text={v} />
    </div>
  );
}
