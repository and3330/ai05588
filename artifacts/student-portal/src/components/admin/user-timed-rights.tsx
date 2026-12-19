import React from "react";
type Right={id:string;title:string;kind:"monthly_live"|"recordings";startsAt:string;expiresAt:string;status:"active"|"expired"|"scheduled"};
const date=(value:string)=>new Date(value).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"});
export function UserTimedRights({userId,onChanged}:{userId:number;onChanged:()=>void}) {
  const [rows,setRows]=React.useState<Right[]|null>(null);
  const [error,setError]=React.useState("");
  const [busy,setBusy]=React.useState(false);
  const [action,setAction]=React.useState<{type:"grant_monthly_year"|"revoke";id?:string;key:string}|null>(null);
  const [reason,setReason]=React.useState("");
  const load=React.useCallback(async()=>{
    try{
      const res=await fetch(`/api/admin/users/${userId}/timed-rights`,{credentials:"include"});
      if(!res.ok)throw new Error("無法載入期間權益");
      setRows((await res.json()).rights);
    }catch(e){setError((e as Error).message);}
  },[userId]);
  React.useEffect(()=>{setRows(null);setAction(null);setError("");void load();},[load]);
  const save=async()=>{
    if(!action||busy||!reason.trim())return;
    setBusy(true);setError("");
    try{
      const res=await fetch(`/api/admin/users/${userId}/timed-rights`,{method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({action:action.type,rightId:action.id,requestKey:action.key,reason})});
      const data=await res.json();
      if(!res.ok)throw new Error(data.message||"權益修改失敗");
      setAction(null);setReason("");await load();onChanged();
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  };
  return <section className="space-y-3 rounded-xl border p-4" aria-label="每月直播與回放期間權益">
    <h3 className="font-semibold">每月直播／回放期間權益</h3>
    <p className="text-xs text-muted-foreground">每月直播屬於課程內的權益，不是獨立課程。此處管理年度贈送及限期回放；不會收款、發選課券，也不改動其他永久或完整版權限。收回單筆權益後，其他有效權益仍保留。</p>
    {error&&<p role="alert" className="text-sm text-red-700">{error} <button onClick={()=>{setError("");void load();}} className="underline">重新載入</button></p>}
    {rows===null?<p role="status">載入中…</p>:rows.length===0?<p className="text-sm">尚無獨立年度／期間權益紀錄。若完整版已含直播，仍依原課程權限使用。</p>:
      <ul className="space-y-2">{rows.map(r=><li key={r.id} className="rounded-lg border p-3 text-sm">
        <strong>{r.title} · {r.kind==="monthly_live"?"每月直播":"錄影回放"}</strong>
        <p>{r.status==="active"?"有效":r.status==="scheduled"?"尚未開始":"已到期／收回"}</p>
        <p className="text-xs text-muted-foreground">{date(r.startsAt)} ～ {date(r.expiresAt)}（台北時間）</p>
        {r.status!=="expired"&&<button disabled={busy} className="mt-2 text-red-700 underline" onClick={()=>{setReason("");setAction({type:"revoke",id:r.id,key:crypto.randomUUID()});}}>收回這筆權益</button>}
      </li>)}</ul>}
    <button disabled={busy||rows===null} className="rounded-lg border px-3 py-2 text-sm font-semibold" onClick={()=>{setReason("");setAction({type:"grant_monthly_year",key:crypto.randomUUID()});}}>補發每月直播一年</button>
    {action&&<form className="space-y-2 rounded-lg bg-muted p-3" onSubmit={e=>{e.preventDefault();void save();}}>
      <p className="text-sm font-semibold">{action.type==="revoke"?"確認立即收回此筆期間權益？歷史紀錄保留。":"確認補發每月直播一年？已有效時會接續現有期限，涵蓋 AI 超級員工及創業家直播單元。"}</p>
      <label className="block text-sm">操作原因<textarea required maxLength={500} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} className="mt-1 block w-full rounded border bg-background p-2" /></label>
      <div className="flex gap-2"><button disabled={busy||!reason.trim()} className="rounded bg-primary px-3 py-2 text-primary-foreground">{busy?"處理中…":"確認"}</button>
        <button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>setAction(null)}>取消</button></div>
    </form>}
  </section>;
}
