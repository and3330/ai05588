import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Bot, User, Loader2, ArrowLeft, Plus, MessageSquare, Trash2, Sparkles, RotateCcw, BookOpen, Target, Lightbulb, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import { OptionalServiceNotice } from "@/components/ui/optional-service-notice";
import { TokenBillingInfo } from "@/components/ui/token-billing-info";
import {
  useListOpenaiConversations,
  useCreateOpenaiConversation,
  useGetOpenaiConversation,
  useDeleteOpenaiConversation,
  getListOpenaiConversationsQueryKey,
  getGetOpenaiConversationQueryKey,
  getGetMeQueryKey,
  useGetMe,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";


interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  streaming?: boolean;
}

const CAPABILITIES = [
  { icon: BookOpen, title: "作業檢查 & 優化", desc: "根據你提交的作業，給你個人化的修改建議", message: "請根據我提交的作業內容，幫我檢查並給我具體的優化建議" },
  { icon: Target, title: "定位 & 方向分析", desc: "幫你找到最適合的 AI 創業定位和目標客群", message: "根據我填寫的資料和作業，幫我分析一下我的 AI 創業定位方向，以及最適合服務的目標客群" },
  { icon: Lightbulb, title: "課程內容解答", desc: "針對課程內容提出問題，我會用課程知識回答你", message: "我對目前學到的課程內容有些疑問，可以先幫我整理一下我目前的學習進度嗎？" },
  { icon: TrendingUp, title: "變現策略建議", desc: "分析你的狀況，推薦適合的產品設計和收入模式", message: "以我目前填寫的定位和背景，幫我分析有哪些具體可行的變現方式和收入模式？" },
];

const QUICK_QUESTIONS = [
  { label: "🎯 幫我整理定位", message: "請根據我的作業內容，幫我整理一下我的 AI 創業定位方向" },
  { label: "👥 我適合幫助誰", message: "根據我的背景和技能，你覺得我最適合服務哪些客群？" },
  { label: "💰 我可以怎麼收錢", message: "以我目前的定位，有哪些具體的變現方式可以嘗試？" },
  { label: "📝 幫我優化作業", message: "請檢查我的作業內容，給我具體的優化建議" },
  { label: "📚 課程問題", message: "我對目前學到的課程內容有些疑問，可以幫我解答嗎？" },
  { label: "🚀 下一步建議", message: "根據我目前的進度和作業，你建議我下一步應該做什麼？" },
];

function renderMarkdown(text: string): React.ReactNode {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;
  let listItems: string[] = [];
  let listType: "ul" | "ol" | null = null;

  function flushList() {
    if (listItems.length > 0 && listType) {
      const Tag = listType;
      elements.push(
        <Tag key={`list-${elements.length}`} className={listType === "ol" ? "list-decimal pl-5 my-1.5 space-y-0.5" : "list-disc pl-5 my-1.5 space-y-0.5"}>
          {listItems.map((item, j) => (
            <li key={j}>{renderInline(item)}</li>
          ))}
        </Tag>
      );
      listItems = [];
      listType = null;
    }
  }

  function renderInline(s: string): React.ReactNode {
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    const regex = /(\*\*(.+?)\*\*)|(`(.+?)`)/g;
    let match;
    while ((match = regex.exec(s)) !== null) {
      if (match.index > lastIndex) {
        parts.push(s.slice(lastIndex, match.index));
      }
      if (match[2]) {
        parts.push(<strong key={match.index} className="font-semibold">{match[2]}</strong>);
      } else if (match[4]) {
        parts.push(<code key={match.index} className="px-1 py-0.5 rounded bg-violet-50 text-violet-700 text-xs font-mono">{match[4]}</code>);
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < s.length) parts.push(s.slice(lastIndex));
    return parts.length === 1 ? parts[0] : <>{parts}</>;
  }

  while (i < lines.length) {
    const line = lines[i];

    const ulMatch = line.match(/^[-*]\s+(.+)/);
    const olMatch = line.match(/^\d+[.)]\s+(.+)/);

    if (ulMatch) {
      if (listType !== "ul") flushList();
      listType = "ul";
      listItems.push(ulMatch[1]);
      i++;
      continue;
    }
    if (olMatch) {
      if (listType !== "ol") flushList();
      listType = "ol";
      listItems.push(olMatch[1]);
      i++;
      continue;
    }

    flushList();

    if (line.startsWith("### ")) {
      elements.push(<h4 key={i} className="font-bold text-sm mt-3 mb-1">{renderInline(line.slice(4))}</h4>);
    } else if (line.startsWith("## ")) {
      elements.push(<h3 key={i} className="font-bold text-base mt-3 mb-1">{renderInline(line.slice(3))}</h3>);
    } else if (line.startsWith("# ")) {
      elements.push(<h2 key={i} className="font-bold text-lg mt-3 mb-1">{renderInline(line.slice(2))}</h2>);
    } else if (line.startsWith("---") || line.startsWith("***")) {
      elements.push(<hr key={i} className="my-2 border-border/50" />);
    } else if (line.trim() === "") {
      elements.push(<div key={i} className="h-2" />);
    } else {
      elements.push(<p key={i} className="my-0.5">{renderInline(line)}</p>);
    }
    i++;
  }
  flushList();
  return <>{elements}</>;
}

