import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetMe } from "@workspace/api-client-react";
import {
  MessageSquare,
  Plus,
  Pin,
  Loader2,
  MessageCircle,
  Clock,
  ChevronRight,
  Send,
  X,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";

interface ForumPost {
  id: number;
  userId: number;
  title: string;
  content: string;
  pinned: boolean;
  replyCount: number;
  createdAt: string;
  updatedAt: string;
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

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

export default function Forum() {
  const { data: user } = useGetMe();
  const [posts, setPosts] = React.useState<ForumPost[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showNewPost, setShowNewPost] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newContent, setNewContent] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");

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
    if (!newTitle.trim() || !newContent.trim()) {
      setError("請填寫標題和內容");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/forum/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), content: newContent.trim() }),
      });
      if (res.ok) {
        setNewTitle("");
        setNewContent("");
        setShowNewPost(false);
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

  const handlePin = async (postId: number) => {
    await fetch(`/api/admin/forum/posts/${postId}/pin`, {
      method: "PUT",
      credentials: "include",
    });
    fetchPosts();
  };

  const handleDeletePost = async (postId: number) => {
    if (!confirm("確定要刪除這則討論嗎？所有回覆也會一起刪除。")) return;
    await fetch(`/api/admin/forum/posts/${postId}`, {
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
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={itemVariants} className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-primary" />
            社群討論區
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">有任何問題都可以在這裡發問，大家一起討論交流</p>
        </div>
        <BeautifulButton
          variant="primary"
          size="sm"
          className="gap-2"
          onClick={() => setShowNewPost(!showNewPost)}
        >
          {showNewPost ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showNewPost ? "取消" : "發新討論"}
        </BeautifulButton>
      </motion.div>

      {showNewPost && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border border-border p-6 space-y-4"
        >
          <h3 className="text-lg font-bold text-foreground">發表新討論</h3>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">標題</label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              placeholder="你的問題或討論主題..."
              maxLength={200}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">內容</label>
            <textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              rows={5}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              placeholder="詳細描述你的問題或想法..."
            />
          </div>
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2">{error}</p>
          )}
          <div className="flex gap-3">
            <BeautifulButton variant="primary" size="sm" className="gap-2" onClick={handleSubmit} disabled={submitting}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? "發表中..." : "發表討論"}
            </BeautifulButton>
            <BeautifulButton variant="outline" size="sm" onClick={() => { setShowNewPost(false); setError(""); }}>
              取消
            </BeautifulButton>
          </div>
        </motion.div>
      )}

      {posts.length === 0 ? (
        <motion.div variants={itemVariants} className="text-center py-16">
          <MessageSquare className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
          <p className="text-muted-foreground text-lg">還沒有任何討論</p>
          <p className="text-muted-foreground text-sm mt-1">成為第一個發問的人吧！</p>
        </motion.div>
      ) : (
        <motion.div variants={containerVariants} className="space-y-3">
          {posts.map((post) => (
            <motion.div key={post.id} variants={itemVariants}>
              <Link href={`/forum/${post.id}`}>
                <div className="bg-white rounded-2xl border border-border p-5 hover:shadow-md hover:border-primary/30 transition-all cursor-pointer group">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-sm font-bold text-primary">
                      {(post.authorName || "?")[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {post.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-medium border border-amber-200">
                            <Pin className="w-3 h-3" />
                            置頂
                          </span>
                        )}
                        <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {post.title}
                        </h3>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                        {post.content}
                      </p>
                      <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          {post.authorRole === "admin" ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                          ) : null}
                          <span className={post.authorRole === "admin" ? "text-primary font-medium" : ""}>
                            {post.authorName || "匿名"}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {timeAgo(post.createdAt)}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-3.5 h-3.5" />
                          {post.replyCount} 則回覆
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isAdmin && (
                        <>
                          <button
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handlePin(post.id); }}
                            className={`p-1.5 rounded-lg transition-colors ${post.pinned ? "text-amber-600 hover:bg-amber-50" : "text-muted-foreground hover:bg-muted"}`}
                            title={post.pinned ? "取消置頂" : "置頂"}
                          >
                            <Pin className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeletePost(post.id); }}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors"
                            title="刪除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <ChevronRight className="w-5 h-5 text-muted-foreground/50 group-hover:text-primary transition-colors" />
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}
