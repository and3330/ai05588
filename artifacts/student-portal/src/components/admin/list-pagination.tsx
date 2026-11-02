export function ListPagination({page,total,loading,onPage}:{page:number;total:number;loading:boolean;onPage:(page:number)=>void}) {
  const pages=Math.max(1,Math.ceil(total/10));
  return <nav aria-label="資料分頁" className="flex items-center gap-3 flex-wrap py-3 text-sm">
    <span aria-live="polite">共 {total} 筆 · 第 {page}／{pages} 頁 · 每頁 10 筆</span>
    <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-40" disabled={loading||page<=1} onClick={()=>onPage(page-1)}>上一頁</button>
    <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-40" disabled={loading||page>=pages} onClick={()=>onPage(page+1)}>下一頁</button>
  </nav>;
}