function StarterUpgradeWall() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-20">
      <div className="max-w-xl w-full bg-card border border-amber-200 rounded-3xl p-10 text-center shadow-xl">
        <div className="text-5xl mb-4">🤖</div>
        <h1 className="text-2xl font-bold text-foreground mb-3">AI Assistant is Full-only</h1>
        <p className="text-muted-foreground mb-6">
          Upgrade to the Full plan ($101) to chat with the AI assistant, unlock advanced lessons (13–17), get a free mentor session, and earn 400 extra credits.
        </p>
        <a
          href="/upgrade"
          className="inline-block px-8 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold hover:shadow-lg transition-all"
        >
          Upgrade to Full
        </a>
      </div>
    </div>
  );
}

export default function AiChat() {
  const { data: meUser } = useGetMe();
  if ((meUser as { courseTier?: string } | undefined)?.courseTier === "starter") {
    return <StarterUpgradeWall />;
  }
  return <AiChatInner />;
}

function AiChatInner() {
  const queryClient = useQueryClient();
  const [activeConvId, setActiveConvId] = React.useState<number | null>(null);
  const [isNewChat, setIsNewChat] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [localMessages, setLocalMessages] = React.useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [showSidebar, setShowSidebar] = React.useState(false);
  const [clearingAll, setClearingAll] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const { data: convList } = useListOpenaiConversations({
    query: { queryKey: getListOpenaiConversationsQueryKey() },
  });

  React.useEffect(() => {
    if (activeConvId === null && !isNewChat && convList && convList.length > 0) {
      setActiveConvId(convList[0].id);
    }
  }, [convList, activeConvId, isNewChat]);

  const { data: activeConv } = useGetOpenaiConversation(activeConvId ?? 0, {
    query: {
      queryKey: getGetOpenaiConversationQueryKey(activeConvId ?? 0),
      enabled: activeConvId != null && activeConvId > 0,
    },
  });

  const createConv = useCreateOpenaiConversation({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        setActiveConvId(data.id);
        setLocalMessages([]);
      },
    },
  });

  const deleteConv = useDeleteOpenaiConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        if (activeConvId) {
          setActiveConvId(null);
          setLocalMessages([]);
        }
      },
    },
  });

  React.useEffect(() => {
    if (activeConv?.messages) {
      setLocalMessages(
        activeConv.messages.map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
          createdAt: m.createdAt,
        })),
      );
    }
  }, [activeConv]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [localMessages]);

  async function handleSend(messageText?: string) {
    const text = (messageText ?? input).trim();
    if (!text || isStreaming) return;

    let convId = activeConvId;

    if (!convId) {
      const title = text.length > 20 ? text.slice(0, 20) + "..." : text;
      try {
        const newConv = await createConv.mutateAsync({ data: { title } });
        convId = newConv.id;
        setActiveConvId(convId);
        setIsNewChat(false);
      } catch {
        return;
      }
    }

    setInput("");
    const userMsg: ChatMessage = { role: "user", content: text };
    const assistantMsg: ChatMessage = { role: "assistant", content: "", streaming: true };
    setLocalMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    try {
      const resp = await fetch(`/api/openai/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
        credentials: "include",
      });

      if (resp.status === 402) {
        setLocalMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last && last.role === "assistant") {
            updated[updated.length - 1] = { ...last, content: "積分不足，請先前往充值頁面購買積分。", streaming: false };
          }
          return updated;
        });
        setIsStreaming(false);
        return;
      }

      if (!resp.ok || !resp.body) {
        throw new Error("請求失敗");
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6);
          try {
            const data = JSON.parse(jsonStr);
            if (data.done) {
              if (data.creditsUsed) {
                queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
              }
              break;
            }
            if (data.content) {
              fullContent += data.content;
              setLocalMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === "assistant") {
                  updated[updated.length - 1] = { ...last, content: fullContent };
                }
                return updated;
              });
            }
            if (data.error) {
              setLocalMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === "assistant") {
                  updated[updated.length - 1] = { ...last, content: data.error, streaming: false };
                }
                return updated;
              });
            }
          } catch {}
        }
      }

      setLocalMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === "assistant") {
          updated[updated.length - 1] = { ...last, streaming: false };
        }
        return updated;
      });

      queryClient.invalidateQueries({ queryKey: getGetOpenaiConversationQueryKey(convId) });
    } catch (err) {
      setLocalMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === "assistant") {
          updated[updated.length - 1] = {
            ...last,
            content: "抱歉，AI 助教暫時無法回覆，請稍後再試 😥",
            streaming: false,
          };
        }
        return updated;
      });
    } finally {
      setIsStreaming(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleNewChat() {
    setActiveConvId(null);
    setIsNewChat(true);
    setLocalMessages([]);
    setShowSidebar(false);
    setInput("");
  }

  async function handleClearAllConversations() {
    if (!convList || convList.length === 0) return;
    if (!confirm("確定要清空所有對話記錄嗎？此操作無法復原。")) return;
    setClearingAll(true);
    try {
      for (const c of convList) {
        await deleteConv.mutateAsync({ id: c.id });
      }
    } catch {}
    setClearingAll(false);
    handleNewChat();
  }

  function handleSelectConv(id: number) {
    setActiveConvId(id);
    setIsNewChat(false);
    setShowSidebar(false);
  }

  const hasMessages = localMessages.length > 0;

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] md:h-[calc(100vh-5rem)] [html[data-easy]_&]:h-[calc(100dvh-10.5rem)] [html[data-easy]_&]:min-h-[33rem] relative">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <span className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors cursor-pointer text-sm">
              <ArrowLeft className="w-4 h-4" />
              返回
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-lg font-bold text-foreground">AI 助教</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleNewChat}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">新對話</span>
          </button>
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline">歷史</span>
          </button>
        </div>
      </div>
      <OptionalServiceNotice />
      <TokenBillingInfo />

      <AnimatePresence>
        {showSidebar && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="absolute top-12 right-0 w-72 bg-white rounded-xl shadow-xl border border-border z-20 max-h-[60vh] overflow-auto"
          >
            <div className="p-3 border-b border-border flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">歷史對話</p>
              {convList && convList.length > 0 && (
                <button
                  onClick={handleClearAllConversations}
                  disabled={clearingAll}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                >
                  {clearingAll ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                  清空全部
                </button>
              )}
            </div>
            <div className="p-2">
              {!convList || convList.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">還沒有對話記錄</p>
              ) : (
                convList.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      c.id === activeConvId ? "bg-primary/10 text-primary" : "hover:bg-muted"
                    }`}
                  >
                    <span
                      className="text-sm truncate flex-1"
                      onClick={() => handleSelectConv(c.id)}
                    >
                      {c.title}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (c.id === activeConvId) {
                          handleNewChat();
                        }
                        deleteConv.mutate({ id: c.id });
                      }}
                      className="p-1 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 overflow-auto rounded-xl bg-gradient-to-b from-violet-50/50 to-transparent border border-border/50 p-4 space-y-4">
        {!hasMessages ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center h-full text-center space-y-6 py-4"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground mb-2">嗨！我是你的 AI 助教 👋</h2>
              <p className="text-muted-foreground text-sm max-w-lg">
                我是專屬於你的 AI 學習夥伴，已經讀過所有課程內容，也能看到你提交的作業和 AI 工具成果。<br />
                你可以直接貼上你的資料，我會根據內容幫你分析和給建議！
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-2xl">
              {CAPABILITIES.map((cap, i) => (
                <motion.button
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * i }}
                  onClick={() => handleSend(cap.message)}
                  disabled={isStreaming}
                  className="flex flex-col items-center gap-2 p-3 rounded-xl bg-white border border-border/50 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 transition-all cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                    <cap.icon className="w-4.5 h-4.5 text-primary" />
                  </div>
                  <p className="text-xs font-semibold text-foreground leading-tight">{cap.title}</p>
                  <p className="text-[11px] text-muted-foreground leading-snug">{cap.desc}</p>
                </motion.button>
              ))}
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-2">或點擊下方快捷按鈕開始對話：</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-xl">
                {QUICK_QUESTIONS.map((q, i) => (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + 0.05 * i }}
                    onClick={() => handleSend(q.message)}
                    disabled={isStreaming}
                    className="px-3 py-2.5 rounded-xl border border-primary/20 bg-white hover:bg-primary/5 hover:border-primary/40 text-sm text-left font-medium text-foreground transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {q.label}
                  </motion.button>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          localMessages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  msg.role === "user"
                    ? "bg-primary/10 text-primary"
                    : "bg-gradient-to-br from-violet-500 to-blue-500 text-white"
                }`}
              >
                {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-md"
                    : "bg-white border border-border/50 shadow-sm rounded-tl-md"
                }`}
              >
                {msg.content ? (
                  msg.role === "assistant" ? (
                    <div className="prose-sm">{renderMarkdown(msg.content)}</div>
                  ) : (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  )
                ) : msg.streaming ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>思考中...</span>
                  </div>
                ) : null}
              </div>
            </motion.div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {hasMessages && (
        <div className="flex gap-2 mt-2 overflow-x-auto pb-1 scrollbar-hide">
          {QUICK_QUESTIONS.map((q, i) => (
            <button
              key={i}
              onClick={() => handleSend(q.message)}
              disabled={isStreaming}
              className="shrink-0 px-3 py-1.5 rounded-full border border-primary/20 bg-white hover:bg-primary/5 text-xs font-medium text-foreground transition-colors disabled:opacity-50"
            >
              {q.label}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2 flex gap-2 items-end">
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="輸入你的問題，也可以直接貼上你的資料讓我幫你分析..."
          rows={1}
          className="flex-1 resize-none rounded-xl border border-border bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all placeholder:text-muted-foreground/60"
          style={{ minHeight: "44px", maxHeight: "120px" }}
          onInput={(e) => {
            const target = e.target as HTMLTextAreaElement;
            target.style.height = "auto";
            target.style.height = Math.min(target.scrollHeight, 120) + "px";
          }}
        />
        <button
          onClick={() => handleSend()}
          disabled={!input.trim() || isStreaming}
          className="w-11 h-11 rounded-xl bg-primary text-white flex items-center justify-center hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-primary/20 shrink-0"
        >
          {isStreaming ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}
