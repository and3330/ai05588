import React, { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { BookOpen, Calendar, ArrowRight, Loader2, AlertCircle } from "lucide-react";

function getVimeoId(url: string): string | null {
  const m = url.match(/(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d+)/);
  return m ? m[1] : null;
}

function RichContent({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<]+)/g);
  const isUrl = (s: string) => /^https?:\/\//.test(s);
  return (
    <>
      {parts.map((part, i) => {
        if (!isUrl(part)) return <React.Fragment key={i}>{part}</React.Fragment>;

        const vimeoId = getVimeoId(part);
        if (vimeoId) {
          return (
            <div key={i} className="my-4 rounded-xl overflow-hidden border border-purple-100 shadow-sm">
              <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
                <iframe
                  src={`https://player.vimeo.com/video/${vimeoId}?badge=0&autopause=0&player_id=0&app_id=58479`}
                  className="absolute inset-0 w-full h-full"
                  frameBorder="0"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  title="Vimeo video"
                />
              </div>
            </div>
          );
        }

        return (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-purple-600 hover:text-purple-500 underline underline-offset-2 break-all"
          >
            {part}
          </a>
        );
      })}
    </>
  );
}

interface Article {
  id: number;
  title: string;
  content: string;
  category: string;
  createdAt: string;
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" });
}

export default function ArticlePage() {
  const params = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!params.slug) return;
    fetch(`/api/public/articles/${params.slug}`)
      .then((r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then((data) => setArticle(data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [params.slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-white to-purple-50/30 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-purple-600 animate-spin" />
      </div>
    );
  }

  if (notFound || !article) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-white to-purple-50/30 flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <AlertCircle className="w-16 h-16 text-purple-300 mx-auto" />
          <h1 className="text-2xl font-bold text-gray-800">找不到此文章</h1>
          <p className="text-gray-500">文章可能已被移除或連結無效</p>
          <Link href="/">
            <a className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-xl font-medium hover:bg-purple-700 transition-colors">
              前往首頁
              <ArrowRight className="w-4 h-4" />
            </a>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-purple-50/30">
      <header className="border-b border-purple-100/50 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/">
            <a className="flex items-center gap-2 text-purple-700 font-bold text-lg hover:text-purple-800 transition-colors">
              <img src="/logo.png" alt="Nocoding AI 大學" className="w-8 h-8 rounded-lg" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
              Nocoding AI 大學
            </a>
          </Link>
          <Link href="/">
            <a className="text-sm text-purple-600 hover:text-purple-800 font-medium transition-colors">
              了解課程 →
            </a>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
        <article>
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-sm font-medium mb-4">
              <BookOpen className="w-3.5 h-3.5" />
              {article.category === "knowledge" ? "知識文章" : "最新公告"}
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 leading-tight mb-3">
              {article.title}
            </h1>
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Calendar className="w-4 h-4" />
              {formatDate(article.createdAt)}
              <span className="mx-1">·</span>
              <span>Nocoding AI 大學</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-purple-100/50 shadow-sm p-6 sm:p-8">
            <div className="prose prose-gray max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap text-[15px]">
              <RichContent text={article.content} />
            </div>
          </div>
        </article>

        <div className="mt-10 bg-gradient-to-br from-purple-600 to-blue-600 rounded-2xl p-6 sm:p-8 text-white shadow-lg">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold mb-2">想了解更多 AI 的實作方式嗎？</h3>
              <p className="text-white/85 leading-relaxed mb-5">
                歡迎報名我們的 <strong>AI 創業大課</strong>，或是報名 <strong>AI 一人公司課程</strong>，探索 AI 更多的運用。讓 AI 成為你的超級員工，為你帶來不間斷的被動收入。
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/">
                  <a className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-purple-700 rounded-xl font-bold text-sm hover:bg-white/90 transition-colors shadow-sm">
                    了解課程詳情
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </Link>
                <Link href="/checkout">
                  <a className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/15 border border-white/30 text-white rounded-xl font-bold text-sm hover:bg-white/25 transition-colors">
                    立即報名
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center space-y-3">
          <div className="flex items-center gap-3 justify-center">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center text-sm font-bold text-purple-700">
              AN
            </div>
            <div className="text-left">
              <div className="font-bold text-gray-800 text-sm">ANDY 小安老師</div>
              <div className="text-xs text-gray-500">Nocoding AI 大學 創辦人</div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-purple-100/50 py-8 text-center text-sm text-gray-400">
        <p>© {new Date().getFullYear()} Nocoding AI 大學. All rights reserved.</p>
      </footer>
    </div>
  );
}
