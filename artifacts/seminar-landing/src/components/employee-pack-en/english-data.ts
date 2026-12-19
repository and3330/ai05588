// English copy for /ai-employee-pack-en. Mirrors the approved Chinese concept; wording adapted from the EN spec.
// Images live in public/images/employee-pack-preview-en/ (prepared separately; watermarks kept).

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const ALTERED = new Set(["04", "05", "10", "13", "14", "15", "16", "18", "19"]);
export const imgEn = (file: string) =>
  `${BASE}/images/employee-pack-preview-en/${ALTERED.has(file.slice(0, 2)) ? file.replace(/\.jpg$/, ".webp") : file}`;

export const NAV_EN = [
  { id: "start", label: "How to start" },
  { id: "flows", label: "Flows" },
  { id: "sample", label: "Preview a page" },
  { id: "skills", label: "Skills" },
  { id: "compare", label: "Basic vs Advanced" },
] as const;

export const SECTION_IDS_EN = ["hero", "delivery", "intro-video", "start", "flows", "sample", "skills", "adv", "compare", "get", "faq", "final"];

/** Separate English video; never reuse a Chinese narration automatically. */
export const INTRO_VIDEO_EN_URL = "https://gork.b-cdn.net/videos/grokbot-skillpack-sales-en-final-1080p-20261130.mp4";

export const HERO_FEATURES_EN: [string, string][] = [
  ["Step by step", "one task per page"],
  ["Illustrated", "a picture for every flow"],
  ["Stay in control", "review before sending"],
];

export type PtEn = { mark: string; title: string; body: string };

export const START_PTS_EN: PtEn[] = [
  { mark: "A", title: "Easiest: let your AI guide you", body: "Hand the files to your AI. It teaches you one step at a time. For keys, payments and posting, it stops and lets you do it yourself." },
  { mark: "B", title: "Follow the book: one flow at a time", body: "Start at Flow 0. Tick everything, then go to the next. Costs, the skill list and a word list are in the Appendix at the end. Look them up later." },
];

export type FlowEn = { file: string; tag: string; title: string; body: string; alt: string };

export const BASIC_FLOWS_EN: FlowEn[] = [
  { file: "05_flow0-overview.jpg", tag: "Flow 0", title: "Get ready: sign up and set up your company", body: "Sign up for the recommended tools, connect social accounts, set up a notebook and a folder.", alt: "Flow 0 overview picture" },
  { file: "06_flow1-overview.jpg", tag: "Flow 1", title: "Install skills", body: "Put 17 \"work instructions\" into Grok Bot.", alt: "Flow 1 overview picture" },
  { file: "07_flow2-overview.jpg", tag: "Flow 2", title: "Create AI employees", body: "Create the General Manager and the social media team.", alt: "Flow 2 overview picture" },
  { file: "08_flow3-overview.jpg", tag: "Flow 3", title: "Bind skills to employees", body: "Tell each employee which skills are theirs.", alt: "Flow 3 overview picture" },
  { file: "09_flow4-overview.jpg", tag: "Flow 4", title: "First test run", body: "Give the General Manager a small job and watch the company work.", alt: "Flow 4 overview picture" },
  { file: "10_flow5-overview.jpg", tag: "Flow 5", title: "Make images", body: "Employees make post images for you (price first).", alt: "Flow 5 overview picture" },
  { file: "11_flow6-overview.jpg", tag: "Flow 6", title: "Post and reply", body: "Posts and replies go out only after you say \"OK\".", alt: "Flow 6 overview picture" },
  { file: "12_other-platforms-overview.jpg", tag: "Also inside", title: "Other platforms", body: "How to connect other AI platforms, with alternative steps.", alt: "Other platforms overview picture" },
];

export const ADV_FLOWS_EN: FlowEn[] = [
  { file: "14_flow7-overview.jpg", tag: "Flow 7", title: "Find customers automatically", body: "Find leads and write sales emails; sent only after you approve.", alt: "Flow 7 overview picture" },
  { file: "15_flow8-overview.jpg", tag: "Flow 8", title: "Build Data Town", body: "Your own database + dashboard; all output is logged.", alt: "Flow 8 overview picture" },
  { file: "16_flow9-overview.jpg", tag: "Flow 9", title: "Make videos", body: "Outline, storyboard, review, edit, final video.", alt: "Flow 9 overview picture" },
  { file: "17_flow10-overview.jpg", tag: "Flow 10", title: "E-commerce product pages", body: "One product photo, six images, one full page.", alt: "Flow 10 overview picture" },
  { file: "18_flow11-overview.jpg", tag: "Flow 11", title: "Ad data and strategy", body: "See how others run ads, then write a strategy.", alt: "Flow 11 overview picture" },
  { file: "19_flow12-overview.jpg", tag: "Flow 12", title: "Run ads", body: "Ads start paused; they run only after you approve.", alt: "Flow 12 overview picture" },
];

export const SAMPLE_LEGEND_EN: [string, string][] = [
  ["Top", "Progress bar: which flow you are in."],
  ["Big number", "The step number and a short title, so you always know where you are."],
  ["How to do it", "A few small actions, in order."],
  ["Copy and paste", "The message you copy and paste to your AI."],
  ["You should see", "Tick each item. Move on only when everything is ticked."],
];

export type BatchEn = { title: string; count: number; summary: string };

export const BASIC_SKILLS_EN: BatchEn[] = [
  { title: "Batch 1 · Company rules", count: 7, summary: "For example: building your AI team from an org chart, the General Manager handing out jobs, turning requests into clear tickets, sending finished work for review and handover, checking and updating your knowledge base, one approval list for your decisions, and a one-page daily report." },
  { title: "Batch 2 · Social media", count: 9, summary: "For example: a copy style card so posts sound like you, social post drafts with fact-checks, knowledge-style carousel posts, debate-style Threads posts, keyword-triggered messages for comments, a log of every post, scheduling after you approve, reply drafts for comments and messages, and a weekly numbers report." },
  { title: "Batch 3 · Images", count: 1, summary: "For example: making post images with your own image-generation account. Your employee tells you the price first and only makes the image if you agree." },
];

