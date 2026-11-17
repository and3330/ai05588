import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Mail, RefreshCw } from "lucide-react";
import {
  useListNotificationEmails, useRetryNotificationEmail, getListNotificationEmailsQueryKey,
  type NotificationEmailStatus,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";

const statuses: Record<NotificationEmailStatus, string> = {
  pending: "待寄送", processing: "寄送處理中", retry: "等待自動重試",
  sent: "郵件服務已接受", failed: "寄送失敗", needs_review: "需要人工核對",
};
const kinds: Record<string, string> = {
  purchase_confirmed: "購買成功", voucher_issued: "發券通知", booking_confirmed: "選課成功",
  party_invite: "同行者邀請", transactional: "一般通知",
};
const date = (value: string | null) => value
  ? new Date(value).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false }) : "—";
function errorMessage(error: unknown) {
  const e = error as { data?: { message?: string }; message?: string } | null;
  return e?.data?.message || e?.message || "請求失敗，請稍後重試";
}

/** Read-only metadata, never bodies or account tokens. Ten records per page. */
export function NotificationEmailDialog() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<NotificationEmailStatus>();
  const [notice, setNotice] = useState("");
  const cache = useQueryClient();
  const query = useListNotificationEmails({ page, status }, {
    query: { queryKey: getListNotificationEmailsQueryKey({ page, status }),
      enabled: open, refetchInterval: open ? 10000 : false, staleTime: 0 },
  });
  const retry = useRetryNotificationEmail({
    mutation: {
      onSuccess: data => {
        setNotice(data.message);
        void cache.invalidateQueries({ queryKey: getListNotificationEmailsQueryKey() });
      },
      onError: error => setNotice(errorMessage(error)),
    },
  });
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / 10));
  useEffect(() => { if (query.data && page > pages) setPage(pages); }, [query.data, page, pages]);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        <Mail size={16} aria-hidden="true" />通知信紀錄
      </button>
    </DialogTrigger>
    <DialogContent className="max-w-5xl w-[calc(100vw-2rem)] max-h-[85vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>通知信寄送紀錄</DialogTitle>
        <DialogDescription>只記錄新通知，不批次補寄歷史信件。已接受表示郵件服務受理，不等於收件匣送達；時間皆為台北時間。</DialogDescription>
      </DialogHeader>
      {query.data && !query.data.deliveryEnabled && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        開發環境不自動寄出信件；重試只會重新排程，不會寄給真實學員。
      </p>}
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="notification-email-status" className="text-sm">寄送狀態</label>
        <select id="notification-email-status" value={status ?? ""} onChange={e => {
          setStatus(e.target.value ? e.target.value as NotificationEmailStatus : undefined); setPage(1);
        }} className="rounded-lg border bg-background p-2 text-sm focus-visible:outline-primary">
          <option value="">全部</option>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}
          className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm disabled:opacity-50 focus-visible:outline-primary">
          <RefreshCw size={14} aria-hidden="true" />重新整理
        </button>
      </div>
      {notice && <p role="status" className="rounded-lg border bg-muted p-3 text-sm">{notice}</p>}
      {query.isError && <p role="alert" className="text-red-700">{errorMessage(query.error)}</p>}
      {query.isLoading && <p role="status">載入通知信紀錄中…</p>}
      {query.data && <>
        <p className="text-sm text-muted-foreground">共 {query.data.total} 筆 · 每頁 10 筆 · 自動更新</p>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[780px] text-left text-sm">
            <caption className="sr-only">通知信類型、收件者、寄送狀態及重試操作</caption>
            <thead className="bg-muted"><tr>
              {["通知", "收件者", "狀態", "次數", "時間", "操作"].map(h => <th key={h} scope="col" className="p-3">{h}</th>)}
            </tr></thead>
            <tbody>{query.data.items.map(row => <tr key={row.id} className="border-t align-top">
              <td className="max-w-64 p-3 break-words"><strong>{kinds[row.kind] ?? row.kind}</strong><div>{row.subject}</div>
                {row.reference && <div className="text-xs text-muted-foreground break-all">{row.reference}</div>}</td>
              <td className="p-3 break-all">{row.recipient}</td>
              <td className="p-3">{statuses[row.status]}{row.errorCode && <div className="mt-1 text-xs text-red-700">{row.errorCode}</div>}</td>
              <td className="p-3">{row.attempts}</td>
              <td className="p-3 text-xs">{date(row.sentAt ?? row.createdAt)}
                {row.status === "retry" && <div className="mt-1">下次：{date(row.nextAttemptAt)}</div>}</td>
              <td className="p-3">{row.status === "failed" && <button type="button" disabled={retry.isPending}
                aria-label={`重試 ${row.subject}`} onClick={() => { setNotice(""); retry.mutate({ id: row.id }); }}
                className="rounded-lg border px-3 py-2 hover:bg-muted disabled:opacity-50 focus-visible:outline-primary">
                重試
              </button>}</td>
            </tr>)}</tbody>
          </table>
          {!query.data.items.length && <p className="p-5 text-center text-sm text-muted-foreground">目前沒有符合條件的通知信</p>}
        </div>
        <div className="flex items-center justify-end gap-3 text-sm">
          <button type="button" disabled={page <= 1 || query.isFetching} onClick={() => setPage(p => p - 1)}
            className="rounded-lg border px-3 py-2 disabled:opacity-50 focus-visible:outline-primary">上一頁</button>
          <span>第 {page} / {pages} 頁</span>
          <button type="button" disabled={page >= pages || query.isFetching} onClick={() => setPage(p => p + 1)}
            className="rounded-lg border px-3 py-2 disabled:opacity-50 focus-visible:outline-primary">下一頁</button>
        </div>
      </>}
      <p className="text-xs text-muted-foreground">自動重試有次數與 23 小時安全期限。超過保護期或結果不明時停止寄送，交由人工核對，避免重複通知。重試不變更收件者或內容。</p>
    </DialogContent>
  </Dialog>;
}
