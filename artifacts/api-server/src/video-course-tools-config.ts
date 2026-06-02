import type { AiToolDef, AiToolField } from "./ai-tools-config";
import { VIDEO_SKILL_PROMPTS } from "./video-skill-prompts";

export const VIDEO_COURSE_SLUG = "ai-video";

type VideoToolMeta = {
  id: string;
  name: string;
  description: string;
  category: string;
  fields: AiToolField[];
  imageInput?: "single" | "multiple";
  imageRequired?: boolean;
};

const CAT_CHAR = "角色 / 劇本 / 世界觀";
const CAT_IMAGE = "圖像提示詞";
const CAT_VIDEO = "影片提示詞";
const CAT_AUDIO = "聲音 / 音樂 / 歌詞";
const CAT_STYLE = "造型 / 妝容 / 設計";
const CAT_TEXT = "文字 / 社群內容";

const f = (name: string, label: string, placeholder: string, optional = false): AiToolField => ({
  name,
  label,
  placeholder,
  optional,
});

const VIDEO_TOOL_META: VideoToolMeta[] = [
  // 角色 / 劇本 / 世界觀
  {
    id: "character-bible-generator",
    name: "角色聖經產生器",
    description: "為你的角色建立完整設定檔：背景、性格、外貌、動機與人物弧線。",
    category: CAT_CHAR,
    fields: [
      f("concept", "角色構想", "例如：一位失憶的賞金獵人、開咖啡店的退役魔法師..."),
      f("story", "故事背景 / 世界觀（選填）", "例如：賽博龐克城市、架空王朝、現代校園...", true),
    ],
  },
  {
    id: "script-doctor-architect",
    name: "劇本醫生 × 結構架構師",
    description: "診斷並重構你的故事，強化三幕結構、角色目標與戲劇張力。",
    category: CAT_CHAR,
    fields: [
      f("story", "故事 / 劇本大綱", "貼上你的故事大綱或劇情段落，我會幫你做結構診斷與改寫建議"),
      f("goal", "你想加強的地方（選填）", "例如：節奏太慢、結局無力、角色動機不清...", true),
    ],
  },
  {
    id: "story-navigator-cannot-love",
    name: "故事導航：無法相愛",
    description: "以「無法相愛」母題引導的互動式情感故事與情節設計顧問。",
    category: CAT_CHAR,
    fields: [
      f("idea", "故事構想 / 情境", "描述你想發展的人物關係與處境，我會引導出情節與轉折"),
    ],
  },
  {
    id: "persona-georg-simmel",
    name: "人格化思想家：齊美爾",
    description: "化身社會學家齊美爾，以社會學視角解析現象、互動與現代性。",
    category: CAT_CHAR,
    fields: [
      f("topic", "你想探討的主題 / 現象", "例如：社群媒體上的陌生人、都市裡的孤獨、金錢與人際..."),
    ],
  },

  // 圖像提示詞
  {
    id: "prompt-master-general",
    name: "圖像提示詞大師（通用）",
    description: "把你的想法轉成高品質、可直接使用的 AI 繪圖提示詞（中英對照）。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "畫面構想", "描述你想生成的畫面：主體、場景、氛圍、風格..."),
    ],
  },
  {
    id: "prompt-master-portrait",
    name: "人像攝影提示詞大師",
    description: "產出專業人像攝影風格的提示詞：光線、鏡頭、構圖、情緒。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "人物 / 風格構想", "描述人物、服裝、情緒、拍攝風格..."),
    ],
    imageInput: "single",
  },
  {
    id: "prompt-master-character-sheet",
    name: "角色三視圖 / 設定表大師",
    description: "產出角色設定表（三視圖、表情、服裝）所需的提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("character", "角色描述", "描述角色外貌、服裝、風格；也可上傳參考圖"),
    ],
    imageInput: "single",
  },
  {
    id: "prompt-master-anime",
    name: "動漫風提示詞大師",
    description: "產出日系 / 動漫風格的高品質繪圖提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "畫面 / 角色構想", "描述角色、場景、動漫風格與氛圍..."),
    ],
    imageInput: "single",
  },
  {
    id: "prompt-master-otaku-sd",
    name: "二次元 Q版提示詞大師",
    description: "產出二次元、Q版 / SD 角色風格的繪圖提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "角色 / 畫面構想", "描述角色、表情、配件與 Q版風格..."),
    ],
  },
  {
    id: "prompt-master-hybrid-realism",
    name: "混合寫實提示詞大師",
    description: "產出寫實與風格化融合的高質感繪圖提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "畫面構想", "描述主體、寫實程度、風格融合方向..."),
    ],
    imageInput: "single",
  },
  {
    id: "prompt-master-manga-screentone",
    name: "漫畫網點提示詞大師",
    description: "產出黑白漫畫、網點（screentone）風格的繪圖提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "畫面 / 分鏡構想", "描述角色、情境、漫畫風格與網點質感..."),
    ],
  },
  {
    id: "prompt-master-scene-architect",
    name: "場景建築師提示詞大師",
    description: "產出場景、環境、空間設計的高品質繪圖提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "場景構想", "描述地點、時間、光線、氛圍與風格..."),
    ],
    imageInput: "single",
  },
  {
    id: "prompt-master-9panel-grid",
    name: "九宮格分鏡提示詞大師",
    description: "產出九宮格 / 多格分鏡的成套繪圖提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "主題 / 故事構想", "描述要拆成九格的主題、人物或情節..."),
    ],
  },
  {
    id: "prompt-master-image-editor",
    name: "AI 修圖指令大師",
    description: "上傳圖片並描述要怎麼改，產出精準的 AI 修圖 / 重繪指令。",
    category: CAT_IMAGE,
    fields: [
      f("editInstruction", "修改指令", "例如：換成黃昏光線、移除背景路人、改成水彩風格..."),
    ],
    imageInput: "single",
    imageRequired: true,
  },
  {
    id: "prompt-reverse-engineer",
    name: "提示詞反向工程師",
    description: "上傳一張圖片，反推出能重現它的完整 AI 繪圖提示詞。",
    category: CAT_IMAGE,
    fields: [
      f("focus", "想特別還原的重點（選填）", "例如：構圖、光線、材質、色調...", true),
    ],
    imageInput: "single",
    imageRequired: true,
  },
  {
    id: "toy-photography-architect",
    name: "公仔玩具攝影提示詞大師",
    description: "產出公仔 / 模型 / 玩具攝影風格的提示詞；可上傳商品參考圖。",
    category: CAT_IMAGE,
    fields: [
      f("idea", "商品 / 場景構想", "描述公仔、材質、場景與打光風格；也可上傳參考圖"),
    ],
    imageInput: "single",
  },

  // 影片提示詞
  {
    id: "prompt-master-text-to-video",
    name: "文生影提示詞架構師",
    description: "把影片構想轉成可直接使用的單鏡頭與多鏡頭電影級腳本（中英對照）。",
    category: CAT_VIDEO,
    fields: [
      f("idea", "影片構想", "描述你想拍的畫面、情節、氛圍與風格..."),
    ],
  },
  {
    id: "prompt-master-image-to-video",
    name: "圖生影視覺動態架構師",
    description: "上傳一張靜態圖（或描述畫面），產出兩組對比的動態運鏡提案。",
    category: CAT_VIDEO,
    fields: [
      f("motionIdea", "動態構想（選填）", "例如：想讓人物轉頭微笑、鏡頭緩緩推進...", true),
    ],
    imageInput: "single",
  },
  {
    id: "prompt-master-video-continuity",
    name: "動態連續性提示詞大師",
    description: "產出單區塊、音畫鎖定的多鏡頭連續性影片提示詞。",
    category: CAT_VIDEO,
    fields: [
      f("idea", "動態 / 情境構想", "描述你想生成的動態畫面與連續動作..."),
    ],
  },
  {
    id: "prompt-master-short-video",
    name: "短影音提示詞大師",
    description: "為短影音（Reels / Shorts / TikTok）產出吸睛的腳本與提示詞。",
    category: CAT_VIDEO,
    fields: [
      f("idea", "短影音主題", "描述主題、賣點、目標觀眾與想要的調性..."),
    ],
  },
  {
    id: "storyboard-director",
    name: "分鏡導演",
    description: "把腳本或構想拆解成專業分鏡表：景別、運鏡、動作與節奏。",
    category: CAT_VIDEO,
    fields: [
      f("script", "腳本 / 情節", "貼上腳本或描述情節，我會拆成分鏡表"),
    ],
  },

  // 聲音 / 音樂 / 歌詞
  {
    id: "ai-music-prompt-generator",
    name: "AI 音樂提示詞產生器",
    description: "為 Suno 等 AI 音樂模型產出風格、樂器、情緒與結構提示詞。",
    category: CAT_AUDIO,
    fields: [
      f("idea", "歌曲構想 / 情境", "描述曲風、情緒、使用情境或想致敬的風格..."),
      f("genre", "指定風格（選填）", "例如：city pop、lo-fi、史詩管弦、台語抒情...", true),
    ],
  },
  {
    id: "prompt-master-lyrics",
    name: "AI 作詞大師",
    description: "依主題與情緒創作歌詞，支援段落結構與押韻設計。",
    category: CAT_AUDIO,
    fields: [
      f("theme", "歌詞主題 / 故事", "描述想寫的主題、情緒與想傳達的訊息..."),
      f("style", "風格 / 語言（選填）", "例如：抒情中文、嘻哈、台語、英文...", true),
    ],
  },
  {
    id: "voice-design-director",
    name: "配音 / 聲音設計總監",
    description: "設計角色配音與聲音風格：音色、語速、情緒與情境提示詞。",
    category: CAT_AUDIO,
    fields: [
      f("idea", "角色 / 旁白構想", "描述角色個性、使用情境與想要的聲音感覺..."),
    ],
  },

  // 造型 / 妝容 / 設計
  {
    id: "costume-design-director",
    name: "服裝設計總監",
    description: "為角色或情境設計服裝造型方案；可上傳參考圖。",
    category: CAT_STYLE,
    fields: [
      f("character", "角色 / 情境描述", "描述角色、年代、場合與風格方向；也可上傳參考圖"),
    ],
    imageInput: "single",
  },
  {
    id: "prompt-master-makeup",
    name: "妝容設計提示詞大師",
    description: "產出妝容造型的提示詞：風格、色系、質感與場合；可上傳參考圖。",
    category: CAT_STYLE,
    fields: [
      f("idea", "妝容構想", "描述想要的妝容風格、場合與色系；也可上傳臉部 / 風格參考圖"),
    ],
    imageInput: "single",
  },

  // 文字 / 社群內容
  {
    id: "academic-columnist",
    name: "學術專欄作家",
    description: "把艱深的學術概念翻譯成生活化比喻，寫成好懂的科普專欄。",
    category: CAT_TEXT,
    fields: [
      f("topic", "主題 / 概念", "例如：量子糾纏、賽局理論、通膨、演算法偏誤..."),
      f("audience", "讀者對象（選填）", "例如：高中生、上班族、完全沒基礎的長輩...", true),
    ],
  },
  {
    id: "social-media-visual-designer",
    name: "社群視覺文案設計師",
    description: "為貼文產出視覺方向與配套文案：版面、風格、標題與 CTA。",
    category: CAT_TEXT,
    fields: [
      f("content", "貼文主題 / 內容", "描述要宣傳的內容、平台與目標受眾..."),
    ],
  },
];

export const VIDEO_COURSE_TOOLS: AiToolDef[] = VIDEO_TOOL_META.flatMap((m) => {
  const systemPrompt = VIDEO_SKILL_PROMPTS[m.id];
  if (!systemPrompt) {
    console.warn(`[video-tools] missing prompt for "${m.id}" — skipping`);
    return [];
  }
  return [
    {
      id: m.id,
      name: m.name,
      description: m.description,
      lessonNumber: 0,
      fields: m.fields,
      systemPrompt,
      category: m.category,
      requiredCourseSlug: VIDEO_COURSE_SLUG,
      imageInput: m.imageInput ?? "none",
      imageRequired: m.imageRequired ?? false,
    },
  ];
});

const VIDEO_TOOL_MAP = new Map(VIDEO_COURSE_TOOLS.map((t) => [t.id, t]));

export function getVideoToolById(id: string): AiToolDef | undefined {
  return VIDEO_TOOL_MAP.get(id);
}