export const ADV_SKILLS_EN: BatchEn[] = [
  { title: "Company operations", count: 6, summary: "For example: an opening setup guide, a connection checklist, taking requests from a chat tool, quarterly goals with weekly scoring, and building your own database dashboard that logs all work." },
  { title: "Admin and ads", count: 2, summary: "For example: organizing income, expenses, subscriptions and quote drafts, and drafting ad copy and budgets. It never pays for you, and ads run only after you approve." },
  { title: "Market and planning", count: 5, summary: "For example: finding target customers, building lead lists and outreach drafts, sales talks and easy-to-read columns, and planning short talking-head videos and their edit." },
  { title: "Video and design", count: 11, summary: "For example: script writing and structure review, shot breakdowns and character profiles, AI short-drama planning, text-to-video and image-to-video descriptions, keeping shots consistent, product visuals, and six-image product pages." },
  { title: "Finding customers", count: 3, summary: "For example: finding potential customers from public data, personal sales email drafts, and follow-up drafts. Nothing is sent until you agree, and follow-ups stop when they reply." },
];

export const ADV_UPDATE_NOTE_EN = "Ongoing updates. Updated versions are also emailed to existing Advanced buyers.";

export const COMPARE_ROWS_EN: [string, string, string][] = [
  ["Best for", "You want AI employees to help run your social media first", "Beyond social media, you also want to find customers and make videos, product images and ads"],
  ["Platform editions included", "GrokBot edition (PDF + ZIP)", "GrokBot + Claude Code editions, each with PDF + ZIP, for one price"],
  ["Flows", "Flows 0–6 (7)", "Flows 0–12 (13)"],
  ["Skills", "17", "44"],
  ["Departments", "1 marketing department, including social content and customer service", "3 departments"],
  ["Management", "General Manager → personal assistant + marketing department", "General Manager → personal assistant + governance reviewer, with 3 departments below"],
  ["AI employees", "7–14: 7 core roles plus platform teams", "22–29 depending on platforms, plus optional roles"],
  ["Prompts", "28", "Includes Basic content plus Advanced workflow prompts; no fixed total stated"],
  ["What you can do", "Topics, images, posts, scheduling, replies, inbox organization and analytics recommendations", "Everything in Basic + outreach, videos, product pages, market analysis and ad workflows"],
  ["Tools shown in the guide", "4; recommended tools inside, or connect your own systems", "6; recommended tools inside, or connect your own systems"],
  ["Picture guide PDF", "90 pages", "181 pages"],
  ["Other platforms", "Yes, with alternative setup steps", "Yes, with alternative setup steps"],
  ["Updates", "—", ADV_UPDATE_NOTE_EN],
];

export const GET_ITEMS_EN: [string, string, string][] = [
  ["1", "Picture guide PDF", "The guide for you: one step per page, with your license email printed on every page."],
  ["2", "Let AI guide you.txt", "The easiest way: let your AI walk you through it, one step at a time."],
  ["3", "Files for your AI", "Skill files and prompts for your AI to read. You don't need to open them yourself."],
];

export const FAQ_EN: { q: string; a: string }[] = [
  { q: "Why does the number of AI employees vary?", a: "Basic starts with 7 core roles. Each social platform adds 2 roles; using Facebook or Instagram adds 1 shared role. Threads alone means 9 roles; Threads, Instagram and Facebook means 14. Basic has 1 marketing department and 7–14 AI employees. Advanced has 3 departments and 22–29 AI employees, plus optional roles. These are AI work roles you set up using the guide, not human staff. Configuration depends on your platforms and needs. Posts, replies, emails and ads still follow your approval process." },
  { q: "Which two editions are included for one price?", a: "Advanced includes both GrokBot and Claude Code editions in your selected language. Each has a PDF guide and ZIP files, with no separate purchase needed. Basic includes the GrokBot edition. The two editions refer to platforms, not a merger of Basic and Advanced or a bilingual purchase. AI platform subscriptions and third-party tool fees are separate." },
  { q: "What else will I pay for?", a: "Subscriptions or usage fees for your AI platform and any connected tools are paid separately, under each platform's own terms. The guide recommends tools, and you can also connect your own systems. Before every image, your employee tells you the price and only makes it if you agree." },
  { q: "Will the AI employees post or reply on their own?", a: "The skills in this pack say that posts, replies, emails and ads are always drafts first, and go out only after you say \"OK\". At the start, we suggest checking each one before you approve it." },
  { q: "Does it work with GrokBot, Claude and Codex?", a: "Yes. Works with GrokBot (recommended), Claude and Codex. The skill files use a common format, and the guide demonstrates GrokBot. Employee setup, scheduling and integrations depend on each platform's features and permissions; the steps are not identical everywhere. AI platform and third-party tool fees are separate." },
  { q: "Can I share it with friends?", a: "It is for the buyer's own use or internal use within the buyer's company only. No resale, forwarding or public sharing." },
  { q: "Can I get a refund?", a: "Digital products are non-refundable once sold." },
];

export const FOOTER_EN = [
  "© AI大學 noncodingai.com | This page is a preview. Images carry a watermark. Do not reuse them.",
  "Platform and tool names mentioned on this page are trademarks of their respective owners. This product is not affiliated with or endorsed by them.",
  "Prices and platform rules: the official sites are what counts (checked November 2026).",
];
