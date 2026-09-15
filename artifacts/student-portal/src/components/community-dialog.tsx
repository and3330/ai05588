import { ExternalLink, MessageCircle, Users } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const links = [
  { label: "加入 LINE", href: "https://lin.ee/xTi1XBz", icon: MessageCircle },
  { label: "加入 LINE 社群", href: "https://line.me/ti/g2/KLulAHwWZf5K35G9NQEpmumr2tdUvL47VcWbhw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default", icon: Users },
  { label: "加入 AI影音商戰平台", href: "https://line.me/ti/g2/4IPUT4Qj9zWIe5Osija8cyMFfzlBRS6a4H7vKQ?utm_source=invitation&utm_medium=link_copy&utm_campaign=default", icon: Users },
  { label: "加入 WhatsApp", href: "https://wa.me/85251648207", icon: MessageCircle },
  { label: "加入 WhatsApp 社群", href: "https://chat.whatsapp.com/Hpgyal1696G9mMUXuaBZRR", icon: Users },
];

export function CommunityDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>社群 &amp; 聯繫</DialogTitle>
          <DialogDescription>您想加入哪一個社群？請選擇下方入口。</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {links.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer"
              onClick={() => onOpenChange(false)}
              className="flex min-h-12 items-center gap-3 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <Icon className="h-5 w-5 shrink-0 text-primary" />
              <span className="flex-1">{label}</span>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}