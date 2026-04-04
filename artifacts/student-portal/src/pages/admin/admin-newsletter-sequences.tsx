import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Plus, Edit3, Trash2, X, Play, Pause, ChevronDown, ChevronUp, Clock } from "lucide-react";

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
}

interface Enrollment {
  id: number;
  subscriberId: number;
  currentStep: number;
  status: string;
  email: string | null;
  name: string | null;
  startedAt: string;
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

  const fetchSequences = async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/newsletter/sequences", { credentials: "include" });
      setSequences(await r.json());
    } catch {}
    setLoading(false);
  };

  React.useEffect(() => { fetchSequences(); }, []);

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
    await fetch(`/api/newsletter/sequences/${seq.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isActive: !seq.isActive }),
    });
    fetchSequences();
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
    setDetailLoading(true);
    try {
      const r = await fetch(`/api/newsletter/sequences/${id}`, { credentials: "include" });
      const data = await r.json();
      setDetail({ steps: data.steps, enrollments: data.enrollments });
    } catch {}
    setDetailLoading(false);
  };

  const addStep = async () => {
    if (!expandedId) return;
    const stepsCount = detail?.steps?.length || 0;
    const method = editStepId ? "PATCH" : "POST";
    const url = editStepId
      ? `/api/newsletter/sequences/steps/${editStepId}`
      : `/api/newsletter/sequences/${expandedId}/steps`;

    await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...stepForm, stepOrder: stepsCount + 1 }),
    });
    setShowAddStep(false);
    setEditStepId(null);
    setStepForm({ subject: "", htmlContent: "", delayDays: 1 });
    loadDetail(expandedId);
  };

  const editStep = (step: Step) => {
    setEditStepId(step.id);
    setStepForm({ subject: step.subject, htmlContent: step.htmlContent, delayDays: step.delayDays });
    setShowAddStep(true);
  };

  const deleteStep = async (stepId: number) => {
    if (!confirm("確定要刪除此步驟？")) return;
    await fetch(`/api/newsletter/sequences/steps/${stepId}`, { method: "DELETE", credentials: "include" });
    if (expandedId) loadDetail(expandedId);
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
          <p className="text-sm text-muted-foreground mt-1">設定多步驟自動發送郵件序列</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90">
          <Plus className="w-4 h-4" />建立序列
        </button>
      </div>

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
                                  等待 {step.delayDays} 天後發送
                                </div>
                              </div>
                              <div className="flex gap-1">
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
                          <div className="max-h-40 overflow-y-auto space-y-1">
                            {detail.enrollments.map((e) => (
                              <div key={e.id} className="flex items-center gap-2 text-sm py-1">
                                <span className="flex-1 truncate">{e.email || "Unknown"}</span>
                                <span className="text-xs text-muted-foreground">步驟 {e.currentStep}</span>
                                <span className={`px-1.5 py-0.5 rounded text-xs ${e.status === "active" ? "bg-green-100 text-green-700" : e.status === "completed" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"}`}>
                                  {e.status === "active" ? "進行中" : e.status === "completed" ? "已完成" : e.status}
                                </span>
                              </div>
                            ))}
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
                <p className="text-xs text-muted-foreground mt-1">入列後等待幾天才發送（第一步設 0 = 立即發送）</p>
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">HTML 內容</label>
                <textarea value={stepForm.htmlContent} onChange={(e) => setStepForm({ ...stepForm, htmlContent: e.target.value })}
                  rows={8} className="w-full px-3 py-2 border rounded-lg text-sm font-mono" />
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
