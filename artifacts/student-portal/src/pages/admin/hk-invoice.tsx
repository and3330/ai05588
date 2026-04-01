import React from "react";
import { X, Printer, Send, Loader2, Check } from "lucide-react";

interface HkInvoiceProps {
  order: {
    id: number;
    orderNumber: string;
    productName: string;
    amount: number;
    createdAt: string;
    userName: string | null;
    userEmail: string | null;
    userPhone: string | null;
    paymentChannel?: string | null;
    paymentGateway?: string | null;
    source?: "order" | "purchase";
    invoiceSentAt?: string | null;
  };
  onClose: () => void;
  onSent?: (invoiceSentAt: string) => void;
}

const channelNameMap: Record<string, string> = {
  stripe: "Credit Card (Stripe)",
  airwallex: "Credit Card (Airwallex)",
  lwallet: "L Wallet",
  zhongzu: "Installment",
  credit_installment: "Credit Card Installment",
  wechat: "WeChat Pay",
  alipay: "Alipay",
  cash: "Cash / Bank Transfer",
};

export function HkInvoice({ order, onClose, onSent }: HkInvoiceProps) {
  const invoiceRef = React.useRef<HTMLDivElement>(null);
  const [sending, setSending] = React.useState(false);
  const alreadySent = !!order.invoiceSentAt;
  const [sendResult, setSendResult] = React.useState<{ ok: boolean; msg: string } | null>(
    alreadySent ? { ok: true, msg: `已於 ${new Date(order.invoiceSentAt!).toLocaleString("zh-TW")} 寄出` } : null
  );

  const invoiceDate = new Date(order.createdAt);
  const formattedDate = invoiceDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const invoiceNumber = `INV-${order.orderNumber}`;

  const paymentMethodLabel =
    channelNameMap[order.paymentChannel || ""] ||
    channelNameMap[order.paymentGateway || ""] ||
    "Online Payment";

  const handlePrint = () => {
    const printContent = invoiceRef.current;
    if (!printContent) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Invoice ${invoiceNumber}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1a1a1a; padding: 40px; }
          @media print { body { padding: 20px; } }
        </style>
      </head>
      <body>${printContent.innerHTML}</body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 300);
  };

  const handleSendEmail = async () => {
    setSending(true);
    setSendResult(null);
    try {
      const source = order.source || "purchase";
      const res = await fetch(`/api/admin/send-hk-invoice/${order.id}?source=${source}`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        setSendResult({ ok: true, msg: data.message || "Invoice 已發送" });
        if (data.invoiceSentAt && onSent) onSent(data.invoiceSentAt);
      } else {
        setSendResult({ ok: false, msg: data.message || "發送失敗" });
      }
    } catch {
      setSendResult({ ok: false, msg: "網路錯誤，請重試" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-auto relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white border-b border-border px-6 py-3 flex items-center justify-between rounded-t-2xl">
          <h3 className="font-bold text-foreground">Hong Kong Invoice 香港收據</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSendEmail}
              disabled={sending || !order.userEmail}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : sendResult?.ok ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              {sendResult?.ok ? "已發送" : "發送給學員"}
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary/90 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              列印
            </button>
            <button onClick={onClose} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {sendResult && (
          <div className={`mx-6 mt-3 px-4 py-2 rounded-lg text-sm ${sendResult.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
            {sendResult.msg}
          </div>
        )}

        <div ref={invoiceRef} className="p-8">
          <div style={{ maxWidth: 680, margin: "0 auto", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", color: "#1a1a1a" }}>
            <div style={{ textAlign: "center", paddingBottom: 24 }}>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "#7c3aed" }}>Nocoding AI 大學</h1>
              <p style={{ fontSize: 11, color: "#888", marginTop: 4 }}>KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司</p>
            </div>

            <div style={{ background: "#f9fafb", borderRadius: 12, padding: 32, border: "1px solid #e5e7eb" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, paddingBottom: 20, borderBottom: "3px solid #7c3aed" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: "#333", letterSpacing: 2 }}>INVOICE</h2>
                  <p style={{ margin: "4px 0 0", fontSize: 12, color: "#888" }}>收據 / 發票</p>
                </div>
              </div>

              <table style={{ width: "100%", marginBottom: 24 }} cellPadding={0} cellSpacing={0}>
                <tbody>
                  <tr>
                    <td style={{ verticalAlign: "top", width: "50%", paddingRight: 16 }}>
                      <p style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#7c3aed", marginBottom: 8 }}>Bill To 客戶資料</p>
                      <p style={{ fontSize: 13, lineHeight: 1.8, color: "#444", margin: 0 }}>
                        {order.userName || "—"}
                        <br />
                        {order.userEmail || "—"}
                        {order.userPhone && (
                          <>
                            <br />
                            {order.userPhone}
                          </>
                        )}
                      </p>
                    </td>
                    <td style={{ verticalAlign: "top", width: "50%", textAlign: "right" }}>
                      <p style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#7c3aed", marginBottom: 8 }}>Invoice Details 收據資訊</p>
                      <p style={{ fontSize: 13, lineHeight: 1.8, color: "#444", margin: 0 }}>
                        <strong>Invoice No. 編號：</strong>{invoiceNumber}
                        <br />
                        <strong>Date 日期：</strong>{formattedDate}
                        <br />
                        <span style={{ display: "inline-block", background: "#f0ebff", color: "#7c3aed", padding: "4px 12px", borderRadius: 12, fontSize: 11, fontWeight: 600, marginTop: 4 }}>
                          {paymentMethodLabel}
                        </span>
                      </p>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
                <thead>
                  <tr>
                    <th style={{ background: "#f3f0ff", padding: "12px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "#7c3aed", borderBottom: "2px solid #e8e0ff" }}>
                      Description 項目說明
                    </th>
                    <th style={{ background: "#f3f0ff", padding: "12px 16px", textAlign: "center", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "#7c3aed", borderBottom: "2px solid #e8e0ff" }}>
                      Qty 數量
                    </th>
                    <th style={{ background: "#f3f0ff", padding: "12px 16px", textAlign: "right", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "#7c3aed", borderBottom: "2px solid #e8e0ff" }}>
                      Amount 金額 (NT$)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: "14px 16px", fontSize: 13, color: "#333", borderBottom: "1px solid #f0f0f0" }}>
                      <strong>{order.productName}</strong>
                      <br />
                      <span style={{ fontSize: 11, color: "#888" }}>
                        Online Course 線上課程（永久觀看 Lifetime Access）
                      </span>
                    </td>
                    <td style={{ padding: "14px 16px", fontSize: 13, color: "#333", borderBottom: "1px solid #f0f0f0", textAlign: "center" }}>1</td>
                    <td style={{ padding: "14px 16px", fontSize: 13, color: "#333", borderBottom: "1px solid #f0f0f0", textAlign: "right", fontWeight: 600 }}>
                      {order.amount.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>

              <table style={{ width: "100%", marginBottom: 28 }} cellPadding={0} cellSpacing={0}>
                <tbody>
                  <tr>
                    <td style={{ width: "50%" }}></td>
                    <td style={{ width: "50%" }}>
                      <table style={{ width: "100%" }} cellPadding={0} cellSpacing={0}>
                        <tbody>
                          <tr>
                            <td style={{ padding: "6px 0", fontSize: 13, color: "#888" }}>Subtotal 小計</td>
                            <td style={{ padding: "6px 0", fontSize: 13, color: "#888", textAlign: "right" }}>NT$ {order.amount.toLocaleString()}</td>
                          </tr>
                          <tr>
                            <td style={{ padding: "6px 0", fontSize: 13, color: "#888" }}>Tax 稅額</td>
                            <td style={{ padding: "6px 0", fontSize: 13, color: "#888", textAlign: "right" }}>N/A</td>
                          </tr>
                          <tr>
                            <td style={{ padding: "10px 0", fontSize: 18, fontWeight: 800, color: "#1a1a1a", borderTop: "2px solid #7c3aed" }}>Total 合計</td>
                            <td style={{ padding: "10px 0", fontSize: 18, fontWeight: 800, color: "#1a1a1a", borderTop: "2px solid #7c3aed", textAlign: "right" }}>NT$ {order.amount.toLocaleString()}</td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ textAlign: "right", marginBottom: 24 }}>
                <span style={{ display: "inline-block", border: "3px solid #22c55e", color: "#22c55e", padding: "8px 24px", fontSize: 18, fontWeight: 800, letterSpacing: 3, borderRadius: 8 }}>
                  PAID 已付款
                </span>
              </div>
            </div>

            <div style={{ textAlign: "center", padding: "20px 0", marginTop: 16 }}>
              <p style={{ fontSize: 11, color: "#999", lineHeight: 1.8, margin: 0 }}>
                KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司
                <br />
                Thank you for your purchase! 感謝您的購買！
                <br />
                If you have any questions, please contact us via LINE or WhatsApp.
                <br />
                如有任何疑問，請透過 LINE 或 WhatsApp 聯繫我們。
                <br />
                <span style={{ marginTop: 8, display: "inline-block", fontSize: 10, color: "#bbb" }}>
                  This invoice is computer-generated and is valid without signature.
                  <br />
                  本收據由系統自動產生，無需簽章即具效力。
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
