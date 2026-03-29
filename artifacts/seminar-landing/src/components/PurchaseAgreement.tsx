export const CONTRACT_VERSION = "v1.1";

export function PurchaseAgreementContent() {
  return (
    <div className="space-y-6 text-sm leading-relaxed text-muted-foreground">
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
          甲方以線上影片方式授課（無期限觀看）、提供文字交流服務與內部合作、免費 30 分鐘諮詢（或文字詢問）。甲方保有隨時修改、變更、調整授課方式之權利。教材僅教導操作技術與觀念，不直接操作乙方帳號。乙方操作時可能產生利潤或損失，應於操作前確認自己的身心狀況並遵守平台規範。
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
    </div>
  );
}
