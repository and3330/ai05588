import React from "react";
import { Search, ChevronDown, Monitor, Globe, Wrench, Shield, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface FaqItem {
  id: string;
  q: string;
  a: string;
}

interface FaqCategory {
  title: string;
  icon: React.ElementType;
  color: string;
  items: FaqItem[];
}

const FAQ_DATA: FaqCategory[] = [
  {
    title: "Replit 基本操作",
    icon: Monitor,
    color: "text-blue-600 bg-blue-50 border-blue-200",
    items: [
      {
        id: "q1",
        q: "右鍵檢視原始碼可以拿到完整程式碼嗎？",
        a: "不行。右鍵查看原始碼只能看到前端的 HTML，完整的程式碼包含後端邏輯、API 串接、資料庫設定，這些都在 Replit 後台裡，沒辦法從瀏覽器直接取得。",
      },
      {
        id: "q2",
        q: "子網頁怎麼建立？",
        a: "不用自己動手。直接告訴 Replit AI：「幫我加一個『關於我』的子頁面，要有導覽列可以點進去」，AI 就會幫你建好。",
      },
      {
        id: "q3",
        q: "Replit 的程式碼可以搬到新專案嗎？",
        a: "可以。把舊專案的程式碼複製，貼給新專案的 Replit AI 說：「幫我把這份程式碼整合進新專案」，AI 會幫你整合好。",
      },
      {
        id: "q4",
        q: "版本控制怎麼做？",
        a: "用 Replit 內建的 Checkpoints 功能。每次做重大修改前 AI 會自動存檔，改壞了直接點 Checkpoints 回復就好，不用學 GitHub 也可以應付大部分情況。",
      },
      {
        id: "q5",
        q: "Replit 專案可以刪除嗎？",
        a: "建議不要刪。就算網站已經串接自己的網域上線了，之後想修改內容還是要回到 Replit 裡改，刪了就沒辦法修改了。",
      },
    ],
  },
  {
    title: "網域與部署",
    icon: Globe,
    color: "text-green-600 bg-green-50 border-green-200",
    items: [
      {
        id: "q6",
        q: "在 Replit 做好網站後，要怎麼用自己的網域？",
        a: "在 Replit 的 Deploy 設定裡，有一個「Custom Domain」選項，把你買的網域填進去，按照指示設定 DNS 就完成了，不需要把專案搬到其他地方。",
      },
      {
        id: "q7",
        q: "網站部署後，更新內容要怎麼做？",
        a: "在 Replit 裡修改完，重新點 Deploy 就會更新到線上版本，網址不會改變。",
      },
      {
        id: "q8",
        q: "Replit 免費版可以部署上線嗎？",
        a: "免費版可以部署，但有流量限制。如果你的網站開始有比較多訪客，建議升級到付費方案，每月約 $25 美元，穩定性和速度都會更好。",
      },
    ],
  },
  {
    title: "特殊功能與 API",
    icon: Wrench,
    color: "text-purple-600 bg-purple-50 border-purple-200",
    items: [
      {
        id: "q9",
        q: "生圖網站、自動寫文章這些功能也可以用 Replit 做嗎？",
        a: "可以，做法跟一般網站一樣，就是告訴 Replit AI 你要什麼功能，它幫你串接對應的 API：\n\n• 生圖功能 → 串接即夢、Seedream 等生圖 API\n• 自動寫文章 → 串接 Claude 或 ChatGPT 的 API\n• AI 客服 → 串接對話 API 放在網站右下角",
      },
      {
        id: "q10",
        q: "底層 API 是什麼？我需要自己去申請嗎？",
        a: "底層 API 就是直接跟 AI 公司拿的原始連接，比透過第三方平台便宜很多。課程裡我會直接把我在用的底層 API 商用套件給你，不用自己去研究申請流程，拿到就可以直接放進你的網站用。",
      },
      {
        id: "q11",
        q: "APP 要怎麼做？",
        a: "有兩種方式：\n\n• 簡單版：用 Replit 做好網站，手機瀏覽器打開就有 APP 的感覺\n• 正式 APP：把網站封裝成 PWA（漸進式網頁應用），一樣在 Replit 裡操作，可以讓用戶「安裝」到手機桌面",
      },
    ],
  },
  {
    title: "資安問題",
    icon: Shield,
    color: "text-red-600 bg-red-50 border-red-200",
    items: [
      {
        id: "q12",
        q: "API Key 可以貼在 Replit AI 的對話框裡嗎？",
        a: "不行。API Key 要存在 Replit 的 Secrets（環境變數）裡，不要直接貼在對話框或程式碼裡，避免外洩。",
      },
      {
        id: "q13",
        q: "Replit 的專案預設是公開的嗎？",
        a: "是的，預設是公開。記得在專案設定裡改成私人，保護你的程式碼和 API Key。",
      },
      {
        id: "q14",
        q: "客戶資料存在哪裡比較安全？",
        a: "不要存在 Replit 本身，要串接到外部資料庫，例如 Supabase 或 Google Sheets。這樣就算 Replit 有問題，你的客戶資料也不會跟著消失。",
      },
    ],
  },
  {
    title: "學習相關",
    icon: GraduationCap,
    color: "text-amber-600 bg-amber-50 border-amber-200",
    items: [
      {
        id: "q15",
        q: "完全不會寫程式可以學嗎？",
        a: "可以。這套課程的核心就是「用說的讓 AI 幫你做」，你不需要看懂程式碼，只需要知道你要什麼功能，告訴 AI 就好。",
      },
      {
        id: "q16",
        q: "手機可以操作 Replit 嗎？",
        a: "可以，但建議用電腦。因為同時要看程式碼、預覽畫面、跟 AI 對話，螢幕太小會很擠。熟悉之後做小修改可以用手機，第一次學建議用電腦。",
      },
      {
        id: "q17",
        q: "課程影片可以重複看嗎？",
        a: "可以，永久觀看。而且課程每個月會更新，AI 工具變化很快，我會持續把最新的東西補進來。",
      },
      {
        id: "q18",
        q: "卡關了怎麼辦？",
        a: "三個方法：\n\n① 把錯誤訊息截圖，直接貼給 Replit AI 說「幫我修這個錯誤」\n② 換一個 AI 試試，同樣的問題有時候換個 AI 就解決了\n③ 到課程社群發問，我每天早上 10-12 點回覆",
      },
    ],
  },
];

function AccordionItem({ item, isOpen, onToggle, highlight }: { item: FaqItem; isOpen: boolean; onToggle: () => void; highlight: string }) {
  const highlightText = (text: string) => {
    if (!highlight) return text;
    const regex = new RegExp(`(${highlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
    const parts = text.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-200 text-yellow-900 rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <div className="border border-border/60 rounded-xl overflow-hidden bg-white hover:shadow-sm transition-shadow">
      <button
        onClick={onToggle}
        className="w-full flex items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/30"
      >
        <ChevronDown
          className={cn(
            "w-4 h-4 mt-1 text-muted-foreground transition-transform duration-200 flex-shrink-0",
            isOpen && "rotate-180"
          )}
        />
        <span className="font-semibold text-foreground text-sm leading-relaxed">
          {highlightText(item.q)}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="px-5 pb-4 pl-12">
              <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                {highlightText(item.a)}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FaqPage() {
  const [search, setSearch] = React.useState("");
  const [openItems, setOpenItems] = React.useState<Set<string>>(new Set());

  const toggleItem = (id: string) => {
    setOpenItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredCategories = React.useMemo(() => {
    if (!search.trim()) return FAQ_DATA;
    const keyword = search.trim().toLowerCase();
    return FAQ_DATA.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.q.toLowerCase().includes(keyword) ||
          item.a.toLowerCase().includes(keyword)
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [search]);

  React.useEffect(() => {
    if (search.trim()) {
      const allIds = new Set<string>();
      filteredCategories.forEach((cat) => cat.items.forEach((item) => allIds.add(item.id)));
      setOpenItems(allIds);
    } else {
      setOpenItems(new Set());
    }
  }, [search]);

  const totalResults = filteredCategories.reduce((sum, cat) => sum + cat.items.length, 0);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-foreground">學員常見問答</h1>
        <p className="text-sm text-muted-foreground mt-1">
          課程操作、部署、API、資安、學習相關的常見問題都在這裡
        </p>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜尋問題，例如：API Key、網域、部署..."
          className="w-full pl-11 pr-4 py-3 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground bg-muted px-2 py-1 rounded-lg"
          >
            清除
          </button>
        )}
      </div>

      {search && (
        <p className="text-xs text-muted-foreground mb-4">
          找到 <span className="font-bold text-foreground">{totalResults}</span> 個相關問題
        </p>
      )}

      {filteredCategories.length === 0 ? (
        <div className="text-center py-16">
          <Search className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">找不到相關問題</p>
          <p className="text-sm text-muted-foreground mt-1">試試其他關鍵字，或到課程社群發問</p>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredCategories.map((cat) => {
            const colorClasses = cat.color.split(" ");
            const textColor = colorClasses[0];
            const bgColor = colorClasses[1];
            const borderColor = colorClasses[2];
            return (
              <div key={cat.title}>
                <div className="flex items-center gap-3 mb-4">
                  <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center border", bgColor, borderColor)}>
                    <cat.icon className={cn("w-4.5 h-4.5", textColor)} />
                  </div>
                  <h2 className="text-lg font-bold text-foreground">{cat.title}</h2>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {cat.items.length} 題
                  </span>
                </div>
                <div className="space-y-2">
                  {cat.items.map((item) => (
                    <AccordionItem
                      key={item.id}
                      item={item}
                      isOpen={openItems.has(item.id)}
                      onToggle={() => toggleItem(item.id)}
                      highlight={search.trim()}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
