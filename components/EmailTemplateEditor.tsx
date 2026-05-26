"use client";

import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import { Node as TipTapNode, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { useEffect, useRef, useState } from "react";
import { C, R, SH } from "@/lib/design-tokens";
import { Icon } from "@/components/ui";

const VARIABLES = [
  { id: "candidateName", label: "Candidate Name", sample: "Aanya Sharma" },
  { id: "roleTitle", label: "Role Title", sample: "Senior Engineer" },
  { id: "companyName", label: "Company Name", sample: "Acme Corp" },
  { id: "interviewLink", label: "Interview Link", sample: "https://aperture.app/i/abc123" },
  { id: "expiryDate", label: "Expiry Date", sample: "May 28, 2026" },
] as const;

const SAMPLES: Record<string, string> = Object.fromEntries(
  VARIABLES.map((v) => [v.id, v.sample])
);

function tokensToMentions(html: string): string {
  return html.replace(
    /\{\{(candidateName|roleTitle|companyName|interviewLink|expiryDate)\}\}/g,
    (_, id) => {
      const label = VARIABLES.find((v) => v.id === id)?.label ?? id;
      return `<span data-type="variable" data-id="${id}" data-label="${label}">${label}</span>`;
    }
  );
}

const VARIABLE_PILL_STYLE = [
  "display:inline-block",
  "padding:1px 8px",
  "margin:0 1px",
  "border-radius:9999px",
  "background:#EFF6FF",
  "color:#1D4ED8",
  "font-size:12px",
  "font-weight:600",
  "line-height:1.4",
  "border:1px solid #DBEAFE",
  "white-space:nowrap",
].join(";");

const VariableNode = TipTapNode.create({
  name: "variable",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-id"),
        renderHTML: (attrs) => (attrs.id ? { "data-id": attrs.id } : {}),
      },
      label: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-label"),
        renderHTML: (attrs) => (attrs.label ? { "data-label": attrs.label } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-type="variable"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const label =
      VARIABLES.find((v) => v.id === node.attrs.id)?.label ??
      node.attrs.label ??
      node.attrs.id ??
      "";
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-type": "variable",
        style: VARIABLE_PILL_STYLE,
      }),
      label,
    ];
  },
  renderText({ node }) {
    return `{{${node.attrs.id}}}`;
  },
});

function fillSamples(html: string): string {
  return html.replace(
    /\{\{(candidateName|roleTitle|companyName|interviewLink|expiryDate)\}\}/g,
    (_, id) => SAMPLES[id] ?? ""
  );
}

function ToolbarBtn({
  active,
  onClick,
  children,
  title,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{
        padding: "6px 10px",
        borderRadius: R.sm,
        border: "none",
        background: active ? C.primaryLight : "transparent",
        color: active ? C.primary : C.textSec,
        cursor: "pointer",
        fontSize: 13,
        fontWeight: 600,
        fontFamily: "inherit",
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        transition: "background 0.12s",
      }}
      onMouseEnter={(e) => {
        if (!active) e.currentTarget.style.background = C.borderLight;
      }}
      onMouseLeave={(e) => {
        if (!active) e.currentTarget.style.background = "transparent";
      }}
    >
      {children}
    </button>
  );
}

