import { useState, useEffect, useRef } from "react";
import { Loader2, FileCheck, Search, Download, Eye, X, Printer } from "lucide-react";

interface Agreement {
  id: number;
  userId: number;
  contractVersion: string;
  agreedAt: string;
  ipAddress: string | null;
  signatureData: string | null;
  stripeCheckoutSessionId: string | null;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
  userPhone: string | null;
}

function ContractContent({ version, lang }: { version: string; lang: "zh" | "en" }) {
  if (lang === "en") return <EnContent version={version} />;
  return <ZhContent version={version} />;
}

function ZhContent({ version }: { version: string }) {
  return (
    <>
      <div className="text-center space-y-2">
        <h2 className="text-xl font-bold text-foreground">購課合約書</h2>
        <p className="text-xs">合約版本：{version}</p>
      </div>

      <div className="space-y-1.5">
        <p>甲方：<span className="font-semibold text-foreground">KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）</span>（以下稱甲方）</p>
        <p className="text-xs ml-10">台灣地區由<span className="font-semibold text-foreground">育邦文化教育科技股份有限公司</span>代理營運</p>
        <p>乙方：<span className="font-semibold text-foreground">學員</span>（以下稱乙方）</p>
      </div>

      <p>甲乙雙方基於教學合作之目的，經雙方協議同意後，訂立本契約書，條款如下：</p>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第一條：教材內容</h3>
        <p>甲方以線上影片方式授課（365 天觀看）、提供文字交流服務與內部合作、免費 30 分鐘諮詢（或文字詢問）。甲方保有隨時修改、變更、調整授課方式之權利。教材僅教導操作技術與觀念，不直接操作乙方帳號。乙方操作時可能產生利潤或損失，應於操作前確認自己的身心狀況並遵守平台規範。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第二條：給付方式</h3>
        <p>乙方若以信用卡付款，應使用本人信用卡；代刷須取得持卡人同意並負擔一切衍生責任。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第三條：退費規定</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>乙方若不滿意教材內容，符合下列情形者，得向甲方終止契約並請求退還全部款項。</li>
          <li>於契約訂立後 7 天內，乙方已授習第一堂教材、未授習或開通第二堂教材前，並且未開啟任何諮詢服務。</li>
          <li>於契約訂立後 7 天後，不得終止契約。</li>
          <li>乙方若提出契約終止，需退還未開封數位教材。</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第四條：著作權</h3>
        <p>乙方不得將本教材及相關教材進行翻拍、錄音、錄影或任何重製、改作。本教材影片受香港《版權條例》、中華民國著作權法、國際著作權條約以及其他智慧財產權之法律及國際間著作權相互保障條約之保護，乙方不得將本教材影片提供給多人共享或透露、洩漏予任何第三人。若乙方違反上開規定，同意給付甲方壹佰萬元（NT$1,000,000）為懲罰性違約金。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第五條：保密義務</h3>
        <p>甲乙雙方同意就本契約書內容應予保密，除呈報主管機關及法院外，不得洩漏予任何第三人。機密資料包括但不限於任何書面、錄音、電腦紀錄或口頭等之方式。其約定之保密義務，不因服務終止或解除失其效力。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第六條：違反效力</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>乙方如有違反本契約書任一條款時，甲方得隨時終止本件合作契約，並依法律途徑追究一切民、刑事責任外，並有第四條第 3 項之適用。</li>
          <li>乙方同意，若交付票據生退票情事或給付款項遭發卡銀行否認交易，視為違反本契約書之約定，有第四條第 3 項之適用。</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第七條：契約變更</h3>
        <p>本契約經雙方同意，得以書面隨時修訂之；其餘未約定部分悉依相關法令之規定辦理。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第八條：優先效力</h3>
        <p>本契約書構成雙方就本事件爭議之完整且唯一協議，並取代雙方先前所有口頭或書面協商及承諾。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第九條：爭端解決及管轄</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>若本契約茲生爭議，乙方同意先循求民事仲裁途徑解決爭議，若仲裁無結果，再向消保官聲請調解，若調解未果，方可向民事法院訴請救濟。僅在上開途徑均無法解決爭議時，才得提起刑事告訴或自訴。</li>
          <li>乙方若違反前項規定，視為違反本契約書之約定，並有第四條第 3 項之適用。</li>
          <li>因本契約書所生之法律糾紛，雙方同意以香港特別行政區法院為主要管轄法院；涉及台灣地區代理營運事務之爭議，雙方同意以臺灣臺北地方法院為第一審管轄法院。</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第十條：非通訊交易</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>雙方同意本契約之數位影音教材，非屬通訊交易之商品。</li>
          <li>雙方同意本交易為非遞延性商品，收受教材後即完成交易。</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第十一條：第三方工具費用</h3>
        <p>課程教學中使用到的 AI Coding 平台及其他第三方外部網站工具，若產生費用需由乙方自行負擔，與本課程費用無關。任何因此產生的花費或損失，乙方須自行承擔。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第十二條：平台加值服務</h3>
        <p>本平台內部的加值服務（包括但不限於 AI 工具、積分充值、額外諮詢等）為自選項目，依個人需求自行決定是否購買，甲方不強制消費。</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第十三條：生效</h3>
        <p>本契約書自乙方付款後生效。</p>
      </section>

      <div className="pt-4 border-t border-border text-xs text-muted-foreground/70 text-center">
        <p>KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）© {new Date().getFullYear()}</p>
        <p>台灣地區代理：育邦文化教育科技股份有限公司</p>
      </div>
    </>
  );
}

