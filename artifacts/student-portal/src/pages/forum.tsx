import { useMembership } from "@/hooks/use-membership";
import { MembersOnlyNotice } from "@/components/members-only-notice";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useGetMe } from "@workspace/api-client-react";
import {
  MessageSquare,
  Loader2,
  MessageCircle,
  Clock,
  Send,
  ShieldCheck,
  Trash2,
  Pin,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
  Heart,
  Smile,
  MoreHorizontal,
} from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

interface ReactionData {
  counts: Record<string, number>;
  userReaction: string | null;
  users: Record<string, string[]>;
}

interface Reply {
  id: number;
  postId: number;
  userId: number;
  content: string;
  createdAt: string;
  authorName: string | null;
  authorRole: string | null;
  reactions: ReactionData;
}

interface ForumPost {
  id: number;
  userId: number;
  title: string | null;
  content: string;
  pinned: boolean;
  replyCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt: string;
  authorName: string | null;
  authorRole: string | null;
  reactions: ReactionData;
  replies: Reply[];
}

const REACTIONS = [
  { type: "like", emoji: "👍", label: "讚" },
  { type: "love", emoji: "❤️", label: "愛心" },
  { type: "haha", emoji: "😆", label: "哈哈" },
  { type: "wow", emoji: "😮", label: "哇" },
  { type: "sad", emoji: "😢", label: "難過" },
];

function getReactionEmoji(type: string) {
  return REACTIONS.find((r) => r.type === type)?.emoji || "👍";
}

