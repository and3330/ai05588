import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Plus, Edit3, Trash2, X, Play, Pause, ChevronDown, ChevronUp, Clock, Send, UserPlus } from "lucide-react";

interface Sequence {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  autoEnroll: boolean;
  autoEnrollTags: string[];
  totalEnrolled: number;
  totalCompleted: number;
  createdAt: string;
}

interface Step {
  id: number;
  sequenceId: number;
  stepOrder: number;
  delayDays: number;
  subject: string;
  htmlContent: string;
  sent?: number;
  failed?: number;
}

interface Enrollment {
  id: number;
  subscriberId: number;
  currentStep: number;
  status: string;
  email: string | null;
  name: string | null;
  startedAt: string;
  nextSendAt: string | null;
  attempts: number;
  lastError: string | null;
}

const ENROLLMENT_STATUS: Record<string, { label: string; className: string }> = {
  active: { label: "進行中", className: "bg-green-100 text-green-700" },
  completed: { label: "已完成", className: "bg-blue-100 text-blue-700" },
  paused: { label: "已暫停", className: "bg-yellow-100 text-yellow-700" },
  cancelled: { label: "已取消", className: "bg-gray-100 text-gray-500" },
};

// The server stores times in UTC without a zone.
function formatTime(value: string | null) {
  if (!value) return "";
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function readMessage(r: Response, fallback: string) {
  try { return (await r.json()).message || fallback; } catch { return fallback; }
}

export default function AdminNewsletterSequences() {
  const { data: user } = useGetMe();
  const [sequences, setSequences] = React.useState<Sequence[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showCreate, setShowCreate] = React.useState(false);
  const [createForm, setCreateForm] = React.useState({ name: "", description: "" });
  const [expandedId, setExpandedId] = React.useState<number | null>(null);
  const [detail, setDetail] = React.useState<{ steps: Step[]; enrollments: Enrollment[] } | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [showAddStep, setShowAddStep] = React.useState(false);
  const [stepForm, setStepForm] = React.useState({ subject: "", htmlContent: "", delayDays: 1 });
  const [editStepId, setEditStepId] = React.useState<number | null>(null);
  const [allTags, setAllTags] = React.useState<string[]>([]);
  const [enrollFor, setEnrollFor] = React.useState<Sequence | null>(null);
  const [enrollTags, setEnrollTags] = React.useState<string[]>([]);
  const [enrollAll, setEnrollAll] = React.useState(false);
  const [autoTagsDraft, setAutoTagsDraft] = React.useState("");
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const fetchSequences = async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/newsletter/sequences", { credentials: "include" });
      setSequences(await r.json());
    } catch {}
    setLoading(false);
  };

  React.useEffect(() => {
    fetchSequences();
    fetch("/api/newsletter/subscriber-tags", { credentials: "include" })
      .then(r => (r.ok ? r.json() : [])).then(tags => setAllTags(Array.isArray(tags) ? tags : [])).catch(() => {});
  }, []);

  const patchSequence = async (id: number, body: Record<string, unknown>) => {
    const r = await fetch(`/api/newsletter/sequences/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body),
    });
    if (!r.ok) setNotice(await readMessage(r, "更新失敗"));
    await fetchSequences();
  };

  const refreshDetail = async (id: number) => {
    try {
      const r = await fetch(`/api/newsletter/sequences/${id}`, { credentials: "include" });
      const data = await r.json();
      setDetail({ steps: data.steps, enrollments: data.enrollments });
    } catch {}
  };

  const submitEnroll = async () => {
    if (!enrollFor) return;
    setBusy(true);
    const r = await fetch(`/api/newsletter/sequences/${enrollFor.id}/enroll`, {
      method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
      body: JSON.stringify(enrollAll ? { all: true } : { tags: enrollTags }),
    });
    setBusy(false);
    if (r.ok) {
      const data = await r.json();
      setNotice(`已加入 ${data.enrolled} 人${data.skipped ? `，${data.skipped} 人已在序列中` : ""}`);
      setEnrollFor(null); setEnrollTags([]); setEnrollAll(false);
      await fetchSequences();
      if (expandedId === enrollFor.id) await refreshDetail(enrollFor.id);
    } else setNotice(await readMessage(r, "加入失敗"));
  };

  const setEnrollmentStatus = async (enrollmentId: number, status: "active" | "paused" | "cancelled") => {
    if (status === "cancelled" && !confirm("確定要把這位訂閱者移出序列？移出後不會再收到後面的信。")) return;
    const r = await fetch(`/api/newsletter/sequences/enrollments/${enrollmentId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ status }),
    });
    if (!r.ok) setNotice(await readMessage(r, "更新失敗"));
    if (expandedId) await refreshDetail(expandedId);
  };

  const sendTest = async (step: Step) => {
    const email = prompt("測試信要寄到哪個 Email？", user?.email || "");
    if (!email) return;
    const r = await fetch(`/api/newsletter/sequences/steps/${step.id}/test`, {
      method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ email }),
    });
    setNotice(r.ok ? `測試信已寄到 ${email}` : await readMessage(r, "寄送失敗"));
  };

  const handleCreate = async () => {
    const r = await fetch("/api/newsletter/sequences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(createForm),
    });
    if (r.ok) { setShowCreate(false); setCreateForm({ name: "", description: "" }); fetchSequences(); }
  };

  const toggleActive = async (seq: Sequence) => {
    if (!seq.isActive && !confirm(`啟用「${seq.name}」後，已加入的訂閱者會依步驟開始收到信。確定啟用？`)) return;
    await patchSequence(seq.id, { isActive: !seq.isActive });
  };

  const deleteSequence = async (id: number) => {
    if (!confirm("確定要刪除此序列？所有步驟和入列記錄都會被刪除。")) return;
    await fetch(`/api/newsletter/sequences/${id}`, { method: "DELETE", credentials: "include" });
    if (expandedId === id) { setExpandedId(null); setDetail(null); }
    fetchSequences();
  };

  const loadDetail = async (id: number) => {
    if (expandedId === id) { setExpandedId(null); setDetail(null); return; }
    setExpandedId(id);
    setAutoTagsDraft((sequences.find(q => q.id === id)?.autoEnrollTags ?? []).join("、"));
    setDetailLoading(true);
    await refreshDetail(id);
    setDetailLoading(false);
  };

  const addStep = async () => {
    if (!expandedId) return;
    const stepsCount = detail?.steps?.length || 0;
    const method = editStepId ? "PATCH" : "POST";
    const url = editStepId
      ? `/api/newsletter/sequences/steps/${editStepId}`
      : `/api/newsletter/sequences/${expandedId}/steps`;

    // An edited step keeps its place; only a new one goes to the end.
    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(editStepId ? stepForm : { ...stepForm, stepOrder: stepsCount + 1 }),
    });
    if (!r.ok) { setNotice(await readMessage(r, "儲存失敗")); return; }
    setShowAddStep(false);
    setEditStepId(null);
    setStepForm({ subject: "", htmlContent: "", delayDays: 1 });
    await refreshDetail(expandedId);
  };

  const editStep = (step: Step) => {
    setEditStepId(step.id);
    setStepForm({ subject: step.subject, htmlContent: step.htmlContent, delayDays: step.delayDays });
    setShowAddStep(true);
  };

  const deleteStep = async (stepId: number) => {
    if (!confirm("確定要刪除此步驟？")) return;
    await fetch(`/api/newsletter/sequences/steps/${stepId}`, { method: "DELETE", credentials: "include" });
    if (expandedId) await refreshDetail(expandedId);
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
          <h1 className="text-2xl font-display font-bold text-foreground">自動序列</h1>
          <p className="text-sm text-muted-foreground mt-1">訂閱者加入後，依每一步的等待天數自動收到信；序列要「啟用」才會寄</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90">
          <Plus className="w-4 h-4" />建立序列
        </button>
      </div>

      {notice && (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">
          <span className="flex-1">{notice}</span>
          <button onClick={() => setNotice(null)} aria-label="關閉訊息"><X className="w-4 h-4" /></button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : sequences.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg mb-2">尚無自動序列</p>
          <p className="text-sm">建立序列來自動依序發送郵件給訂閱者</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sequences.map((seq) => (
            <div key={seq.id} className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 cursor-pointer" onClick={() => loadDetail(seq.id)}>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-foreground">{seq.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${seq.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                        {seq.isActive ? "啟用中" : "已停用"}
                      </span>
                    </div>
                    {seq.description && <p className="text-sm text-muted-foreground">{seq.description}</p>}
                    <p className="text-xs text-muted-foreground mt-1">入列: {seq.totalEnrolled || 0} · 完成: {seq.totalCompleted || 0}</p>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button onClick={() => { setEnrollFor(seq); setEnrollTags([]); setEnrollAll(false); }}
                      className="p-2 border rounded-lg hover:bg-muted" title="加入現有訂閱者" aria-label="加入現有訂閱者">
                      <UserPlus className="w-4 h-4" />
                    </button>
                    <button onClick={() => toggleActive(seq)}
                      className={`p-2 rounded-lg border ${seq.isActive ? "text-yellow-600 border-yellow-200 hover:bg-yellow-50" : "text-green-600 border-green-200 hover:bg-green-50"}`}
                      title={seq.isActive ? "停用" : "啟用"}>
                      {seq.isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button onClick={() => loadDetail(seq.id)} className="p-2 border rounded-lg hover:bg-muted">
                      {expandedId === seq.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    <button onClick={() => deleteSequence(seq.id)} className="p-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {expandedId === seq.id && (
                <div className="border-t border-border px-5 py-4 bg-muted/20">
                  {detailLoading ? (
                    <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin" /></div>
                  ) : detail ? (
                    <div className="space-y-4">
                      <div className="rounded-xl border bg-white p-3">
                        <label className="flex items-center gap-2 text-sm font-medium">
                          <input type="checkbox" checked={seq.autoEnroll} onChange={(e) => patchSequence(seq.id, { autoEnroll: e.target.checked })} />
                          新訂閱者自動加入
                        </label>
                        <p className="mt-1 text-xs text-muted-foreground">
                          開啟後才新增的訂閱者會自動加入；原本就在名單上的人，請用右上角的「加入現有訂閱者」。
                        </p>
                        {seq.autoEnroll && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <input value={autoTagsDraft} onChange={(e) => setAutoTagsDraft(e.target.value)} list="newsletter-tags"
                              placeholder="限定標籤，用頓號或逗號分開；留空 = 所有新訂閱者"
                              className="min-w-0 flex-1 px-3 py-1.5 border rounded-lg text-sm" />
                            <button onClick={() => patchSequence(seq.id, { autoEnrollTags: autoTagsDraft.split(/[、,，]/).map(t => t.trim()).filter(Boolean) })}
                              className="px-3 py-1.5 text-xs border rounded-lg hover:bg-muted">儲存標籤</button>
                            <datalist id="newsletter-tags">{allTags.map(t => <option key={t} value={t} />)}</datalist>
                            <p className="w-full text-xs text-muted-foreground">
                              目前：{seq.autoEnrollTags?.length ? seq.autoEnrollTags.join("、") : "所有新訂閱者"}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-foreground">步驟 ({detail.steps.length})</h4>
                        <button onClick={() => { setEditStepId(null); setStepForm({ subject: "", htmlContent: "", delayDays: 1 }); setShowAddStep(true); }}
                          className="flex items-center gap-1 px-2 py-1 text-xs bg-primary text-white rounded hover:bg-primary/90">
                          <Plus className="w-3 h-3" />新增步驟
                        </button>
                      </div>

                      {detail.steps.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">尚無步驟，請新增第一個步驟</p>
                      ) : (
                        <div className="space-y-2">
                          {detail.steps.map((step, idx) => (
                            <div key={step.id} className="flex items-center gap-3 p-3 bg-white rounded-xl border">
                              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold flex-shrink-0">
                                {idx + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{step.subject}</p>
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Clock className="w-3 h-3" />
                                  {step.delayDays === 0
                                    ? (idx === 0 ? "加入後立即寄出" : "上一封寄出後接著寄")
                                    : `${idx === 0 ? "加入後" : "上一封寄出後"}等 ${step.delayDays} 天`}
                                  <span className="ml-2">已寄 {step.sent ?? 0}{step.failed ? ` · 失敗 ${step.failed}` : ""}</span>
                                </div>
                              </div>
                              <div className="flex gap-1">
                                <button onClick={() => sendTest(step)} className="p-1 hover:bg-muted rounded" title="寄測試信" aria-label="寄測試信"><Send className="w-3.5 h-3.5" /></button>
                                <button onClick={() => editStep(step)} className="p-1 hover:bg-muted rounded"><Edit3 className="w-3.5 h-3.5" /></button>
                                <button onClick={() => deleteStep(step.id)} className="p-1 hover:bg-red-50 text-red-500 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {detail.enrollments.length > 0 && (
                        <div>
                          <h4 className="font-bold text-sm text-foreground mb-2">入列記錄 ({detail.enrollments.length})</h4>
                          <div className="max-h-64 overflow-y-auto space-y-1">
                            {detail.enrollments.map((e) => {
                              const status = ENROLLMENT_STATUS[e.status] ?? { label: e.status, className: "bg-gray-100 text-gray-500" };
                              return (
                                <div key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm py-1">
                                  <span className="min-w-0 flex-1 truncate">{e.email || "Unknown"}</span>
                                  <span className="text-xs text-muted-foreground">
                                    已寄 {e.currentStep}/{detail.steps.length}
                                    {e.status === "active" && e.nextSendAt ? ` · 下一封 ${formatTime(e.nextSendAt)}` : ""}
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded text-xs ${status.className}`}>{status.label}</span>
                                  {e.status === "active" && <button onClick={() => setEnrollmentStatus(e.id, "paused")} className="text-xs text-muted-foreground underline">暫停</button>}
                                  {e.status === "paused" && <button onClick={() => setEnrollmentStatus(e.id, "active")} className="text-xs text-primary underline">繼續</button>}
                                  {(e.status === "active" || e.status === "paused") && <button onClick={() => setEnrollmentStatus(e.id, "cancelled")} className="text-xs text-red-600 underline">移出</button>}
                                  {e.lastError && e.status !== "completed" && (
                                    <span className="w-full truncate text-xs text-red-600" title={e.lastError}>寄送失敗 {e.attempts} 次：{e.lastError}</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">建立自動序列</h3>
              <button onClick={() => setShowCreate(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium block mb-1">名稱 *</label>
                <input value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="例：新學員歡迎序列" />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">說明</label>
                <textarea value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="選填" />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowCreate(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={handleCreate} className="flex-1 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium">建立</button>
            </div>
          </div>
        </div>
      )}

      {enrollFor && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-bold text-lg">加入現有訂閱者</h3>
              <button onClick={() => setEnrollFor(null)} aria-label="關閉"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-sm text-muted-foreground mb-4">加入「{enrollFor.name}」。已經在這個序列裡的人不會重複加入；已退訂的人不會加入。</p>
            <label className="flex items-center gap-2 text-sm mb-3">
              <input type="checkbox" checked={enrollAll} onChange={(e) => setEnrollAll(e.target.checked)} />
              所有訂閱中的人
            </label>
            {!enrollAll && (
              allTags.length === 0 ? (
                <p className="text-sm text-muted-foreground">名單上還沒有任何標籤。</p>
              ) : (
                <div>
                  <p className="text-sm font-medium mb-2">有以下任一標籤的人</p>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                    {allTags.map(tag => {
                      const on = enrollTags.includes(tag);
                      return (
                        <button key={tag} type="button" aria-pressed={on}
                          onClick={() => setEnrollTags(on ? enrollTags.filter(t => t !== tag) : [...enrollTags, tag])}
                          className={`px-3 py-1 rounded-full text-xs border ${on ? "bg-primary text-white border-primary" : "hover:bg-muted"}`}>
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}
            {!enrollFor.isActive && <p className="mt-3 text-xs text-yellow-700">這個序列目前是停用的，加入後要等啟用才會開始寄信。</p>}
            <div className="flex gap-2 mt-5">
              <button onClick={() => setEnrollFor(null)} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={submitEnroll} disabled={busy || (!enrollAll && enrollTags.length === 0)}
                className="flex-1 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium disabled:opacity-50">
                {busy ? "加入中…" : "加入"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddStep && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">{editStepId ? "編輯步驟" : "新增步驟"}</h3>
              <button onClick={() => { setShowAddStep(false); setEditStepId(null); }}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium block mb-1">郵件主旨 *</label>
                <input value={stepForm.subject} onChange={(e) => setStepForm({ ...stepForm, subject: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">延遲天數</label>
                <input type="number" min={0} value={stepForm.delayDays} onChange={(e) => setStepForm({ ...stepForm, delayDays: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border rounded-lg text-sm" />
                <p className="text-xs text-muted-foreground mt-1">上一封寄出後等幾天再寄這封；第一步是「加入序列後」等幾天，0 = 立即寄出。</p>
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">HTML 內容</label>
                <textarea value={stepForm.htmlContent} onChange={(e) => setStepForm({ ...stepForm, htmlContent: e.target.value })}
                  rows={8} className="w-full px-3 py-2 border rounded-lg text-sm font-mono" />
                <p className="text-xs text-muted-foreground mt-1">可用 {"{{name}}"} 帶入收件人姓名。信尾會自動加上取消訂閱連結。</p>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => { setShowAddStep(false); setEditStepId(null); }} className="flex-1 px-4 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={addStep} className="flex-1 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium">{editStepId ? "更新" : "新增"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
