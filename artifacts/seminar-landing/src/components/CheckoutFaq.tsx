import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

type FaqBlock = string | { list: string[] };

interface FaqEntry {
  q: string;
  a: FaqBlock[];
}

const faqs: FaqEntry[] = [
  {
    q: "一般人怎麼用 AI 賺錢？",
    a: [
      "很多人以為 AI 賺錢就是學會一個工具，其實不是。AI 就像電鑽——沒有人靠買電鑽賺錢，而是用電鑽去完成工程賺錢。",
      "同樣的道理，ChatGPT、Suno、Replit 本身都不會讓你賺錢。真正讓你賺錢的，是你利用 AI 解決別人的問題。例如：",
      {
        list: [
          "幫店家做網站",
          "幫企業做 AI 客服",
          "幫講師建立會員系統",
          "幫公司製作短影音",
          "幫品牌生成廣告素材",
          "幫傳統產業導入自動化流程",
        ],
      },
      "當你能替別人節省時間、節省人力、增加收入時，自然就有人願意付錢給你。所以 AI 不是收入來源，AI 是放大收入的工具。",
    ],
  },
  {
    q: "上完這堂課可以賺錢嗎？",
    a: [
      "我不會跟你說「報名就一定賺錢」，因為那是不負責任的承諾，就像健身教練不能保證每個人都能練成六塊肌。但我可以保證一件事：你會知道如何從零開始打造一套屬於自己的 AI 商業系統。",
      "很多人上課最大的問題是——學了一堆工具、看了上百支影片，結果不知道怎麼變現。所以我們課程最重要的不是教工具，而是帶你走完完整流程：",
      {
        list: [
          "第一步：找到自己的定位",
          "第二步：找到市場需求",
          "第三步：打造產品",
          "第四步：建立網站",
          "第五步：建立收款系統",
          "第六步：建立 AI 客服",
          "第七步：建立流量來源",
          "第八步：把整套流程自動化",
        ],
      },
      "當這套系統開始運作時，你就不再只是學 AI 的人，而是開始建立自己的 AI 事業。",
    ],
  },
  {
    q: "這套系統到底可以學到什麼？",
    a: [
      "如果用一句話來形容：你學到的不是 AI，而是「一人公司模式」。",
      "以前創業需要老闆、業務、客服、設計、工程師、行銷人員；現在很多工作都可以透過 AI 協助完成。所以你會學到：",
      {
        list: [
          "如何找到可以變現的市場",
          "如何把自己的知識變成商品",
          "如何建立網站與會員系統",
          "如何建立線上課程平台",
          "如何建立 AI 客服",
          "如何建立自動收款系統",
          "如何製作基礎 AI 短影音內容",
          "如何建立個人品牌",
          "如何把服務包裝成高價值商品",
          "如何運用 AI 提高工作效率",
          "如何把副業逐步變成事業",
        ],
      },
      "我們不是在教一個工具，而是在教一個人如何利用 AI 建立自己的商業模式。如果你只是想學 ChatGPT，YouTube 上有很多免費教學；但如果你想知道如何從 0 開始建立一套可以持續運作的 AI 收入系統，那這堂課會比較適合你。",
    ],
  },
  {
    q: "除了課程費用，還會有其他費用嗎？",
    a: [
      "除了課程費用之外，可能會產生的費用主要只有一項：Replit AI 月租費用。這是你直接向 Replit 官方訂閱的服務費，由 Replit 官方收取，不是支付給我，也不經過我的平台。因為 Replit AI 本身就像一位 AI 工程師，負責幫你產生程式、修改功能、部署網站，所以需要有自己的帳號與方案。",
      "至於我整理好的功能模組庫、模板庫與教學資源，這部分不需要另外付費。只要是課程學員，都會直接開放給你使用，例如：",
      {
        list: [
          "預約系統模組",
          "會員系統模組",
          "電子報模組",
          "金流模組",
          "AI 客服模組",
          "各種商業應用模板",
        ],
      },
      "簡單來說：課程費用（一次）支付給我；Replit AI 月租費（自行決定是否訂閱）支付給 Replit 官方。",
      "未來如果你要使用自己的網域名稱，或第三方服務（例如 Email 發信、簡訊服務等），才可能依需求產生額外費用，但這些都不是課程必須購買的項目。大部分學員一開始只要準備課程費用＋Replit AI 月租方案，就可以開始建立自己的網站或系統了。",
    ],
  },
  {
    q: "你提供的是公版網站模板嗎？",
    a: [
      "不是。我提供的比較像是「AI 功能模組庫」。這些模組是我從 Replit AI 實際開發過程中，把常用功能一個一個拆解出來整理而成，目的就是讓大家不用每次都從零開始生成，浪費大量 Token 與時間。",
      "當你需要預約系統、會員系統、電子報系統、線上金流、AI 客服、課程系統、購物車系統時，不需要全部重做，只要把需要的功能模組安裝到你的 Replit AI 專案裡，就能直接使用。",
      "所以每位學員做出來的網站其實都不一樣——有人做預約型網站、有人做會員平台、有人做線上課程系統、有人做電商網站、有人做公司形象官網。就像蓋房子：一般模板＝給你一棟已經蓋好的樣品屋；我們提供的模組庫＝給你一套完整建材庫，你可以依需求自由組裝。",
      "最大的好處是：",
      {
        list: [
          "不需要從零開始生成",
          "大幅節省 Replit AI Token 成本",
          "開發速度快很多",
          "功能可以自由組合擴充",
          "後續新增功能也更方便",
        ],
      },
      "因此你拿到的不是一個固定公版網站，而是一套可以自由組裝、持續擴充的 AI 網站開發模組庫。",
    ],
  },
];

function FaqAnswer({ blocks }: { blocks: FaqBlock[] }) {
  return (
    <div className="space-y-3">
      {blocks.map((block, i) =>
        typeof block === "string" ? (
          <p key={i} className="text-sm text-muted-foreground leading-relaxed">
            {block}
          </p>
        ) : (
          <ul key={i} className="space-y-1.5 pl-1">
            {block.list.map((item, j) => (
              <li key={j} className="flex items-start gap-2 text-sm text-muted-foreground leading-relaxed">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

function CheckoutFaqItem({ entry, index }: { entry: FaqEntry; index: number }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`rounded-xl border transition-colors duration-300 ${open ? "bg-card border-primary/30" : "bg-card/50 border-border hover:border-primary/20"}`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left px-5 py-4 flex items-center justify-between gap-4"
      >
        <span className="font-bold text-foreground text-sm sm:text-base">
          Q{index + 1}　{entry.q}
        </span>
        <ChevronDown
          className={`w-5 h-5 text-muted-foreground shrink-0 transition-transform duration-300 ${open ? "rotate-180 text-primary" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 pt-1">
              <FaqAnswer blocks={entry.a} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function CheckoutFaq() {
  return (
    <div className="max-w-2xl mx-auto mt-16">
      <div className="text-center mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">
          常見<span className="text-primary">問題</span>
        </h2>
        <div className="w-20 h-1.5 bg-gradient-to-r from-primary to-accent mx-auto rounded-full" />
      </div>
      <div className="space-y-3">
        {faqs.map((entry, i) => (
          <CheckoutFaqItem key={i} entry={entry} index={i} />
        ))}
      </div>
    </div>
  );
}
