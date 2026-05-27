import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type Tmpl = {
  id: number;
  code: string;
  name: string;
  subject: string;
  htmlBody: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type VarRef = { key: string; desc: string };

type EditState = {
  open: boolean;
  mode: "create" | "edit";
  data: Partial<Tmpl>;
};

const EMPTY: EditState = { open: false, mode: "create", data: {} };

const STARTER_HTML = `<div style="font-family: 'Microsoft JhengHei', 'PingFang TC', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; color: #374151; line-height: 1.8;">
  <p style="font-size: 16px;">嗨 {{name}}，</p>

  <p>歡迎加入「{{productTitle}}」！</p>
  <p>你購買的方案：<strong>{{planTitle}}</strong></p>

  <p>本次開通的課程：</p>
  {{courseListHtml}}

  <p>請使用以下資訊登入學員後台開始學習：</p>
  {{credentialsBlock}}

  <p><a href="{{loginUrl}}" style="color: #7c3aed; font-weight: bold;">立即登入</a></p>

  {{footer}}
</div>`;

export default function AdminEmailTemplates() {
  const { toast } = useToast();
  const [list, setList] = useState<Tmpl[]>([]);
  const [vars, setVars] = useState<VarRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<EditState>(EMPTY);
  const [preview, setPreview] = useState<{
    open: boolean;
    subject: string;
    html: string;
    code: string;
  }>({ open: false, subject: "", html: "", code: "" });
  const [testTo, setTestTo] = useState("");
  const [testCode, setTestCode] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/email-templates", { credentials: "include" });
      if (!r.ok) throw new Error("讀取失敗");
      const data = await r.json();
      setList(data.templates || []);
      setVars(data.variables || []);
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  function openCreate() {
    setEdit({
      open: true,
      mode: "create",
      data: {
        code: "",
        name: "",
        subject: "歡迎加入 {{productTitle}} — 你的課程已開通",
        htmlBody: STARTER_HTML,
        description: "",
        isActive: true,
      },
    });
  }

  function openEdit(t: Tmpl) {
    setEdit({ open: true, mode: "edit", data: { ...t } });
  }

  async function save() {
    const d = edit.data;
    if (!d.code || !d.name || !d.subject || !d.htmlBody) {
      toast({ title: "請填寫代碼、名稱、主旨、HTML 內容", variant: "destructive" });
      return;
    }
    try {
      const r = edit.mode === "create"
        ? await fetch("/api/admin/email-templates", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(d),
          })
        : await fetch(`/api/admin/email-templates/${d.code}`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(d),
          });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.message || "儲存失敗");
      }
      toast({ title: "已儲存" });
      setEdit(EMPTY);
      load();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  async function remove(t: Tmpl) {
    if (!confirm(`確定刪除模板「${t.name}」？已綁定方案的話將回退為預設信件。`)) return;
    try {
      const r = await fetch(`/api/admin/email-templates/${t.code}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) throw new Error("刪除失敗");
      toast({ title: "已刪除" });
      load();
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  async function doPreview(t: Tmpl) {
    try {
      const r = await fetch(`/api/admin/email-templates/${t.code}/preview`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!r.ok) throw new Error("預覽失敗");
      const data = await r.json();
      setPreview({ open: true, subject: data.subject, html: data.html, code: t.code });
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  async function doTest(code: string, to: string) {
    if (!to) { toast({ title: "請填寫收件 Email", variant: "destructive" }); return; }
    try {
      const r = await fetch(`/api/admin/email-templates/${code}/test`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to }),
      });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.message || "寄送失敗");
      }
      toast({ title: "已寄出測試信", description: `收件人：${to}` });
      setTestCode(null);
      setTestTo("");
    } catch (e: any) {
      toast({ title: "錯誤", description: e.message, variant: "destructive" });
    }
  }

  const variableHelp = useMemo(
    () => vars.map((v) => `{{${v.key}}} — ${v.desc}`).join("\n"),
    [vars],
  );

  return (
    <>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">歡迎信模板</h1>
            <p className="text-sm text-muted-foreground mt-1">
              依「產品 / 方案」綁定不同的歡迎信內容。沒有綁定模板的方案會使用系統預設的歡迎信。
            </p>
          </div>
          <Button onClick={openCreate}>+ 新增模板</Button>
        </div>

        {vars.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">可用變數</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                {vars.map((v) => (
                  <div key={v.key} className="flex items-start gap-2">
                    <code className="px-2 py-0.5 rounded bg-muted text-primary font-mono text-xs whitespace-nowrap">
                      {`{{${v.key}}}`}
                    </code>
                    <span className="text-muted-foreground">{v.desc}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 text-sm text-muted-foreground">載入中…</div>
            ) : list.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                還沒有任何模板。點右上「新增模板」開始建立。
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left p-3">代碼</th>
                    <th className="text-left p-3">名稱</th>
                    <th className="text-left p-3">主旨</th>
                    <th className="text-left p-3">啟用</th>
                    <th className="text-right p-3">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((t) => (
                    <tr key={t.id} className="border-b hover:bg-muted/20">
                      <td className="p-3 font-mono text-xs">{t.code}</td>
                      <td className="p-3">{t.name}</td>
                      <td className="p-3 text-muted-foreground">{t.subject}</td>
                      <td className="p-3">{t.isActive ? "是" : "否"}</td>
                      <td className="p-3 text-right space-x-2 whitespace-nowrap">
                        <Button variant="outline" size="sm" onClick={() => doPreview(t)}>預覽</Button>
                        <Button variant="outline" size="sm" onClick={() => { setTestCode(t.code); setTestTo(""); }}>測試寄送</Button>
                        <Button variant="outline" size="sm" onClick={() => openEdit(t)}>編輯</Button>
                        <Button variant="outline" size="sm" onClick={() => remove(t)}>刪除</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit dialog */}
      <Dialog open={edit.open} onOpenChange={(o) => !o && setEdit(EMPTY)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{edit.mode === "create" ? "新增歡迎信模板" : "編輯歡迎信模板"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>代碼（小寫英數字與連字號，建立後不可修改）</Label>
                <Input
                  value={edit.data.code || ""}
                  disabled={edit.mode === "edit"}
                  onChange={(e) => setEdit((s) => ({ ...s, data: { ...s.data, code: e.target.value } }))}
                  placeholder="ai-video-welcome"
                />
              </div>
              <div>
                <Label>名稱（給管理員辨識用）</Label>
                <Input
                  value={edit.data.name || ""}
                  onChange={(e) => setEdit((s) => ({ ...s, data: { ...s.data, name: e.target.value } }))}
                  placeholder="AI 影音實戰 — 歡迎信"
                />
              </div>
            </div>
            <div>
              <Label>主旨（可使用變數，如 {`{{productTitle}}`}）</Label>
              <Input
                value={edit.data.subject || ""}
                onChange={(e) => setEdit((s) => ({ ...s, data: { ...s.data, subject: e.target.value } }))}
              />
            </div>
            <div>
              <Label>說明（選填）</Label>
              <Input
                value={edit.data.description || ""}
                onChange={(e) => setEdit((s) => ({ ...s, data: { ...s.data, description: e.target.value } }))}
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label>HTML 內容</Label>
                <span className="text-xs text-muted-foreground">支援 {`{{變數}}`} 替換</span>
              </div>
              <Textarea
                value={edit.data.htmlBody || ""}
                onChange={(e) => setEdit((s) => ({ ...s, data: { ...s.data, htmlBody: e.target.value } }))}
                rows={18}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground mt-1 whitespace-pre-line">{variableHelp}</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={edit.data.isActive !== false}
                onChange={(e) => {
                  const v = e.target.checked;
                  setEdit((s) => ({ ...s, data: { ...s.data, isActive: v } }));
                }}
              />
              <Label>啟用</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(EMPTY)}>取消</Button>
            <Button onClick={save}>儲存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview dialog */}
      <Dialog open={preview.open} onOpenChange={(o) => !o && setPreview({ ...preview, open: false })}>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>預覽：{preview.code}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div className="text-sm">
              <span className="text-muted-foreground">主旨：</span>
              <span className="font-medium">{preview.subject}</span>
            </div>
            <iframe
              title="email-preview"
              srcDoc={preview.html}
              className="w-full border rounded"
              style={{ height: "60vh" }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview({ ...preview, open: false })}>關閉</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test send dialog */}
      <Dialog open={!!testCode} onOpenChange={(o) => !o && setTestCode(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>測試寄送：{testCode}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label>收件 Email（選填，留空則寄到您的管理員帳號 Email）</Label>
              <Input
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
                placeholder="（預設為您的管理員 Email）"
              />
              <p className="text-xs text-muted-foreground mt-1">
                為避免濫用，測試信只能寄到您本人的管理員 Email。會用範例變數渲染，主旨自動加上「[測試]」。
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTestCode(null)}>取消</Button>
            <Button onClick={() => testCode && doTest(testCode, testTo)}>寄送</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