function timeAgo(dateStr: string) {
  const now = new Date();
  const date = new Date(dateStr);
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diff < 60) return "剛剛";
  if (diff < 3600) return `${Math.floor(diff / 60)} 分鐘前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小時前`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} 天前`;
  return date.toLocaleDateString("zh-TW");
}

function ReactionButton({
  reactions,
  targetType,
  targetId,
  onReact,
  compact = false,
}: {
  reactions: ReactionData;
  targetType: string;
  targetId: number;
  onReact: (targetType: string, targetId: number, reactionType: string) => void;
  compact?: boolean;
}) {
  const [showPicker, setShowPicker] = React.useState(false);
  const pickerRef = React.useRef<HTMLDivElement>(null);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setShowPicker(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => setShowPicker(false), 300);
  };

  const totalReactions = Object.values(reactions.counts).reduce((a, b) => a + b, 0);
  const topReactions = Object.entries(reactions.counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <div className="relative inline-flex items-center gap-2">
      <div
        className="relative"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          onClick={() => onReact(targetType, targetId, reactions.userReaction || "like")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
            reactions.userReaction
              ? "bg-primary/10 text-primary border border-primary/20"
              : "bg-muted/60 text-muted-foreground hover:bg-muted border border-transparent"
          }`}
        >
          {reactions.userReaction ? (
            <span className="text-sm">{getReactionEmoji(reactions.userReaction)}</span>
          ) : (
            <ThumbsUp className={`w-3.5 h-3.5 ${compact ? "" : ""}`} />
          )}
          {!compact && (reactions.userReaction ? REACTIONS.find((r) => r.type === reactions.userReaction)?.label || "讚" : "讚")}
        </button>

        <AnimatePresence>
          {showPicker && (
            <motion.div
              ref={pickerRef}
              initial={{ opacity: 0, y: 5, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full left-0 mb-1.5 flex items-center gap-0.5 bg-white rounded-full shadow-lg border border-border/60 px-1.5 py-1 z-50"
            >
              {REACTIONS.map((r) => (
                <button
                  key={r.type}
                  onClick={(e) => {
                    e.stopPropagation();
                    onReact(targetType, targetId, r.type);
                    setShowPicker(false);
                  }}
                  className={`w-8 h-8 flex items-center justify-center rounded-full hover:scale-125 transition-transform text-lg ${
                    reactions.userReaction === r.type ? "bg-primary/10 scale-110" : ""
                  }`}
                  title={r.label}
                >
                  {r.emoji}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {totalReactions > 0 && (
        <div className="relative group/reactions inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-default">
          <span className="flex -space-x-0.5">
            {topReactions.map(([type, count]) => (
              <span key={type} className="text-sm" title={`${REACTIONS.find((r) => r.type === type)?.label || type} ${count}`}>
                {getReactionEmoji(type)}
              </span>
            ))}
          </span>
          <span className="flex items-center gap-1">
            {topReactions.map(([type, count]) => (
              <span key={type} className="inline-flex items-center gap-0.5">
                <span className="text-[11px]">{getReactionEmoji(type)}</span>
                <span>{count}</span>
              </span>
            ))}
          </span>
          <div className="absolute bottom-full left-0 mb-1 hidden group-hover/reactions:block z-50">
            <div className="bg-gray-800 text-white text-[11px] rounded-lg px-3 py-2 shadow-lg max-w-[200px]">
              {Object.entries(reactions.users).map(([type, names]) => (
                <div key={type} className="flex items-start gap-1.5 mb-0.5 last:mb-0">
                  <span>{getReactionEmoji(type)}</span>
                  <span className="leading-tight">{(names as string[]).join("、")}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PostCard({
  post,
  user,
  isAdmin,
  onReact,
  onReply,
  onDelete,
  onPin,
  onDeleteReply,
}: {
  post: ForumPost;
  user: any;
  isAdmin: boolean;
  onReact: (targetType: string, targetId: number, reactionType: string) => void;
  onReply: (postId: number, content: string) => Promise<void>;
  onDelete: (postId: number) => void;
  onPin: (postId: number) => void;
  onDeleteReply: (replyId: number) => void;
}) {
  const [showAllReplies, setShowAllReplies] = React.useState(false);
  const [replyText, setReplyText] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [showReplyInput, setShowReplyInput] = React.useState(false);
  const replyInputRef = React.useRef<HTMLInputElement>(null);
  const [showMenu, setShowMenu] = React.useState(false);

  const visibleReplies = showAllReplies ? post.replies : post.replies.slice(-2);
  const hiddenCount = post.replies.length - visibleReplies.length;

  const handleSubmitReply = async () => {
    if (!replyText.trim()) return;
    setSubmitting(true);
    await onReply(post.id, replyText.trim());
    setReplyText("");
    setSubmitting(false);
    setShowAllReplies(true);
  };

  const canDelete = isAdmin || post.userId === user?.id;
  const { isFree } = useMembership();

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden"
    >
      <div className="p-5">
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${
            post.authorRole === "admin" ? "bg-primary/15 text-primary" : "bg-gradient-to-br from-violet-100 to-blue-100 text-violet-600"
          }`}>
            {(post.authorName || "?")[0]}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5">
                {post.authorRole === "admin" && <ShieldCheck className="w-4 h-4 text-primary" />}
                <span className={`font-semibold text-sm ${post.authorRole === "admin" ? "text-primary" : "text-foreground"}`}>
                  {post.authorName || "匿名"}
                </span>
                {post.authorRole === "admin" && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                    老師
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {timeAgo(post.createdAt)}
              </span>
              {post.pinned && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-medium border border-amber-200">
                  <Pin className="w-2.5 h-2.5" />
                  置頂
                </span>
              )}
            </div>
          </div>

          {(isAdmin || canDelete) && (
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-lg border border-border py-1 z-40 min-w-[120px]">
                  {isAdmin && (
                    <button
                      onClick={() => { onPin(post.id); setShowMenu(false); }}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 transition-colors"
                    >
                      <Pin className="w-3.5 h-3.5" />
                      {post.pinned ? "取消置頂" : "置頂"}
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => { onDelete(post.id); setShowMenu(false); }}
                      className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      刪除
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {post.title && (
          <h3 className="font-bold text-foreground mt-3 text-base">{post.title}</h3>
        )}
        <p className="text-foreground mt-2 text-sm leading-relaxed whitespace-pre-wrap">{post.content}</p>
      </div>

      <div className="px-5 py-2 border-t border-border/50 flex items-center justify-between">
        <ReactionButton
          reactions={post.reactions}
          targetType="post"
          targetId={post.id}
          onReact={onReact}
        />
        <button
          onClick={() => {
            setShowReplyInput(true);
            setTimeout(() => replyInputRef.current?.focus(), 100);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-muted-foreground hover:bg-muted/60 transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          留言 {post.replyCount > 0 ? `(${post.replyCount})` : ""}
        </button>
      </div>

      {post.replies.length > 0 && (
        <div className="px-5 pb-2 border-t border-border/30">
          {hiddenCount > 0 && (
            <button
              onClick={() => setShowAllReplies(!showAllReplies)}
              className="flex items-center gap-1.5 text-xs text-primary font-medium py-2 hover:underline"
            >
              {showAllReplies ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  收起留言
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  查看其他 {hiddenCount} 則留言
                </>
              )}
            </button>
          )}
          <div className="space-y-2 pt-1">
            {visibleReplies.map((reply) => (
              <div key={reply.id} className="flex gap-2.5 group">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold mt-0.5 ${
                  reply.authorRole === "admin" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                }`}>
                  {(reply.authorName || "?")[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="bg-muted/40 rounded-xl px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      {reply.authorRole === "admin" && <ShieldCheck className="w-3 h-3 text-primary" />}
                      <span className={`text-xs font-semibold ${reply.authorRole === "admin" ? "text-primary" : "text-foreground"}`}>
                        {reply.authorName || "匿名"}
                      </span>
                      {reply.authorRole === "admin" && (
                        <span className="text-[9px] px-1 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                          老師
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-foreground mt-0.5 whitespace-pre-wrap leading-relaxed">{reply.content}</p>
                  </div>
                  <div className="flex items-center gap-3 mt-1 pl-1">
                    <ReactionButton
                      reactions={reply.reactions}
                      targetType="reply"
                      targetId={reply.id}
                      onReact={onReact}
                      compact
                    />
                    <span className="text-[11px] text-muted-foreground">{timeAgo(reply.createdAt)}</span>
                    {(isAdmin || reply.userId === user?.id) && (
                      <button
                        onClick={() => onDeleteReply(reply.id)}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-muted-foreground hover:text-red-600 transition-all"
                        title="刪除留言"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isFree && (showReplyInput || post.replies.length > 0) && (
        <div className="px-5 py-3 border-t border-border/30 flex items-center gap-2.5">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold ${
            user?.role === "admin" ? "bg-primary/15 text-primary" : "bg-gradient-to-br from-violet-100 to-blue-100 text-violet-600"
          }`}>
            {(user?.name || "?")[0]}
          </div>
          <div className="flex-1 flex items-center gap-2">
            <input
              ref={replyInputRef}
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmitReply();
                }
              }}
              className="flex-1 px-3 py-2 bg-muted/40 rounded-full text-sm border border-transparent focus:border-primary/30 focus:bg-white outline-none transition-all placeholder:text-muted-foreground"
              placeholder="留言⋯"
              disabled={submitting}
            />
            {replyText.trim() && (
              <button
                onClick={handleSubmitReply}
                disabled={submitting}
                className="p-2 rounded-full text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default function Forum() {
  const { data: user } = useGetMe();
  const { isFree } = useMembership();
  const [posts, setPosts] = React.useState<ForumPost[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [newContent, setNewContent] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const fetchPosts = async () => {
    try {
      const res = await fetch("/api/forum/posts", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setPosts(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { fetchPosts(); }, []);

  const handleSubmit = async () => {
    if (!newContent.trim()) {
      setError("請輸入內容");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/forum/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newContent.trim() }),
      });
      if (res.ok) {
        setNewContent("");
        if (textareaRef.current) {
          textareaRef.current.style.height = "auto";
        }
        fetchPosts();
      } else {
        const data = await res.json();
        setError(data.message || "發表失敗");
      }
    } catch {
      setError("網路錯誤");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReact = async (targetType: string, targetId: number, reactionType: string) => {
    try {
      const res = await fetch("/api/forum/reactions", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reactionType }),
      });
      if (res.ok) {
        fetchPosts();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleReply = async (postId: number, content: string) => {
    try {
      const res = await fetch(`/api/forum/posts/${postId}/replies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        fetchPosts();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (postId: number) => {
    if (!confirm("確定要刪除這則貼文嗎？所有留言也會一起刪除。")) return;
    const endpoint = user?.role === "admin"
      ? `/api/admin/forum/posts/${postId}`
      : `/api/forum/posts/${postId}`;
    await fetch(endpoint, { method: "DELETE", credentials: "include" });
    fetchPosts();
  };

  const handlePin = async (postId: number) => {
    await fetch(`/api/admin/forum/posts/${postId}/pin`, {
      method: "PUT",
      credentials: "include",
    });
    fetchPosts();
  };

  const handleDeleteReply = async (replyId: number) => {
    if (!confirm("確定要刪除這則留言嗎？")) return;
    const endpoint = user?.role === "admin"
      ? `/api/admin/forum/replies/${replyId}`
      : `/api/forum/replies/${replyId}`;
    await fetch(endpoint, {
      method: "DELETE",
      credentials: "include",
    });
    fetchPosts();
  };

  const isAdmin = user?.role === "admin";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center py-2"
      >
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground flex items-center justify-center gap-2">
          <MessageSquare className="w-6 h-6 text-primary" />
          社群動態
        </h1>
        <p className="text-muted-foreground text-sm mt-1">和同學們分享想法，一起交流學習</p>
      </motion.div>

      {isFree ? (
        <MembersOnlyNotice compact title="發文與留言是學員專屬" note="你可以先看大家的討論，購買任一門課後就能參與。" />
      ) : (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl border border-border shadow-sm p-4"
      >
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${
            user?.role === "admin" ? "bg-primary/15 text-primary" : "bg-gradient-to-br from-violet-100 to-blue-100 text-violet-600"
          }`}>
            {(user?.name || "?")[0]}
          </div>
          <div className="flex-1">
            <textarea
              ref={textareaRef}
              value={newContent}
              onChange={(e) => {
                setNewContent(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = e.target.scrollHeight + "px";
              }}
              rows={1}
              className="w-full px-4 py-2.5 rounded-2xl bg-muted/40 border border-transparent text-sm text-foreground resize-none focus:bg-white focus:border-primary/30 outline-none transition-all placeholder:text-muted-foreground"
              placeholder={`${user?.name || "你"}，你在想什麼？`}
              style={{ minHeight: "44px" }}
            />
            {error && (
              <p className="text-xs text-red-600 mt-1.5">{error}</p>
            )}
            {newContent.trim() && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="flex justify-end mt-2"
              >
                <BeautifulButton
                  variant="primary"
                  size="sm"
                  className="gap-1.5 rounded-full px-5"
                  onClick={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  {submitting ? "發佈中..." : "發佈"}
                </BeautifulButton>
              </motion.div>
            )}
          </div>
        </div>
      </motion.div>
      )}

      {posts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
        >
          <MessageSquare className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground text-lg">還沒有任何動態</p>
          <p className="text-muted-foreground text-sm mt-1">成為第一個分享想法的人吧！</p>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              user={user}
              isAdmin={isAdmin}
              onReact={handleReact}
              onReply={handleReply}
              onDelete={handleDelete}
              onPin={handlePin}
              onDeleteReply={handleDeleteReply}
            />
          ))}
        </div>
      )}
    </div>
  );
}
