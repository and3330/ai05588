import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Plus, Send, Clock, Edit3, Trash2, X, Eye, ChevronDown, ChevronUp, CheckCircle, AlertCircle, Sparkles, StopCircle } from "lucide-react";

interface Campaign {
  id: number;
  name: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  replyTo: string | null;
  htmlContent: string;
  targetTags: string[];
  targetCourseIds: number[] | null;
  status: string;
  scheduledAt: string | null;
  approvedAt: string | null;
  draftedBy: string | null;
  sentAt: string | null;
  totalRecipients: number;
  totalSent: number;
  totalFailed: number;
  createdAt: string;
}

interface AudienceCourse { id: number; slug: string; title: string; students: number }
interface CourseAudience { total: number; optedOut: number; recipients: { userId: number; name: string; email: string }[] }

interface SendLog {
  id: number;
  email: string;
  status: string;
  errorMessage: string | null;
  sentAt: string;
}

const statusMap: Record<string, { label: string; color: string }> = {
  draft: { label: "草稿", color: "bg-gray-100 text-gray-600" },
  scheduled: { label: "已排程", color: "bg-blue-100 text-blue-600" },
  sending: { label: "發送中", color: "bg-yellow-100 text-yellow-700" },
  sent: { label: "已發送", color: "bg-green-100 text-green-700" },
  failed: { label: "失敗", color: "bg-red-100 text-red-600" },
  cancelled: { label: "已取消", color: "bg-gray-200 text-gray-700" },
};

