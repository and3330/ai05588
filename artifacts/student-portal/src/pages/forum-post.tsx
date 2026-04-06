import React from "react";
import { Link, useParams } from "wouter";
import { motion } from "framer-motion";
import { useGetMe } from "@workspace/api-client-react";
import {
  ArrowLeft,
  Loader2,
  MessageCircle,
  Clock,
  Send,
  Pin,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

interface PostDetail {
  id: number;
  userId: number;
  title: string;
  content: string;
  pinned: boolean;
  replyCount: number;
  createdAt: string;
  authorName: string | null;
  authorRole: string | null;
}

interface Reply {
  id: number;
  postId: number;
  userId: number;
  content: string;
  createdAt: string;
  authorName: string | null;
  authorRole: string | null;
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

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ForumPost() {
  const params = useParams<{ id: string }>();
  const postId = params.id;
  const { data: user } = useGetMe();
  const [post, setPost] = React.useState<PostDetail | null>(null);
  const [replies, setReplies] = React.useState<Reply[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [replyContent, setReplyContent] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const replyInputRef = React.useRef<HTMLTextAreaElement>(null);

  const fetchPost = async () => {
    try {
      const res = await fetch(`/api/forum/posts/${postId}`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setPost(data.post);
        setReplies(data.replies);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { fetchPost(); }, [postId]);

  const handleReply = async () => {
    if (!replyContent.trim()) {
      setError("請輸入回覆內容");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/forum/posts/${postId}/replies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyContent.trim() }),
      });
      if (res.ok) {
        setReplyContent("");
        fetchPost();
      } else {
        const data = await res.json();
        setError(data.message || "回覆失敗");
      }
    } catch {
      setError("網路錯誤");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReply = async (replyId: number) => {
    if (!confirm("確定要刪除這則回覆嗎？")) return;
    await fetch(`/api/admin/forum/replies/${replyId}`, {
      method: "DELETE",
      credentials: "include",
    });
    fetchPost();
  };

  const handlePin = async () => {
    if (!post) return;
    await fetch(`/api/admin/forum/posts/${post.id}/pin`, {
      method: "PUT",
      credentials: "include",
    });
    fetchPost();
  };

  const isAdmin = user?.role === "admin";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground text-lg">找不到此討論</p>
        <Link href="/forum">
          <BeautifulButton variant="outline" size="sm" className="mt-4 gap-2">
            <ArrowLeft className="w-4 h-4" />
            返回討論區
          </BeautifulButton>
        </Link>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6 max-w-4xl"
    >
      <div className="flex items-center gap-3">
        <Link href="/forum">
          <button className="p-2 rounded-xl hover:bg-muted transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </Link>
        <span className="text-sm text-muted-foreground">返回討論區</span>
      </div>

      <div className="bg-white rounded-2xl border border-border p-6 md:p-8">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-lg font-bold text-primary">
            {(post.authorName || "?")[0]}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              {post.pinned && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-medium border border-amber-200">
                  <Pin className="w-3 h-3" />
                  置頂
                </span>
              )}
              <h1 className="text-xl md:text-2xl font-display font-bold text-foreground">
                {post.title}
              </h1>
            </div>

            <div className="flex items-center gap-4 mb-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                {post.authorRole === "admin" && <ShieldCheck className="w-4 h-4 text-primary" />}
                <span className={post.authorRole === "admin" ? "text-primary font-medium" : "font-medium"}>
                  {post.authorName || "匿名"}
                </span>
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {formatDate(post.createdAt)}
              </span>
            </div>

            <div className="prose prose-sm max-w-none text-foreground">
              <p className="whitespace-pre-wrap leading-relaxed">{post.content}</p>
            </div>

            {(isAdmin || post.userId === user?.id) && (
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-border">
                {isAdmin && (
                  <button
                    onClick={handlePin}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      post.pinned ? "bg-amber-50 text-amber-700 hover:bg-amber-100" : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    {post.pinned ? "取消置頂" : "置頂"}
                  </button>
                )}
                {(isAdmin || post.userId === user?.id) && (
                  <button
                    onClick={async () => {
                      if (!confirm("確定要刪除這則討論嗎？")) return;
                      const endpoint = isAdmin
                        ? `/api/admin/forum/posts/${post.id}`
                        : `/api/forum/posts/${post.id}`;
                      await fetch(endpoint, { method: "DELETE", credentials: "include" });
                      window.location.href = import.meta.env.BASE_URL.replace(/\/$/, "") + "/forum";
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    刪除討論
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-primary" />
          回覆 ({replies.length})
        </h2>

        {replies.length === 0 ? (
          <div className="text-center py-8 bg-muted/30 rounded-2xl border border-dashed border-border">
            <MessageCircle className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-muted-foreground">還沒有回覆，來發表第一則回覆吧！</p>
          </div>
        ) : (
          <div className="space-y-3">
            {replies.map((reply, idx) => (
              <motion.div
                key={reply.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="bg-white rounded-2xl border border-border p-5"
              >
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${
                    reply.authorRole === "admin"
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {(reply.authorName || "?")[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        {reply.authorRole === "admin" && <ShieldCheck className="w-3.5 h-3.5 text-primary" />}
                        <span className={`font-medium ${reply.authorRole === "admin" ? "text-primary" : "text-foreground"}`}>
                          {reply.authorName || "匿名"}
                        </span>
                        {reply.authorRole === "admin" && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                            老師
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">{timeAgo(reply.createdAt)}</span>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => handleDeleteReply(reply.id)}
                          className="p-1 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="刪除回覆"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-foreground mt-1.5 whitespace-pre-wrap leading-relaxed">
                      {reply.content}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-border p-5">
        <h3 className="text-sm font-bold text-foreground mb-3">發表回覆</h3>
        <textarea
          ref={replyInputRef}
          value={replyContent}
          onChange={(e) => setReplyContent(e.target.value)}
          rows={3}
          className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          placeholder="寫下你的回覆..."
        />
        {error && (
          <p className="text-sm text-red-600 mt-2">{error}</p>
        )}
        <div className="flex justify-end mt-3">
          <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={handleReply} disabled={submitting}>
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {submitting ? "回覆中..." : "送出回覆"}
          </BeautifulButton>
        </div>
      </div>
    </motion.div>
  );
}
