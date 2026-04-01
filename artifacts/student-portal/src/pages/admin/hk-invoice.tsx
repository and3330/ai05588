import React from "react";
import { X, Printer, Download } from "lucide-react";

interface HkInvoiceProps {
  order: {
    orderNumber: string;
    productName: string;
    amount: number;
    createdAt: string;
    userName: string | null;
    userEmail: string | null;
    userPhone: string | null;
    paymentChannel?: string | null;
    paymentGateway?: string | null;
  };
  onClose: () => void;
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

export function HkInvoice({ order, onClose }: HkInvoiceProps) {
  const invoiceRef = React.useRef<HTMLDivElement>(null);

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
          .invoice-container { max-width: 800px; margin: 0 auto; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 3px solid #6c3ce0; }
          .brand h1 { font-size: 24px; font-weight: 800; color: #6c3ce0; }
          .brand p { font-size: 11px; color: #666; margin-top: 4px; }
          .invoice-title { text-align: right; }
          .invoice-title h2 { font-size: 28px; font-weight: 700; color: #333; letter-spacing: 2px; }
          .invoice-title p { font-size: 12px; color: #666; margin-top: 4px; }
          .info-grid { display: flex; justify-content: space-between; margin-bottom: 32px; }
          .info-block { flex: 1; }
          .info-block h3 { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #6c3ce0; margin-bottom: 8px; }
          .info-block p { font-size: 13px; line-height: 1.8; color: #444; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
          thead th { background: #f8f6ff; padding: 12px 16px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #6c3ce0; border-bottom: 2px solid #e8e0ff; }
          thead th:last-child { text-align: right; }
          tbody td { padding: 14px 16px; font-size: 13px; color: #333; border-bottom: 1px solid #f0f0f0; }
          tbody td:last-child { text-align: right; font-weight: 600; }
          .total-section { display: flex; justify-content: flex-end; margin-bottom: 40px; }
          .total-box { min-width: 280px; }
          .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 13px; color: #666; }
          .total-row.grand { padding: 12px 0; margin-top: 8px; border-top: 2px solid #6c3ce0; font-size: 18px; font-weight: 800; color: #1a1a1a; }
          .footer { text-align: center; padding-top: 24px; border-top: 1px solid #eee; }
          .footer p { font-size: 11px; color: #999; line-height: 1.8; }
          .payment-badge { display: inline-block; background: #f0ebff; color: #6c3ce0; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 600; margin-top: 4px; }
          .stamp { margin-top: 32px; text-align: right; }
          .stamp-text { display: inline-block; border: 3px solid #22c55e; color: #22c55e; padding: 8px 24px; font-size: 18px; font-weight: 800; letter-spacing: 3px; transform: rotate(-5deg); border-radius: 8px; }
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
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary/90 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              列印 / Print
            </button>
            <button onClick={onClose} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div ref={invoiceRef} className="p-8">
          <div className="invoice-container">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 40, paddingBottom: 20, borderBottom: "3px solid #6c3ce0" }}>
              <div>
                <h1 style={{ fontSize: 24, fontWeight: 800, color: "#6c3ce0", margin: 0 }}>Nocoding AI 大學</h1>
                <p style={{ fontSize: 11, color: "#666", marginTop: 4 }}>CMS Education Company Limited</p>
                <p style={{ fontSize: 11, color: "#666" }}>創商教育有限公司</p>
              </div>
              <div style={{ textAlign: "right" }}>
                <h2 style={{ fontSize: 28, fontWeight: 700, color: "#333", letterSpacing: 2, margin: 0 }}>INVOICE</h2>
                <p style={{ fontSize: 12, color: "#666", marginTop: 4 }}>收據 / 發票</p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 32 }}>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#6c3ce0", marginBottom: 8 }}>Bill To 客戶資料</h3>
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
              </div>
              <div style={{ flex: 1, textAlign: "right" }}>
                <h3 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#6c3ce0", marginBottom: 8 }}>Invoice Details 收據資訊</h3>
                <p style={{ fontSize: 13, lineHeight: 1.8, color: "#444", margin: 0 }}>
                  <strong>Invoice No. 編號：</strong>{invoiceNumber}
                  <br />
                  <strong>Date 日期：</strong>{formattedDate}
                  <br />
                  <span style={{ display: "inline-block", background: "#f0ebff", color: "#6c3ce0", padding: "4px 12px", borderRadius: 12, fontSize: 11, fontWeight: 600, marginTop: 4 }}>
                    {paymentMethodLabel}
                  </span>
                </p>
              </div>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
              <thead>
                <tr>
                  <th style={{ background: "#f8f6ff", padding: "12px 16px", textAlign: "left", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "#6c3ce0", borderBottom: "2px solid #e8e0ff" }}>
                    Description 項目說明
                  </th>
                  <th style={{ background: "#f8f6ff", padding: "12px 16px", textAlign: "center", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "#6c3ce0", borderBottom: "2px solid #e8e0ff" }}>
                    Qty 數量
                  </th>
                  <th style={{ background: "#f8f6ff", padding: "12px 16px", textAlign: "right", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "#6c3ce0", borderBottom: "2px solid #e8e0ff" }}>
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

            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 40 }}>
              <div style={{ minWidth: 280 }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13, color: "#666" }}>
                  <span>Subtotal 小計</span>
                  <span>NT$ {order.amount.toLocaleString()}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13, color: "#666" }}>
                  <span>Tax 稅額</span>
                  <span>N/A</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", marginTop: 8, borderTop: "2px solid #6c3ce0", fontSize: 18, fontWeight: 800, color: "#1a1a1a" }}>
                  <span>Total 合計</span>
                  <span>NT$ {order.amount.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div style={{ textAlign: "right", marginBottom: 32 }}>
              <span style={{ display: "inline-block", border: "3px solid #22c55e", color: "#22c55e", padding: "8px 24px", fontSize: 18, fontWeight: 800, letterSpacing: 3, transform: "rotate(-5deg)", borderRadius: 8 }}>
                PAID 已付款
              </span>
            </div>

            <div style={{ textAlign: "center", paddingTop: 24, borderTop: "1px solid #eee" }}>
              <p style={{ fontSize: 11, color: "#999", lineHeight: 1.8, margin: 0 }}>
                CMS Education Company Limited 創商教育有限公司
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
