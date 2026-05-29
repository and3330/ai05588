import React from "react";
import { motion } from "framer-motion";
import { BookOpen, Plus, Save, Loader2, X, AlertTriangle, Edit } from "lucide-react";

interface Course {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  coverImageUrl: string | null;
  landingUrl: string | null;
  comingSoon: boolean;
  comingSoonMessage: string | null;
  sortOrder: number;
  isActive: boolean;
  upsellPriceUsd: number | null;
  createdAt: string;
  updatedAt: string;
}

export default function AdminCourses() {
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [err, setErr] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<Course | null>(null);
  const [creating, setCreating] = React.useState(false);

  const reload = React.useCallback(() => {
    setLoading(true);
    fetch("/api/admin/courses", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || "讀取失敗");
        return r.json();
      })
      .then(setCourses)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    reload();
  }, [reload]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display font-bold flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-primary" />
          課程系列管理
        </h1>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90"
        >
          <Plus className="w-4 h-4" />
          新增課程系列
        </button>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
        提示：「課程系列」代表如「Vibecoding」、「AI 影音實戰」等獨立販售的課程。學員必須擁有該系列的開通權限才能觀看其下的單堂課程。
      </div>

      {err && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm flex gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          {err}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
      ) : (
        <div className="bg-card border border-border/50 rounded-2xl divide-y">
          {courses.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">尚無課程系列</div>
          ) : (
            courses.map((c) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-foreground">{c.title}</span>
                    <span className="font-mono text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      {c.slug}
                    </span>
                    {c.comingSoon && (
                      <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">
                        準備中
                      </span>
                    )}
                    {!c.isActive && (
                      <span className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded font-bold">
                        已停用
                      </span>
                    )}
                  </div>
                  {c.subtitle && <p className="text-sm text-muted-foreground mt-1">{c.subtitle}</p>}
                </div>
                <button
                  onClick={() => setEditing(c)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-primary/10 text-primary hover:bg-primary/20"
                >
                  <Edit className="w-3.5 h-3.5" />
                  編輯
                </button>
              </motion.div>
            ))
          )}
        </div>
      )}

      {(editing || creating) && (
        <CourseModal
          course={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSaved={reload}
        />
      )}
    </div>
  );
}

function CourseModal({
  course,
  onClose,
  onSaved,
}: {
  course: Course | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !course;
  const [form, setForm] = React.useState({
    slug: course?.slug || "",
    title: course?.title || "",
    subtitle: course?.subtitle || "",
    description: course?.description || "",
    coverImageUrl: course?.coverImageUrl || "",
    landingUrl: course?.landingUrl || "",
    comingSoon: course?.comingSoon ?? false,
    comingSoonMessage: course?.comingSoonMessage || "",
    sortOrder: course?.sortOrder ?? 0,
    isActive: course?.isActive ?? true,
    upsellPriceUsd:
      typeof course?.upsellPriceUsd === "number" ? String(course!.upsellPriceUsd) : "",
  });
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const body = {
        ...form,
        slug: form.slug.trim(),
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        description: form.description.trim() || null,
        coverImageUrl: form.coverImageUrl.trim() || null,
        landingUrl: form.landingUrl.trim() || null,
        comingSoonMessage: form.comingSoonMessage.trim() || null,
        sortOrder: Number(form.sortOrder),
        upsellPriceUsd:
          form.upsellPriceUsd.trim() === "" ? null : Number(form.upsellPriceUsd),
      };
      const url = isNew ? "/api/admin/courses" : `/api/admin/courses/${course!.id}`;
      const res = await fetch(url, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErr(d.message || "儲存失敗");
      } else {
        onSaved();
        onClose();
      }
    } catch {
      setErr("網路錯誤");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">{isNew ? "新增課程系列" : `編輯：${course!.title}`}</h3>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            代碼 (slug){" "}
            <span className="text-xs text-muted-foreground font-normal">— 例如：vibecoding、ai-video，建立後不可修改</span>
          </label>
          <input
            value={form.slug}
            onChange={(e) =>
              setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })
            }
            disabled={!isNew}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm font-mono disabled:bg-muted/50"
          />
        </div>

        <Row label="標題">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="副標題">
          <input
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="說明">
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="封面圖 URL">
          <input
            value={form.coverImageUrl}
            onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <Row label="未購買時導向 URL (landing)">
          <input
            value={form.landingUrl}
            onChange={(e) => setForm({ ...form, landingUrl: e.target.value })}
            placeholder="/course/vibecoding 或完整 URL"
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
        </Row>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">排序</label>
            <input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </div>
          <div className="space-y-2 pt-7">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4"
              />
              <span className="text-sm">啟用</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.comingSoon}
                onChange={(e) => setForm({ ...form, comingSoon: e.target.checked })}
                className="w-4 h-4"
              />
              <span className="text-sm">課程準備中（顯示提示）</span>
            </label>
          </div>
        </div>

        {form.comingSoon && (
          <Row label="準備中提示文字">
            <input
              value={form.comingSoonMessage}
              onChange={(e) => setForm({ ...form, comingSoonMessage: e.target.value })}
              placeholder="課程內容準備中，敬請期待。"
              className="w-full px-3 py-2 rounded-xl border border-border text-sm"
            />
          </Row>
        )}

        <Row label="學員加購價 (USD)">
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.upsellPriceUsd}
            onChange={(e) => setForm({ ...form, upsellPriceUsd: e.target.value })}
            placeholder="留空則使用預設 $99"
            className="w-full px-3 py-2 rounded-xl border border-border text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            已購買其他課程的學員可在「我的課程」加購此課程時看到的優惠價。留空則使用預設 $99 USD。
            <br />
            設定為 <strong>0</strong> 代表「免費解鎖」：既有學員可直接開通此課程，不需付款。
          </p>
        </Row>

        {err && <div className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{err}</div>}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted/50"
          >
            取消
          </button>
          <button
            onClick={save}
            disabled={saving || !form.slug || !form.title}
            className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            儲存
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      {children}
    </div>
  );
}