function EnContent({ version }: { version: string }) {
  return (
    <>
      <div className="text-center space-y-2">
        <h2 className="text-xl font-bold text-foreground">Course Purchase Agreement</h2>
        <p className="text-xs">Contract Version: {version}</p>
      </div>

      <div className="space-y-1.5">
        <p>Party A: <span className="font-semibold text-foreground">KIDVEST ACADEMY LIMITED (Hong Kong)</span> (hereinafter referred to as "Party A")</p>
        <p className="text-xs ml-10">Operations in Taiwan are managed by <span className="font-semibold text-foreground">Yu-Bang Cultural Education Technology Co., Ltd.</span> as authorized agent</p>
        <p>Party B: <span className="font-semibold text-foreground">The Student</span> (hereinafter referred to as "Party B")</p>
      </div>

      <p>Both parties, for the purpose of educational cooperation, have mutually agreed to enter into this Agreement under the following terms and conditions:</p>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 1: Course Content</h3>
        <p>Party A shall deliver instruction through online video lessons (with 365 days of viewing access), provide text-based communication services and internal collaboration opportunities, and offer a complimentary 30-minute consultation (or text-based inquiry). Party A reserves the right to modify, change, or adjust the method of instruction at any time. The course materials teach operational techniques and concepts only and do not involve direct operation of Party B's accounts. Party B acknowledges that operations may result in profit or loss, and shall verify their own physical and mental readiness and comply with all applicable platform rules before proceeding.</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 2: Payment Method</h3>
        <p>If Party B pays by credit card, the card must belong to Party B. If a third party's credit card is used, Party B must obtain the cardholder's consent and shall bear all resulting liabilities.</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 3: Refund Policy</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>If Party B is dissatisfied with the course content, a full refund may be requested under the following conditions.</li>
          <li>Within 7 days of the contract date, Party B has accessed only the first lesson, has not accessed or activated the second lesson, and has not used any consultation services.</li>
          <li>After 7 days from the contract date, the contract may not be terminated.</li>
          <li>If Party B requests termination, all unopened digital course materials must be returned.</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 4: Copyright</h3>
        <p>Party B shall not reproduce, re-record, photograph, film, or otherwise duplicate or adapt the course materials in any form. The course videos are protected under the Hong Kong Copyright Ordinance, the Copyright Act of the Republic of China (Taiwan), international copyright treaties, and other intellectual property laws and mutual copyright protection agreements. Party B shall not share the course videos with multiple persons or disclose or leak them to any third party. If Party B violates the above provisions, Party B agrees to pay Party A a punitive penalty of NT$1,000,000 (One Million New Taiwan Dollars).</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 5: Confidentiality Obligations</h3>
        <p>Both parties agree to keep the contents of this Agreement confidential and shall not disclose them to any third party, except as required by regulatory authorities or courts of law. Confidential information includes but is not limited to any written, audio-recorded, computer-stored, or verbal communications. The confidentiality obligations herein shall survive the termination or cancellation of services.</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 6: Consequences of Breach</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>If Party B breaches any provision of this Agreement, Party A may terminate this Agreement at any time and pursue all civil and criminal liabilities through legal channels, in addition to the penalties stipulated in Article 4, Paragraph 3.</li>
          <li>Party B agrees that if any payment instrument is dishonored or any payment is disputed or denied by the issuing bank, it shall be deemed a breach of this Agreement, and Article 4, Paragraph 3 shall apply.</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 7: Amendment of Agreement</h3>
        <p>This Agreement may be amended at any time in writing with the mutual consent of both parties. Any matters not covered herein shall be governed by applicable laws and regulations.</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 8: Entire Agreement</h3>
        <p>This Agreement constitutes the complete and exclusive agreement between both parties regarding the subject matter hereof, and supersedes all prior oral or written negotiations and commitments.</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 9: Dispute Resolution and Jurisdiction</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>In the event of any dispute arising from this Agreement, Party B agrees to first seek resolution through civil arbitration. If arbitration fails, Party B shall apply for mediation through the consumer protection authority. If mediation fails, Party B may then seek remedy through civil courts. Criminal proceedings may only be initiated after all the aforementioned channels have been exhausted.</li>
          <li>If Party B violates the preceding provision, it shall be deemed a breach of this Agreement, and Article 4, Paragraph 3 shall apply.</li>
          <li>For any legal disputes arising from this Agreement, both parties agree that the courts of the Hong Kong Special Administrative Region shall have primary jurisdiction. For disputes relating to operations managed by the Taiwan agent, both parties agree that the Taiwan Taipei District Court shall be the court of first instance.</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 10: Non-Distance Transaction</h3>
        <ol className="list-decimal list-inside space-y-1.5 ml-2">
          <li>Both parties agree that the digital audiovisual course materials under this Agreement do not constitute goods under distance-selling regulations.</li>
          <li>Both parties agree that this transaction is for non-deferred goods, and the transaction is complete upon receipt of the course materials.</li>
        </ol>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 11: Third-Party Tool Costs</h3>
        <p>Any fees incurred from the use of AI Coding platforms or other third-party external tools referenced in the course shall be borne solely by Party B and are unrelated to the course fee. Any expenses or losses arising from such use shall be Party B's sole responsibility.</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 12: Platform Value-Added Services</h3>
        <p>Value-added services within the platform (including but not limited to AI tools, credit top-ups, additional consultations, etc.) are optional items. Party B may choose whether or not to purchase them based on individual needs. Party A does not require or compel any purchases.</p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 13: Effective Date</h3>
        <p>This Agreement shall take effect upon completion of payment by Party B.</p>
      </section>

      <div className="pt-4 border-t border-border text-xs text-muted-foreground/70 text-center">
        <p>KIDVEST ACADEMY LIMITED (Hong Kong) © {new Date().getFullYear()}</p>
        <p>Taiwan Agent: Yu-Bang Cultural Education Technology Co., Ltd.</p>
      </div>
    </>
  );
}

