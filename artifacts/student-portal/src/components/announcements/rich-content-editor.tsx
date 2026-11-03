import React from "react";
import { useEditor, EditorContent, Node, mergeAttributes, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import {
  Heading2, Heading3, Bold, Italic, Underline as UnderlineIcon, Strikethrough, List, ListOrdered,
  Quote, Link2, ImagePlus, ImageIcon, Video, Undo2, Redo2, Loader2,
} from "lucide-react";
import { isAllowedEmbed, toEmbedUrl } from "./announcement-content";

/** Block iframe node restricted to YouTube nocookie + Bunny Stream embeds. */
const EmbedIframe = Node.create({
  name: "embedIframe",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: null } };
  },
  parseHTML() {
    return [{ tag: "iframe[src]", getAttrs: (el) => (isAllowedEmbed((el as HTMLElement).getAttribute("src")) ? null : false) }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "iframe",
      mergeAttributes(HTMLAttributes, {
        allowfullscreen: "true",
        allow: "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen",
        loading: "lazy",
        referrerpolicy: "strict-origin-when-cross-origin",
        frameborder: "0",
      }),
    ];
  },
});

export async function uploadAnnouncementImage(file: File): Promise<string> {
  const res = await fetch("/api/admin/announcements/images", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.message || "圖片上傳失敗");
  return data.url as string;
}

function ToolButton({ onClick, active, disabled, title, children }: { onClick: () => void; active?: boolean; disabled?: boolean; title: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 ${active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [, force] = React.useReducer((x: number) => x + 1, 0);

  React.useEffect(() => {
    editor.on("transaction", force);
    return () => { editor.off("transaction", force); };
  }, [editor]);

  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("連結網址（留空移除連結）", prev || "https://");
    if (url === null) return;
    if (!url.trim() || url === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) { alert("僅支援 http(s) 或 mailto 連結"); return; }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const imageByUrl = () => {
    const url = window.prompt("圖片網址（https://）");
    if (!url) return;
    if (!/^https:\/\//i.test(url.trim())) { alert("圖片網址需以 https:// 開頭"); return; }
    editor.chain().focus().setImage({ src: url.trim() }).run();
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAnnouncementImage(file);
      editor.chain().focus().setImage({ src: url, alt: file.name }).run();
    } catch (err) {
      alert(err instanceof Error ? err.message : "圖片上傳失敗");
    } finally {
      setUploading(false);
    }
  };

  const insertVideo = () => {
    const input = window.prompt("貼上 YouTube 或 Bunny Stream 影片網址");
    if (!input) return;
    const src = toEmbedUrl(input);
    if (!src) { alert("目前僅支援 YouTube 與 Bunny Stream 影片"); return; }
    editor.chain().focus().insertContent({ type: "embedIframe", attrs: { src } }).run();
  };

  const sep = <span className="w-px h-5 bg-border mx-1" aria-hidden />;
  return (
    <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-border bg-muted/30 rounded-t-xl">
      <ToolButton title="標題 H2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="w-4 h-4" /></ToolButton>
      <ToolButton title="標題 H3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="w-4 h-4" /></ToolButton>
      {sep}
      <ToolButton title="粗體" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="w-4 h-4" /></ToolButton>
      <ToolButton title="斜體" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="w-4 h-4" /></ToolButton>
      <ToolButton title="底線" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><UnderlineIcon className="w-4 h-4" /></ToolButton>
      <ToolButton title="刪除線" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough className="w-4 h-4" /></ToolButton>
      {sep}
      <ToolButton title="項目清單" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="w-4 h-4" /></ToolButton>
      <ToolButton title="編號清單" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="w-4 h-4" /></ToolButton>
      <ToolButton title="引言" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className="w-4 h-4" /></ToolButton>
      {sep}
      <ToolButton title="連結" active={editor.isActive("link")} onClick={setLink}><Link2 className="w-4 h-4" /></ToolButton>
      <ToolButton title="上傳圖片" disabled={uploading} onClick={() => fileRef.current?.click()}>
        {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
      </ToolButton>
      <ToolButton title="圖片網址" onClick={imageByUrl}><ImageIcon className="w-4 h-4" /></ToolButton>
      <ToolButton title="嵌入影片（YouTube / Bunny）" onClick={insertVideo}><Video className="w-4 h-4" /></ToolButton>
      {sep}
      <ToolButton title="復原" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}><Undo2 className="w-4 h-4" /></ToolButton>
      <ToolButton title="重做" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}><Redo2 className="w-4 h-4" /></ToolButton>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={onFile} />
    </div>
  );
}

export function RichContentEditor({ value, onChange, className }: { value: string; onChange: (html: string) => void; className?: string }) {
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" } },
      }),
      Image,
      EmbedIframe,
    ],
    content: value,
    editorProps: {
      attributes: { class: `min-h-[220px] px-4 py-3 outline-none ${className || ""}` },
    },
    onUpdate: ({ editor }) => onChangeRef.current(editor.getHTML()),
  });

  if (!editor) return <div className="min-h-[260px] rounded-xl border border-border bg-muted/30 animate-pulse" />;
  return (
    <div className="rounded-xl border border-border bg-background focus-within:border-primary/50 transition-colors">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
