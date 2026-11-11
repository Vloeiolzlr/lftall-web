"use client";

import { useEffect, useRef } from "react";
import { EditorContent, Mark, mergeAttributes, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { isRichEmpty, RICH_CLASS, RICH_COLORS, richLength, toEditorHtml } from "@/lib/rich-text";

// 글 편집기 (#111) — Tiptap. 툴바는 사이트 디자인에 맞춰 직접 그린 버튼입니다.
// 저장 값은 HTML 문자열 (서버 #136 이 허용 태그만 남김). 비면 "".

/** 글자색 — <span data-color="red"> (서버가 허용하는 값만) */
const TextColor = Mark.create({
  name: "textColor",
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-color"),
        renderHTML: (attrs) => (attrs.color ? { "data-color": attrs.color } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-color]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});

type Props = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  /** 보이는 글자 수 제한 — 넘으면 숫자가 빨갛게 (저장은 서버가 400) */
  maxLength?: number;
  placeholder?: string;
  /** 편집 칸 최소 높이 (px) */
  minHeight?: number;
  /** 소제목 버튼 (짧은 칸에서는 끔) */
  headings?: boolean;
  /** 글자 수를 칸 아래에 보여 줄지 */
  showCount?: boolean;
};

export function RichTextEditor({
  id,
  value,
  onChange,
  maxLength,
  placeholder,
  minHeight = 120,
  headings = true,
  showCount = true,
}: Props) {
  const last = useRef(value);
  const editor = useEditor({
    immediatelyRender: false, // Next 서버 렌더링에서 어긋나지 않게
    extensions: [
      StarterKit.configure({
        heading: headings ? { levels: [3] } : false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          isAllowedUri: (url) => /^https?:\/\//i.test(url),
          HTMLAttributes: { rel: "noopener noreferrer nofollow ugc", target: "_blank" },
        },
      }),
      TextColor,
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    content: toEditorHtml(value),
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        class: `${RICH_CLASS} rich-editor px-3 py-2.5 text-[15px] leading-[1.7] text-ink outline-none`,
        style: `min-height:${minHeight}px`,
      },
    },
    onUpdate: ({ editor: e }) => {
      const html = e.isEmpty ? "" : e.getHTML();
      last.current = html;
      onChange(html);
    },
  });

  // 밖에서 값이 바뀌면 (불러오기 · 초기화) 편집기에 넣음
  useEffect(() => {
    if (!editor || value === last.current) return;
    last.current = value;
    editor.commands.setContent(toEditorHtml(value), { emitUpdate: false });
  }, [editor, value]);

  const count = richLength(value);
  const over = maxLength != null && count > maxLength;

  return (
    <div>
      <div className="overflow-hidden rounded-control border border-hair bg-bg focus-within:border-accent">
        {editor && <Toolbar editor={editor} headings={headings} />}
        <EditorContent editor={editor} />
        {!editor && (
          <div className="px-3 py-2.5 text-[15px] text-dim" style={{ minHeight }}>
            {isRichEmpty(value) ? placeholder : "불러오는 중…"}
          </div>
        )}
      </div>
      {showCount && maxLength != null && (
        <p className={`tabular mt-1 text-right text-[13px] ${over ? "font-semibold text-danger" : "text-dim"}`}>
          {count} / {maxLength}
          {over && " · 글자 수를 줄여 주세요"}
        </p>
      )}
    </div>
  );
}

function Toolbar({ editor, headings }: { editor: Editor; headings: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      link: e.isActive("link"),
      color: (e.getAttributes("textColor").color as string | undefined) ?? null,
    }),
  });

  const chain = () => editor.chain().focus();

  const setLink = () => {
    const prev = (editor.getAttributes("link").href as string | undefined) ?? "https://";
    const url = window.prompt("링크 주소 (https://…) — 비우면 링크를 지워요", prev);
    if (url === null) return;
    const t = url.trim();
    if (!t || t === "https://") {
      chain().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^https?:\/\//i.test(t)) {
      window.alert("http:// 나 https:// 로 시작하는 주소만 넣을 수 있어요");
      return;
    }
    if (editor.state.selection.empty && !s.link) {
      chain().insertContent({ type: "text", text: t, marks: [{ type: "link", attrs: { href: t } }] }).run();
    } else {
      chain().extendMarkRange("link").setLink({ href: t }).run();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-hair bg-surface-2 px-1.5 py-1">
      <Btn label="굵게" on={s.bold} onClick={() => chain().toggleBold().run()}>
        <b>B</b>
      </Btn>
      <Btn label="기울임" on={s.italic} onClick={() => chain().toggleItalic().run()}>
        <i className="font-serif">I</i>
      </Btn>
      <Btn label="밑줄" on={s.underline} onClick={() => chain().toggleUnderline().run()}>
        <u>U</u>
      </Btn>
      <Btn label="취소선" on={s.strike} onClick={() => chain().toggleStrike().run()}>
        <s>S</s>
      </Btn>
      <Sep />
      {RICH_COLORS.map((c) => (
        <Btn
          key={c.value}
          label={`글자색 ${c.label}`}
          on={s.color === c.value}
          onClick={() =>
            s.color === c.value
              ? chain().unsetMark("textColor").run()
              : chain().setMark("textColor", { color: c.value }).run()
          }
        >
          <span className="block h-3.5 w-3.5 rounded-full" style={{ background: c.hex }} />
        </Btn>
      ))}
      <Sep />
      {headings && (
        <Btn label="소제목" on={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
          <span className="text-[13px] font-bold">제목</span>
        </Btn>
      )}
      <Btn label="글머리 목록" on={s.bullet} onClick={() => chain().toggleBulletList().run()}>
        <span className="text-[13px] font-bold">• 목록</span>
      </Btn>
      <Btn label="번호 목록" on={s.ordered} onClick={() => chain().toggleOrderedList().run()}>
        <span className="text-[13px] font-bold">1. 목록</span>
      </Btn>
      <Btn label="링크" on={s.link} onClick={setLink}>
        <span className="text-[13px] font-bold">링크</span>
      </Btn>
    </div>
  );
}

function Btn({
  label,
  on,
  onClick,
  children,
}: {
  label: string;
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      onMouseDown={(e) => e.preventDefault()} // 누를 때 편집기 선택이 풀리지 않게
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded-[6px] px-1.5 text-[15px] transition-colors ${
        on ? "bg-accent-soft text-accent" : "text-dim hover:bg-surface hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="mx-1 h-5 w-px bg-hair" aria-hidden />;
}