function ContractModal({
  agreement,
  onClose,
}: {
  agreement: Agreement;
  onClose: () => void;
}) {
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const contentRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    const printContent = contentRef.current;
    if (!printContent) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>購課合約 - ${agreement.userName || agreement.userEmail}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 40px; color: #1a1a1a; line-height: 1.7; font-size: 14px; }
          h2 { text-align: center; font-size: 20px; margin-bottom: 4px; }
          h3 { font-size: 15px; margin-top: 18px; }
          ol { padding-left: 20px; }
          .sign-block { margin-top: 40px; padding-top: 20px; border-top: 2px solid #e5e5e5; }
          .sign-row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 13px; }
          .sign-label { color: #666; min-width: 100px; }
          .sign-value { font-weight: 600; }
          .footer { margin-top: 30px; text-align: center; font-size: 11px; color: #999; border-top: 1px solid #eee; padding-top: 15px; }
          @media print { body { padding: 20px; } }
        </style>
      </head>
      <body>
        ${printContent.innerHTML}
        <div class="sign-block">
          <div style="font-weight:bold; font-size:15px; margin-bottom:12px;">乙方簽署確認資訊</div>
          <div class="sign-row"><span class="sign-label">學員姓名：</span><span class="sign-value">${agreement.userName || "—"}</span></div>
          <div class="sign-row"><span class="sign-label">學員 Email：</span><span class="sign-value">${agreement.userEmail || "—"}</span></div>
          <div class="sign-row"><span class="sign-label">手機號碼：</span><span class="sign-value">${agreement.userPhone || "—"}</span></div>
          <div class="sign-row"><span class="sign-label">合約版本：</span><span class="sign-value">${agreement.contractVersion}</span></div>
          <div class="sign-row"><span class="sign-label">同意時間：</span><span class="sign-value">${new Date(agreement.agreedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}</span></div>
          <div class="sign-row"><span class="sign-label">IP 位址：</span><span class="sign-value">${agreement.ipAddress || "—"}</span></div>
          <div class="sign-row"><span class="sign-label">付款方式：</span><span class="sign-value">${agreement.stripeCheckoutSessionId ? "信用卡線上付款" : "預購單 / 分期"}</span></div>
          ${agreement.signatureData && /^data:image\/(png|jpeg|webp);base64,/.test(agreement.signatureData) ? `<div style="margin-top:12px"><span class="sign-label">乙方簽名：</span><div style="margin-top:6px; border:1px solid #e5e5e5; border-radius:8px; padding:8px; display:inline-block; background:#fafafa"><img src="${agreement.signatureData}" style="max-width:300px; height:auto" /></div></div>` : ""}
        </div>
        <div class="footer">
          <p>本合約以電子方式簽署，具有與紙本合約相同之法律效力。</p>
          <p>列印時間：${new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}</p>
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-primary" />
              購課合約書
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {agreement.userName} · {agreement.userEmail}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-border overflow-hidden text-xs">
              <button
                onClick={() => setLang("zh")}
                className={`px-3 py-1.5 transition-colors ${lang === "zh" ? "bg-primary text-white" : "bg-muted/30 text-muted-foreground hover:bg-muted/50"}`}
              >
                中文
              </button>
              <button
                onClick={() => setLang("en")}
                className={`px-3 py-1.5 transition-colors ${lang === "en" ? "bg-primary text-white" : "bg-muted/30 text-muted-foreground hover:bg-muted/50"}`}
              >
                English
              </button>
            </div>
            <button
              onClick={handlePrint}
              className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
              title="列印 / 另存 PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5">
          <div ref={contentRef} className="space-y-5 text-sm leading-relaxed text-muted-foreground">
            <ContractContent version={agreement.contractVersion} lang={lang} />
          </div>

          <div className="mt-8 border-t-2 border-primary/20 pt-5 space-y-3">
            <h3 className="font-bold text-foreground text-base flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-green-600" />
              乙方電子簽署確認
            </h3>
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-2.5">
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">學員姓名</span>
                  <div className="font-semibold text-foreground">{agreement.userName || "—"}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">學員 Email</span>
                  <div className="font-semibold text-foreground">{agreement.userEmail || "—"}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">手機號碼</span>
                  <div className="font-semibold text-foreground">{agreement.userPhone || "—"}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">合約版本</span>
                  <div className="font-semibold text-foreground">
                    <span className="inline-block px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-xs font-medium">
                      {agreement.contractVersion}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">同意時間</span>
                  <div className="font-semibold text-foreground">
                    {new Date(agreement.agreedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">簽署 IP 位址</span>
                  <div className="font-semibold text-foreground font-mono text-xs">
                    {agreement.ipAddress || "—"}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">付款方式</span>
                  <div className="font-semibold text-foreground">
                    {agreement.stripeCheckoutSessionId ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-green-100 text-green-700 text-xs font-medium">信用卡線上付款</span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-orange-100 text-orange-700 text-xs font-medium">預購單 / 分期</span>
                    )}
                  </div>
                </div>
              </div>
              {agreement.signatureData && /^data:image\/(png|jpeg|webp);base64,/.test(agreement.signatureData) && (
                <div className="pt-2 border-t border-green-200">
                  <span className="text-muted-foreground text-sm">乙方簽名</span>
                  <div className="mt-1 inline-block border border-border rounded-lg p-2 bg-white">
                    <img src={agreement.signatureData} alt="學員簽名" className="max-w-[250px] h-auto" />
                  </div>
                </div>
              )}
              <div className="text-xs text-green-700/70 pt-1 border-t border-green-200">
                本合約以電子方式簽署，學員於付款前已詳閱並勾選同意合約條款，具有與紙本合約相同之法律效力。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminAgreements() {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewAgreement, setViewAgreement] = useState<Agreement | null>(null);

  useEffect(() => {
    fetch("/api/admin/agreements", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setAgreements(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = agreements.filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (a.userName?.toLowerCase().includes(q)) ||
      (a.userEmail?.toLowerCase().includes(q)) ||
      a.contractVersion.toLowerCase().includes(q) ||
      (a.ipAddress?.includes(q))
    );
  });

  const handleExportCSV = () => {
    const headers = ["ID", "學員姓名", "Email", "合約版本", "同意時間", "IP 位址", "Stripe Session"];
    const rows = filtered.map((a) => [
      a.id,
      a.userName || "",
      a.userEmail || "",
      a.contractVersion,
      new Date(a.agreedAt).toLocaleString("zh-TW"),
      a.ipAddress || "",
      a.stripeCheckoutSessionId || "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `合約記錄_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileCheck className="w-7 h-7 text-primary" />
            合約記錄管理
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            查看所有學員的購課合約同意記錄（共 {agreements.length} 筆）
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          disabled={filtered.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          匯出 CSV
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜尋學員姓名、Email、合約版本、IP..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <FileCheck className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground">目前沒有合約記錄</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 font-semibold text-foreground">ID</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">學員</th>
                <th className="text-center px-4 py-3 font-semibold text-foreground">合約版本</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">同意時間</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">IP 位址</th>
                <th className="text-left px-4 py-3 font-semibold text-foreground">付款方式</th>
                <th className="text-center px-4 py-3 font-semibold text-foreground">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">#{a.id}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{a.userName || "—"}</div>
                    <div className="text-xs text-muted-foreground">{a.userEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-100 text-blue-700">
                      {a.contractVersion}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(a.agreedAt).toLocaleString("zh-TW")}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {a.ipAddress || "—"}
                  </td>
                  <td className="px-4 py-3">
                    {a.stripeCheckoutSessionId ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-green-100 text-green-700">
                        信用卡
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-orange-100 text-orange-700">
                        預購單 / 分期
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => setViewAgreement(a)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-medium transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      查看合約
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewAgreement && (
        <ContractModal
          agreement={viewAgreement}
          onClose={() => setViewAgreement(null)}
        />
      )}
    </div>
  );
}
