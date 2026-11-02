import { useEffect,useState } from "react";
export function VoucherRedemptionSetting({courseId}:{courseId:number}){
  const [enabled,setEnabled]=useState<boolean|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    let active=true;setEnabled(null);setMessage("");
    fetch(`/api/admin/courses/${courseId}/voucher-redemption`,{credentials:"include"})
      .then(async r=>{if(!r.ok)throw new Error("無法讀取選課券設定");return r.json();})
      .then(d=>{if(active)setEnabled(d.enabled);})
      .catch(e=>{if(active)setMessage(e.message);});
    return ()=>{active=false;};
  },[courseId]);
  async function save(){
    if(enabled===null)return;
    if(!enabled&&!window.confirm("將暫停本課程所有尚未使用選課券的兌換，包括已發給學員的券。已完成報名不受影響。確定儲存？"))return;
    setBusy(true);setMessage("");
    try{
      const res=await fetch(`/api/admin/courses/${courseId}/voucher-redemption`,{
        method:"PUT",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled})});
      const data=await res.json();
      if(!res.ok)throw new Error(data.message||"儲存失敗");
      setEnabled(data.enabled);setMessage(data.enabled?"已開放選課券兌換。":"已暫停所有選課券兌換；已發券與已完成報名均保留。");
    }catch(e){setMessage(e instanceof Error?e.message:"儲存失敗");}
    finally{setBusy(false);}
  }
  return <section className="rounded-2xl border border-border bg-card p-5 space-y-3" aria-labelledby="voucher-redemption-heading">
    <h2 id="voucher-redemption-heading" className="text-lg font-bold">選課券設定</h2>
    <label className="flex items-center gap-3 font-medium">
      <input type="checkbox" checked={enabled===true} disabled={enabled===null||busy} onChange={e=>setEnabled(e.target.checked)} className="h-5 w-5 accent-primary"/>
      允許選課券免費報名
    </label>
    <p className="text-sm text-muted-foreground">開啟：有效選課券可免費兌換符合資格且有名額的梯次。關閉：包含已發出的券，全部暫停兌換；重新開啟即可恢復。已完成報名不取消。</p>
    <p className="text-xs text-muted-foreground">此設定不更改課程售價、券的有效期限或實體／直播使用範圍，也不會修改資料庫限制。</p>
    {message&&<p role="status" className="text-sm">{message}</p>}
    <button type="button" onClick={save} disabled={enabled===null||busy} className="rounded-xl border px-4 py-2 font-bold disabled:opacity-50">{busy?"儲存中…":"儲存選課券設定"}</button>
  </section>;
}