function VariableMenu({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          padding: "6px 10px",
          borderRadius: R.sm,
          border: `1px solid ${C.border}`,
          background: open ? C.primaryLight : C.surface,
          color: open ? C.primary : C.textSec,
          cursor: "pointer",
          fontSize: 13,
          fontWeight: 500,
          fontFamily: "inherit",
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          transition: "all 0.12s",
        }}
      >
        <Icon name="plus" size={14} />
        Insert variable
        <Icon name="chevron-down" size={12} />
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 10,
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: R.md,
            boxShadow: SH.lg,
            padding: 6,
            minWidth: 200,
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {VARIABLES.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                editor
                  .chain()
                  .focus()
                  .insertContent([
                    {
                      type: "variable",
                      attrs: { id: v.id, label: v.label },
                    },
                    { type: "text", text: " " },
                  ])
                  .run();
                setOpen(false);
              }}
              style={{
                padding: "8px 10px",
                borderRadius: R.sm,
                border: "none",
                background: "transparent",
                color: C.text,
                cursor: "pointer",
                fontSize: 13,
                fontFamily: "inherit",
                textAlign: "left",
                display: "flex",
                flexDirection: "column",
                gap: 2,
                transition: "background 0.1s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = C.borderLight)}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <span style={{ fontWeight: 500 }}>{v.label}</span>
              <span style={{ fontSize: 11, color: C.textTer }}>
                e.g. {v.sample}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LinkBtn({ editor }: { editor: Editor }) {
  return (
    <ToolbarBtn
      title="Add link"
      active={editor.isActive("link")}
      onClick={() => {
        const prev = editor.getAttributes("link").href as string | undefined;
        const url = window.prompt("URL (use {{interviewLink}} for the dynamic link):", prev ?? "https://");
        if (url === null) return;
        if (url === "") {
          editor.chain().focus().extendMarkRange("link").unsetLink().run();
          return;
        }
        editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
      }}
    >
      <Icon name="link" size={14} />
    </ToolbarBtn>
  );
}

export function EmailTemplateEditor({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) {
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const lastEmittedRef = useRef<string>(value);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        horizontalRule: false,
        blockquote: false,
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { style: "color:#3B82F6;text-decoration:underline;" },
      }),
      VariableNode,
    ],
    content: tokensToMentions(value || ""),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        style: [
          "min-height:360px",
          "padding:18px 20px",
          "outline:none",
          "font-size:14px",
          "line-height:1.65",
          "color:#0F172A",
        ].join(";"),
      },
    },
    onUpdate({ editor }) {
      const html = editor.getText({ blockSeparator: "\n" }).length === 0 && editor.isEmpty
        ? ""
        : toBackendHtml(editor);
      lastEmittedRef.current = html;
      onChange(html);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedRef.current) return;
    editor.commands.setContent(tokensToMentions(value || ""), { emitUpdate: false });
    lastEmittedRef.current = value;
  }, [value, editor]);

  if (!editor) {
    return (
      <div
        style={{
          minHeight: 220,
          borderRadius: R.md,
          border: `1.5px solid ${C.border}`,
          background: C.surface,
        }}
      />
    );
  }

  return (
    <div
      style={{
        borderRadius: R.md,
        border: `1.5px solid ${C.border}`,
        background: C.surface,
        transition: "border-color 0.15s",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "6px 8px",
          borderBottom: `1px solid ${C.borderLight}`,
          background: C.bg,
          flexWrap: "wrap",
          borderTopLeftRadius: R.md - 1,
          borderTopRightRadius: R.md - 1,
        }}
      >
        <ToolbarBtn
          title="Bold"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <span style={{ fontWeight: 700 }}>B</span>
        </ToolbarBtn>
        <ToolbarBtn
          title="Italic"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <span style={{ fontStyle: "italic" }}>I</span>
        </ToolbarBtn>
        <LinkBtn editor={editor} />
        <ToolbarBtn
          title="Bulleted list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <Icon name="list" size={14} />
        </ToolbarBtn>

        <div style={{ width: 1, height: 20, background: C.border, margin: "0 4px" }} />

        <VariableMenu editor={editor} />

        <div style={{ flex: 1 }} />

        <div
          style={{
            display: "inline-flex",
            background: C.borderLight,
            borderRadius: R.sm,
            padding: 2,
          }}
        >
          {(["edit", "preview"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              style={{
                padding: "4px 10px",
                fontSize: 12,
                fontWeight: 500,
                border: "none",
                borderRadius: R.sm,
                cursor: "pointer",
                fontFamily: "inherit",
                background: mode === m ? C.surface : "transparent",
                color: mode === m ? C.text : C.textSec,
                boxShadow: mode === m ? SH.sm : "none",
                transition: "all 0.12s",
              }}
            >
              {m === "edit" ? "Edit" : "Preview"}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      {mode === "edit" ? (
        <div
          style={{ background: C.surface }}
          onClick={() => editor.chain().focus().run()}
        >
          <EditorContent
            editor={editor}
            style={{ cursor: "text" }}
            data-placeholder={placeholder}
          />
          {editor.isEmpty && placeholder && (
            <div
              style={{
                position: "relative",
                marginTop: -360,
                padding: "18px 20px",
                color: C.textTer,
                fontSize: 14,
                lineHeight: 1.65,
                pointerEvents: "none",
              }}
            >
              {placeholder}
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            padding: "18px 20px",
            background: C.surface,
            minHeight: 360,
            fontSize: 14,
            lineHeight: 1.65,
            color: C.text,
            borderBottomLeftRadius: R.md - 1,
            borderBottomRightRadius: R.md - 1,
          }}
          dangerouslySetInnerHTML={{ __html: fillSamples(toBackendHtml(editor)) || `<p style="color:${C.textTer};margin:0;">Nothing to preview yet.</p>` }}
        />
      )}
    </div>
  );
}

function toBackendHtml(editor: Editor): string {
  // Variable nodes render as styled label spans in the editor; swap them
  // back to `{{varName}}` tokens. Attribute order from TipTap isn't stable,
  // so match the span first then pull data-id from inside.
  const html = editor.getHTML();
  return html.replace(
    /<span\b[^>]*\bdata-type="variable"[^>]*>[\s\S]*?<\/span>/g,
    (match) => {
      const idMatch = /\bdata-id="([^"]+)"/.exec(match);
      return idMatch ? `{{${idMatch[1]}}}` : match;
    }
  );
}