export default function AdminNewsletterCampaigns() {
  const { data: user } = useGetMe();
  const [campaigns, setCampaigns] = React.useState<Campaign[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [allTags, setAllTags] = React.useState<string[]>([]);
  const [showEditor, setShowEditor] = React.useState(false);
  const [editingCampaign, setEditingCampaign] = React.useState<Campaign | null>(null);
  const [form, setForm] = React.useState({
    name: "", subject: "", fromName: "AI大學|AI University", fromEmail: "onboarding@resend.dev",
    replyTo: "Service@cms-edu.com", htmlContent: "", targetTags: [] as string[], targetCourseIds: [] as number[],
  });
  // Recipients are picked either by subscriber tag or by course, never both.
  const [audienceMode, setAudienceMode] = React.useState<"tags" | "courses">("tags");
  const [courses, setCourses] = React.useState<AudienceCourse[]>([]);
  const [courseAudience, setCourseAudience] = React.useState<CourseAudience | null>(null);
  const [courseAudienceError, setCourseAudienceError] = React.useState(false);
  const [showRecipients, setShowRecipients] = React.useState(false);
  const [sending, setSending] = React.useState<number | null>(null);
  const [showLogs, setShowLogs] = React.useState<number | null>(null);
  const [logs, setLogs] = React.useState<SendLog[]>([]);
  const [logsLoading, setLogsLoading] = React.useState(false);
  const [showSchedule, setShowSchedule] = React.useState<number | null>(null);
  const [scheduleDate, setScheduleDate] = React.useState("");
  const [previewHtml, setPreviewHtml] = React.useState<string | null>(null);
  const [aiBrief, setAiBrief] = React.useState("");
  const [aiGenerating, setAiGenerating] = React.useState(false);

  const fetchCampaigns = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const r = await fetch("/api/newsletter/campaigns", { credentials: "include" });
      const data = await r.json().catch(() => null);
      // An error response is not a list; show the message instead of crashing into a blank page.
      if (r.ok && Array.isArray(data)) setCampaigns(data);
      else setLoadError(r.status === 401 ? "登入已過期，請重新登入後再試。" : `讀取郵件活動失敗（${r.status}），請稍後再試或聯絡技術人員。`);
    } catch { setLoadError("連線失敗，請重新整理頁面。"); }
    setLoading(false);
  };

  const fetchTags = async () => {
    try {
      const r = await fetch("/api/newsletter/subscriber-tags", { credentials: "include" });
      const data = await r.json().catch(() => null);
      if (r.ok && Array.isArray(data)) setAllTags(data);
    } catch {}
  };

  const fetchCourses = async () => {
    try {
      const r = await fetch("/api/newsletter/audience-courses", { credentials: "include" });
      if (r.ok) setCourses(await r.json());
    } catch {}
  };

  React.useEffect(() => { fetchCampaigns(); fetchTags(); fetchCourses(); }, []);

  const courseKey = form.targetCourseIds.join(",");
  React.useEffect(() => {
    setCourseAudience(null);
    setCourseAudienceError(false);
    if (!showEditor || audienceMode !== "courses" || !courseKey) return;
    let stale = false;
    fetch(`/api/newsletter/course-audience?courseIds=${courseKey}`, { credentials: "include" })
      .then(async (r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d: CourseAudience) => { if (!stale) setCourseAudience(d); })
      .catch(() => { if (!stale) setCourseAudienceError(true); });
    return () => { stale = true; };
  }, [showEditor, audienceMode, courseKey]);

  // 從課程中心「發電子報給這門課學員」過來：?tag=學員：課程名稱 → 直接開一封只寄給這個標籤的新草稿。
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tag = (params.get("tag") || "").slice(0, 200);
    if (!tag) return;
    setEditingCampaign(null);
    setForm(f => ({ ...f, name: `${tag.replace(/^學員：/, "")} 學員通知`, targetTags: [tag] }));
    setAllTags(tags => tags.includes(tag) ? tags : [...tags, tag]);
    setShowEditor(true);
    params.delete("tag");
    const rest = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}`);
  }, []);

  const openEditor = (campaign?: Campaign) => {
    if (campaign) {
      setEditingCampaign(campaign);
      setForm({
        name: campaign.name, subject: campaign.subject,
        fromName: campaign.fromName, fromEmail: campaign.fromEmail,
        replyTo: campaign.replyTo || "", htmlContent: campaign.htmlContent,
        targetTags: campaign.targetTags || [],
        targetCourseIds: campaign.targetCourseIds || [],
      });
      setAudienceMode((campaign.targetCourseIds || []).length > 0 ? "courses" : "tags");
    } else {
      setEditingCampaign(null);
      setForm({ name: "", subject: "", fromName: "AI大學|AI University", fromEmail: "onboarding@resend.dev", replyTo: "Service@cms-edu.com", htmlContent: "", targetTags: [], targetCourseIds: [] });
      setAudienceMode("tags");
    }
    setShowRecipients(false);
    setShowEditor(true);
  };

  const saveCampaign = async () => {
    if (audienceMode === "courses" && form.targetCourseIds.length === 0) { alert("請至少選一門課程，或改成依標籤寄送"); return; }
    const method = editingCampaign ? "PATCH" : "POST";
    const url = editingCampaign ? `/api/newsletter/campaigns/${editingCampaign.id}` : "/api/newsletter/campaigns";
    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(audienceMode === "courses"
        ? { ...form, targetTags: [] }
        : { ...form, targetCourseIds: [] }),
    });
    if (r.ok) { setShowEditor(false); fetchCampaigns(); }
    else { const d = await r.json(); alert(d.message || "儲存失敗"); }
  };

  const deleteCampaign = async (id: number) => {
    if (!confirm("確定要刪除此活動？")) return;
    await fetch(`/api/newsletter/campaigns/${id}`, { method: "DELETE", credentials: "include" });
    fetchCampaigns();
  };

  const cancelCampaign = async (id: number) => {
    if (!confirm("確定要取消發送？已寄出的信件無法收回，但會立即停止繼續寄送。")) return;
    try {
      const r = await fetch(`/api/newsletter/campaigns/${id}/cancel`, { method: "POST", credentials: "include" });
      const data = await r.json();
      alert(data.message || "取消失敗");
      fetchCampaigns();
    } catch { alert("取消失敗"); }
  };

  const sendCampaign = async (id: number) => {
    if (!confirm("確定要立即發送此活動？發送後無法撤回。")) return;
    setSending(id);
    try {
      const r = await fetch(`/api/newsletter/campaigns/${id}/send`, { method: "POST", credentials: "include" });
      const data = await r.json();
      alert(data.message ? `${data.message}，收件人數: ${data.totalRecipients}` : "發送失敗");
      setTimeout(fetchCampaigns, 3000);
    } catch { alert("發送失敗"); }
    setSending(null);
  };

  const scheduleCampaign = async (id: number) => {
    if (!scheduleDate) { alert("請選擇排程時間"); return; }
    // The picker gives local time without a zone; send an absolute instant.
    const when = new Date(scheduleDate);
    if (Number.isNaN(when.getTime())) { alert("排程時間格式不正確"); return; }
    const r = await fetch(`/api/newsletter/campaigns/${id}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ scheduledAt: when.toISOString() }),
    });
    if (r.ok) { setShowSchedule(null); setScheduleDate(""); fetchCampaigns(); }
    else { const d = await r.json().catch(() => ({})); alert(d.message || "排程失敗"); }
  };

  const approveCampaign = async (c: Campaign) => {
    const when = c.scheduledAt ? new Date(c.scheduledAt).toLocaleString() : "排定時間";
    if (!confirm(`確認這封電子報會在 ${when} 自動寄出？寄出後無法收回，建議先按預覽看過內容。`)) return;
    const r = await fetch(`/api/newsletter/campaigns/${c.id}/approve`, { method: "POST", credentials: "include" });
    if (!r.ok) { const d = await r.json().catch(() => ({})); alert(d.message || "確認失敗"); }
    fetchCampaigns();
  };

  const viewLogs = async (id: number) => {
    if (showLogs === id) { setShowLogs(null); return; }
    setShowLogs(id);
    setLogsLoading(true);
    try {
      const r = await fetch(`/api/newsletter/campaigns/${id}/logs`, { credentials: "include" });
      setLogs(await r.json());
    } catch {}
    setLogsLoading(false);
  };

  const generateWithAI = async () => {
    if (!form.subject) { alert("請先填寫郵件主旨"); return; }
    if (!aiBrief) { alert("請輸入內容描述"); return; }
    setAiGenerating(true);
    try {
      const r = await fetch("/api/newsletter/campaigns/generate-content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ subject: form.subject, brief: aiBrief }),
      });
      const data = await r.json();
      if (r.ok && data.html) {
        setForm((prev) => ({ ...prev, htmlContent: data.html }));
      } else {
        alert(data.message || "AI 生成失敗");
      }
    } catch { alert("AI 生成失敗，請稍後再試"); }
    setAiGenerating(false);
  };

  const toggleCourse = (id: number) => {
    setForm((prev) => ({
      ...prev,
      targetCourseIds: prev.targetCourseIds.includes(id)
        ? prev.targetCourseIds.filter((c) => c !== id)
        : [...prev.targetCourseIds, id],
    }));
  };

  const toggleTag = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      targetTags: prev.targetTags.includes(tag)
        ? prev.targetTags.filter((t) => t !== tag)
        : [...prev.targetTags, tag],
    }));
  };

  if (user?.role !== "admin") {
    return <div className="text-center py-20 text-muted-foreground">沒有權限</div>;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/newsletter">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors"><ArrowLeft className="w-5 h-5" /></button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">郵件活動</h1>
          <p className="text-sm text-muted-foreground mt-1">建立並發送電子報活動</p>
        </div>
        <button onClick={() => openEditor()} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90">
          <Plus className="w-4 h-4" />建立活動
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : loadError ? (
        <div role="alert" className="text-center py-20">
          <p className="text-base text-red-700 mb-3">{loadError}</p>
          <button onClick={fetchCampaigns} className="px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted">重新讀取</button>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg mb-2">尚無郵件活動</p>
          <p className="text-sm">點擊「建立活動」開始製作第一封電子報</p>
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-foreground truncate">{c.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusMap[c.status]?.color || "bg-gray-100"}`}>
                        {statusMap[c.status]?.label || c.status}
                      </span>
                      {c.status === "scheduled" && !c.approvedAt && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">待你確認</span>
                      )}
                      {c.draftedBy === "mcp" && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">AI 草稿</span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">主旨: {c.subject}</p>
                    {(c.targetTags || []).length > 0 && (
                      <div className="flex gap-1 mt-2 flex-wrap">
                        <span className="text-xs text-muted-foreground">目標:</span>
                        {(c.targetTags || []).map((t) => (
                          <span key={t} className="px-1.5 py-0.5 bg-primary/10 text-primary text-xs rounded-full">{t}</span>
                        ))}
                      </div>
                    )}
                    {(c.targetCourseIds || []).length > 0 && (
                      <div className="flex gap-1 mt-2 flex-wrap">
                        <span className="text-xs text-muted-foreground">課程學員:</span>
                        {(c.targetCourseIds || []).map((id) => (
                          <span key={id} className="px-1.5 py-0.5 bg-emerald-100 text-emerald-700 text-xs rounded-full">
                            {courses.find((x) => x.id === id)?.title || `課程 #${id}`}
                          </span>
                        ))}
                      </div>
                    )}
                    {c.status === "sent" && (
                      <p className="text-xs text-muted-foreground mt-2">
                        發送於 {new Date(c.sentAt!).toLocaleString()} · 成功 {c.totalSent} / 失敗 {c.totalFailed} / 總計 {c.totalRecipients}
                      </p>
                    )}
                    {c.status === "scheduled" && c.scheduledAt && (
                      <p className={`text-xs mt-2 ${c.approvedAt ? "text-blue-600" : "text-amber-700"}`}>
                        排程時間: {new Date(c.scheduledAt).toLocaleString()}
                        {c.approvedAt ? " · 已確認，時間到自動寄出" : " · 尚未確認，確認前不會寄出"}
                      </p>
                    )}
                    {c.status === "sending" && (
                      <p className="text-xs text-yellow-700 mt-2">發送中… 已寄出 {c.totalSent} / 總計 {c.totalRecipients}（介面顯示會在發送完成後更新）</p>
                    )}
                    {c.status === "cancelled" && (
                      <p className="text-xs text-muted-foreground mt-2">已取消 · 實際寄出 {c.totalSent} / 失敗 {c.totalFailed} / 預計 {c.totalRecipients}</p>
                    )}
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    {c.htmlContent && (
                      <button onClick={() => setPreviewHtml(c.htmlContent)} className="p-2 border rounded-lg hover:bg-muted" title="預覽">
                        <Eye className="w-4 h-4" />
                      </button>
                    )}
                    {c.status === "draft" && (
                      <>
                        <button onClick={() => openEditor(c)} className="p-2 border rounded-lg hover:bg-muted" title="編輯">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={() => sendCampaign(c.id)} disabled={sending === c.id}
                          className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50" title="立即發送">
                          {sending === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        </button>
                        <button onClick={() => { setShowSchedule(c.id); setScheduleDate(""); }}
                          className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700" title="排程">
                          <Clock className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {c.status === "scheduled" && !c.approvedAt && (
                      <button onClick={() => approveCampaign(c)}
                        className="flex items-center gap-1 px-3 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 text-xs font-medium" title="確認寄送">
                        <CheckCircle className="w-4 h-4" />確認寄送
                      </button>
                    )}
                    {(c.status === "sending" || c.status === "scheduled") && (
                      <button onClick={() => cancelCampaign(c.id)}
                        className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700" title="取消發送">
                        <StopCircle className="w-4 h-4" />
                      </button>
                    )}
                    {(c.status === "sent" || c.status === "cancelled") && (
                      <button onClick={() => viewLogs(c.id)} className="p-2 border rounded-lg hover:bg-muted" title="發送紀錄">
                        {showLogs === c.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    )}
                    <button onClick={() => deleteCampaign(c.id)} className="p-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50" title="刪除">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {showLogs === c.id && (
                <div className="border-t border-border px-5 py-4 bg-muted/20">
                  {logsLoading ? (
                    <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin" /></div>
                  ) : logs.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">無發送紀錄</p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {logs.map((log) => (
                        <div key={log.id} className="flex items-center gap-2 text-sm py-1">
                          {log.status === "sent" ? <CheckCircle className="w-3.5 h-3.5 text-green-600 flex-shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />}
                          <span className="flex-1 truncate">{log.email}</span>
                          {log.errorMessage && <span className="text-xs text-red-500 truncate max-w-[200px]">{log.errorMessage}</span>}
                          <span className="text-xs text-muted-foreground flex-shrink-0">{new Date(log.sentAt).toLocaleTimeString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showSchedule !== null && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="font-bold text-lg mb-4">排程發送</h3>
            <input type="datetime-local" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm mb-4" />
            <div className="flex gap-2">
              <button onClick={() => setShowSchedule(null)} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={() => scheduleCampaign(showSchedule)} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">設定排程</button>
            </div>
          </div>
        </div>
      )}

      {previewHtml && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-xl">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-bold">郵件預覽</h3>
              <button onClick={() => setPreviewHtml(null)} className="p-1 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-hidden p-4">
              <iframe
                srcDoc={previewHtml}
                sandbox="allow-same-origin"
                className="w-full border-0"
                style={{ height: "calc(80vh - 80px)" }}
                title="郵件預覽"
              />
            </div>
          </div>
        </div>
      )}

      {showEditor && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-xl">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">{editingCampaign ? "編輯活動" : "建立活動"}</h3>
              <button onClick={() => setShowEditor(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">活動名稱 *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="例：六月促銷電子報" />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">郵件主旨 *</label>
                  <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="例：限時優惠！AI 課程特價中" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">寄件人名稱</label>
                  <input value={form.fromName} onChange={(e) => setForm({ ...form, fromName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">寄件人 Email</label>
                  <input value={form.fromEmail} onChange={(e) => setForm({ ...form, fromEmail: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">回覆 Email</label>
                  <input value={form.replyTo} onChange={(e) => setForm({ ...form, replyTo: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">收件對象</label>
                <div className="inline-flex rounded-lg border overflow-hidden text-sm">
                  <button type="button" onClick={() => setAudienceMode("tags")}
                    className={`px-3 py-1.5 ${audienceMode === "tags" ? "bg-primary text-white" : "hover:bg-muted"}`}>
                    電子報訂閱者
                  </button>
                  <button type="button" onClick={() => setAudienceMode("courses")}
                    className={`px-3 py-1.5 border-l ${audienceMode === "courses" ? "bg-primary text-white" : "hover:bg-muted"}`}>
                    課程學員
                  </button>
                </div>
              </div>
              {audienceMode === "courses" && (
                <div>
                  <label className="text-sm font-medium block mb-1">選擇課程（可複選，擁有任一門的學員都會收到）</label>
                  <div className="flex gap-2 flex-wrap">
                    {courses.map((course) => (
                      <button key={course.id} type="button" onClick={() => toggleCourse(course.id)}
                        className={`px-3 py-1 rounded-full text-sm border transition-colors ${
                          form.targetCourseIds.includes(course.id) ? "bg-primary text-white border-primary" : "border-border hover:bg-muted"
                        }`}>
                        {course.title}（{course.students} 人）
                      </button>
                    ))}
                    {courses.length === 0 && <span className="text-sm text-muted-foreground">讀不到課程清單，請重新整理</span>}
                  </div>
                  {form.targetCourseIds.length > 0 && (
                    <div className="mt-3 rounded-lg border bg-muted/40 p-3 text-sm">
                      {courseAudienceError ? (
                        <p className="text-red-600">讀不到學員名單，請稍後再試</p>
                      ) : !courseAudience ? (
                        <p className="text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />計算收件人數…</p>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-3">
                            <p>
                              現在寄出會寄給 <b>{courseAudience.total}</b> 位學員
                              {courseAudience.optedOut > 0 && <span className="text-muted-foreground">（另有 {courseAudience.optedOut} 位已退訂或信箱無效，不會寄）</span>}
                            </p>
                            {courseAudience.total > 0 && (
                              <button type="button" onClick={() => setShowRecipients((v) => !v)} className="text-primary shrink-0 hover:underline">
                                {showRecipients ? "收起名單" : "查看名單"}
                              </button>
                            )}
                          </div>
                          {showRecipients && (
                            <ul className="mt-2 max-h-48 overflow-y-auto divide-y bg-white rounded border">
                              {courseAudience.recipients.map((m) => (
                                <li key={m.userId} className="px-3 py-1.5 flex justify-between gap-3">
                                  <span className="truncate">{m.name}</span>
                                  <span className="text-muted-foreground truncate">{m.email}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          <p className="text-xs text-muted-foreground mt-2">名單在實際寄出時重新計算：之後才買的學員也會收到，已退費的不會。</p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
              <div className={audienceMode === "tags" ? "" : "hidden"}>
                <label className="text-sm font-medium block mb-1">目標標籤（不選則發給所有訂閱者）</label>
                <div className="flex gap-2 flex-wrap">
                  {allTags.map((tag) => (
                    <button key={tag} onClick={() => toggleTag(tag)}
                      className={`px-3 py-1 rounded-full text-sm border transition-colors ${
                        form.targetTags.includes(tag) ? "bg-primary text-white border-primary" : "border-border hover:bg-muted"
                      }`}>
                      {tag}
                    </button>
                  ))}
                  {allTags.length === 0 && <span className="text-sm text-muted-foreground">尚無標籤（請先在訂閱者加上標籤）</span>}
                </div>
              </div>
              <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl p-4 border border-purple-200">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <label className="text-sm font-bold text-purple-700">AI 自動生成郵件內容</label>
                </div>
                <textarea value={aiBrief} onChange={(e) => setAiBrief(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-purple-200 rounded-lg text-sm mb-3 bg-white"
                  placeholder="描述這封郵件的重點，例如：推廣限時早鳥優惠，強調課程的三大亮點（AI 自動化、零代碼、AI 創業），附上學員好評見證，鼓勵讀者把握機會報名"
                />
                <button onClick={generateWithAI} disabled={aiGenerating}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium hover:from-purple-700 hover:to-blue-700 disabled:opacity-50 transition-all">
                  {aiGenerating ? (
                    <><Loader2 className="w-4 h-4 animate-spin" />AI 生成中...</>
                  ) : (
                    <><Sparkles className="w-4 h-4" />用 AI 生成郵件</>
                  )}
                </button>
                <p className="text-xs text-purple-500 mt-2">請先填寫上方「郵件主旨」，再輸入內容描述，AI 會自動生成完整的 HTML 郵件</p>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium">郵件 HTML 內容</label>
                  {form.htmlContent && (
                    <button onClick={() => setPreviewHtml(form.htmlContent)} className="flex items-center gap-1 text-xs text-primary hover:underline">
                      <Eye className="w-3 h-3" />預覽
                    </button>
                  )}
                </div>
                <textarea value={form.htmlContent} onChange={(e) => setForm({ ...form, htmlContent: e.target.value })}
                  rows={12}
                  className="w-full px-3 py-2 border rounded-lg text-sm font-mono"
                  placeholder="<h1>Hello!</h1><p>這是郵件內容...</p>"
                />
                <p className="text-xs text-muted-foreground mt-1">AI 生成後可手動微調，支援 HTML 格式與 inline CSS</p>
              </div>
            </div>
            <div className="p-5 border-t flex gap-2">
              <button onClick={() => setShowEditor(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={saveCampaign} className="flex-1 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium">
                {editingCampaign ? "更新" : "建立"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
