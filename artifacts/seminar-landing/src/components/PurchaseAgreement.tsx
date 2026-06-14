import { useState } from "react";

export const CONTRACT_VERSION = "v1.2";

export function PurchaseAgreementContent() {
  const [lang, setLang] = useState<"zh" | "en">("zh");

  return (
    <div className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <div className="flex justify-end">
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
      </div>

      {lang === "zh" ? <ZhContent /> : <EnContent />}
    </div>
  );
}

function ZhContent() {
  return (
    <>
      <div className="text-center space-y-2">
        <h2 className="text-xl font-bold text-foreground">購課合約書</h2>
        <p className="text-xs">合約版本：{CONTRACT_VERSION}</p>
      </div>

      <div className="space-y-1.5">
        <p>甲方：<span className="font-semibold text-foreground">KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）</span>（以下稱甲方）</p>
        <p className="text-xs ml-10">台灣地區由<span className="font-semibold text-foreground">育邦文化教育科技股份有限公司</span>代理營運</p>
        <p>乙方：<span className="font-semibold text-foreground">學員</span>（以下稱乙方）</p>
      </div>

      <p>甲乙雙方基於教學合作之目的，經雙方協議同意後，訂立本契約書，條款如下：</p>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第一條：教材內容</h3>
        <p>
          甲方以線上影片方式授課（365 天觀看）、提供文字交流服務與內部合作、免費 30 分鐘諮詢（或文字詢問）。甲方保有隨時修改、變更、調整授課方式之權利。教材僅教導操作技術與觀念，不直接操作乙方帳號。乙方操作時可能產生利潤或損失，應於操作前確認自己的身心狀況並遵守平台規範。
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第二條：給付方式</h3>
        <p>
          乙方若以信用卡付款，應使用本人信用卡；代刷須取得持卡人同意並負擔一切衍生責任。
        </p>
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
        <p>
          乙方不得將本教材及相關教材進行翻拍、錄音、錄影或任何重製、改作。本教材影片受香港《版權條例》、中華民國著作權法、國際著作權條約以及其他智慧財產權之法律及國際間著作權相互保障條約之保護，乙方不得將本教材影片提供給多人共享或透露、洩漏予任何第三人。若乙方違反上開規定，同意給付甲方壹佰萬元（NT$1,000,000）為懲罰性違約金。
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第五條：保密義務</h3>
        <p>
          甲乙雙方同意就本契約書內容應予保密，除呈報主管機關及法院外，不得洩漏予任何第三人。機密資料包括但不限於任何書面、錄音、電腦紀錄或口頭等之方式。其約定之保密義務，不因服務終止或解除失其效力。
        </p>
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
        <p>
          本契約經雙方同意，得以書面隨時修訂之；其餘未約定部分悉依相關法令之規定辦理。
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第八條：優先效力</h3>
        <p>
          本契約書構成雙方就本事件爭議之完整且唯一協議，並取代雙方先前所有口頭或書面協商及承諾。
        </p>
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
        <p>
          課程教學中使用到的 AI Coding 平台及其他第三方外部網站工具，若產生費用需由乙方自行負擔，與本課程費用無關。任何因此產生的花費或損失，乙方須自行承擔。
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第十二條：平台加值服務</h3>
        <p>
          本平台內部的加值服務（包括但不限於 AI 工具、積分充值、額外諮詢等）為自選項目，依個人需求自行決定是否購買，甲方不強制消費。
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">第十三條：生效</h3>
        <p>
          本契約書自乙方付款後生效。
        </p>
      </section>

      <div className="pt-4 border-t border-border text-xs text-muted-foreground/70 text-center">
        <p>KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）© {new Date().getFullYear()}</p>
        <p>台灣地區代理：育邦文化教育科技股份有限公司</p>
      </div>
    </>
  );
}

function EnContent() {
  return (
    <>
      <div className="text-center space-y-2">
        <h2 className="text-xl font-bold text-foreground">Course Purchase Agreement</h2>
        <p className="text-xs">Contract Version: {CONTRACT_VERSION}</p>
      </div>

      <div className="space-y-1.5">
        <p>Party A: <span className="font-semibold text-foreground">KIDVEST ACADEMY LIMITED (Hong Kong)</span> (hereinafter referred to as "Party A")</p>
        <p className="text-xs ml-10">Operations in Taiwan are managed by <span className="font-semibold text-foreground">Yu-Bang Cultural Education Technology Co., Ltd.</span> as authorized agent</p>
        <p>Party B: <span className="font-semibold text-foreground">The Student</span> (hereinafter referred to as "Party B")</p>
      </div>

      <p>Both parties, for the purpose of educational cooperation, have mutually agreed to enter into this Agreement under the following terms and conditions:</p>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 1: Course Content</h3>
        <p>
          Party A shall deliver instruction through online video lessons (with 365 days of viewing access), provide text-based communication services and internal collaboration opportunities, and offer a complimentary 30-minute consultation (or text-based inquiry). Party A reserves the right to modify, change, or adjust the method of instruction at any time. The course materials teach operational techniques and concepts only and do not involve direct operation of Party B's accounts. Party B acknowledges that operations may result in profit or loss, and shall verify their own physical and mental readiness and comply with all applicable platform rules before proceeding.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 2: Payment Method</h3>
        <p>
          If Party B pays by credit card, the card must belong to Party B. If a third party's credit card is used, Party B must obtain the cardholder's consent and shall bear all resulting liabilities.
        </p>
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
        <p>
          Party B shall not reproduce, re-record, photograph, film, or otherwise duplicate or adapt the course materials in any form. The course videos are protected under the Hong Kong Copyright Ordinance, the Copyright Act of the Republic of China (Taiwan), international copyright treaties, and other intellectual property laws and mutual copyright protection agreements. Party B shall not share the course videos with multiple persons or disclose or leak them to any third party. If Party B violates the above provisions, Party B agrees to pay Party A a punitive penalty of NT$1,000,000 (One Million New Taiwan Dollars).
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 5: Confidentiality Obligations</h3>
        <p>
          Both parties agree to keep the contents of this Agreement confidential and shall not disclose them to any third party, except as required by regulatory authorities or courts of law. Confidential information includes but is not limited to any written, audio-recorded, computer-stored, or verbal communications. The confidentiality obligations herein shall survive the termination or cancellation of services.
        </p>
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
        <p>
          This Agreement may be amended at any time in writing with the mutual consent of both parties. Any matters not covered herein shall be governed by applicable laws and regulations.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 8: Entire Agreement</h3>
        <p>
          This Agreement constitutes the complete and exclusive agreement between both parties regarding the subject matter hereof, and supersedes all prior oral or written negotiations and commitments.
        </p>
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
        <p>
          Any fees incurred from the use of AI Coding platforms or other third-party external tools referenced in the course shall be borne solely by Party B and are unrelated to the course fee. Any expenses or losses arising from such use shall be Party B's sole responsibility.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 12: Platform Value-Added Services</h3>
        <p>
          Value-added services within the platform (including but not limited to AI tools, credit top-ups, additional consultations, etc.) are optional items. Party B may choose whether or not to purchase them based on individual needs. Party A does not require or compel any purchases.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold text-foreground">Article 13: Effective Date</h3>
        <p>
          This Agreement shall take effect upon completion of payment by Party B.
        </p>
      </section>

      <div className="pt-4 border-t border-border text-xs text-muted-foreground/70 text-center">
        <p>KIDVEST ACADEMY LIMITED (Hong Kong) © {new Date().getFullYear()}</p>
        <p>Taiwan Agent: Yu-Bang Cultural Education Technology Co., Ltd.</p>
      </div>
    </>
  );
}
