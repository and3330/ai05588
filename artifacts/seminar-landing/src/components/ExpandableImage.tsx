import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, ZoomIn, ZoomOut } from "lucide-react";

export function ExpandableImage({ src, alt, title, width, height }: {
  src: string; alt: string; title: string; width: number; height: number;
}) {
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  return <Dialog.Root open={open} onOpenChange={value => { setOpen(value); setZoomed(false); }}>
    <Dialog.Trigger asChild>
      <button type="button" aria-label={`放大查看${title}`} className="group block w-full cursor-zoom-in rounded-2xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
        <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" className="block h-auto w-full rounded-2xl" />
        <span className="mt-2 flex items-center justify-center gap-1.5 text-sm font-bold text-primary"><ZoomIn aria-hidden className="h-4 w-4" />點擊圖片放大查看</span>
      </button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[150] bg-black/75" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-[151] flex max-h-[90dvh] w-[calc(100%-24px)] max-w-[1100px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-5">
          <Dialog.Title className="text-sm font-bold sm:text-lg">{title}</Dialog.Title>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" aria-pressed={zoomed} aria-label={zoomed ? "縮小圖片" : "進一步放大圖片"} onClick={() => setZoomed(value => !value)} className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2 text-sm font-bold text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              {zoomed ? <ZoomOut aria-hidden className="h-5 w-5" /> : <ZoomIn aria-hidden className="h-5 w-5" />}
              <span>{zoomed ? "縮小" : "放大"}</span>
            </button>
            <Dialog.Close aria-label="關閉圖片" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X aria-hidden className="h-5 w-5" /></Dialog.Close>
          </div>
        </header>
        <Dialog.Description className="shrink-0 px-4 py-2 text-xs text-muted-foreground">可按「放大」閱讀細節，滑動查看圖片；按 Esc、關閉鈕或背景即可關閉。</Dialog.Description>
        <div tabIndex={0} aria-label="圖片檢視區，可捲動查看細節" className="min-h-0 overflow-auto overscroll-contain bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
          <img src={src} alt={alt} width={width} height={height} draggable={false} className="block h-auto max-w-none" style={{ width: zoomed ? "200%" : "100%", minWidth: zoomed ? width : undefined }} />
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
