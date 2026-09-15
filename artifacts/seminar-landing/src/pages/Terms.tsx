import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export default function Terms() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main className="pt-32 pb-24">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">服務條款</h1>
          <p className="text-sm text-muted-foreground mb-12">最後更新日期：{new Date().getFullYear()} 年 3 月</p>

          <div className="prose-custom space-y-8 text-muted-foreground leading-relaxed">
            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">1. 總則</h2>
              <p>歡迎使用由 KIDVEST ACADEMY LIMITED 越富教育科技事業有限公司（香港）（台灣地區由育邦文化教育科技股份有限公司代理營運）旗下 AI大學|AI University（以下稱「本平台」）所提供的各項服務。當您使用本平台的服務時，即表示您已閱讀、瞭解並同意接受本服務條款的所有內容。若您不同意本條款的任何部分，請勿使用本平台的服務。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">2. 服務內容</h2>
              <p>本平台以線上影片方式授課（365 天觀看），提供文字交流服務與內部合作，以及免費 30 分鐘諮詢（或文字詢問）。本平台保有隨時修改、變更、調整授課方式之權利。教材僅教導操作技術與觀念，不直接操作學員帳號。學員操作時可能產生利潤或損失，應於操作前確認自己的身心狀況並遵守平台規範。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">3. 用戶註冊與帳號</h2>
              <p>使用本平台的部分服務可能需要進行註冊。您同意在註冊時提供真實、正確、完整的個人資料，並在資料變更時及時更新。您應妥善保管帳號與密碼，對於使用您帳號所進行的一切活動，您應負完全責任。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">4. 給付方式</h2>
              <p>學員若以信用卡付款，應使用本人信用卡；代刷須取得持卡人同意並負擔一切衍生責任。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">5. 退費政策</h2>
              <p>學員若不滿意教材內容，符合下列所有條件者，得終止契約並請求退還全部款項：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li>於契約訂立後 7 天內</li>
                <li>已授習第一堂教材、未授習或開通第二堂教材前</li>
                <li>未開啟任何諮詢服務</li>
              </ul>
              <p className="mt-2">於契約訂立後 7 天後，不得終止契約。學員若提出契約終止，需退還未開封數位教材。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">6. 智慧財產權與著作權</h2>
              <p>本平台上所有內容，包括但不限於文字、圖片、影片、音頻、程式碼、課程教材及商標標誌，均受香港《版權條例》、中華民國著作權法、國際著作權條約以及其他智慧財產權之法律及國際間著作權相互保障條約之保護。學員不得將本教材及相關教材進行翻拍、錄音、錄影或任何重製、改作，不得將教材影片提供給多人共享或透露、洩漏予任何第三人。若學員違反上開規定，同意給付本平台壹佰萬元（NT$1,000,000）為懲罰性違約金。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">7. 用戶行為規範</h2>
              <p>使用本平台服務時，您同意不會：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li>違反任何適用的法律法規</li>
                <li>上傳或傳播任何非法、有害、威脅、辱罵、騷擾、侵權或不當的內容</li>
                <li>干擾或破壞本平台的服務或伺服器</li>
                <li>未經授權存取他人帳號或個人資料</li>
                <li>將課程內容進行錄製、翻拍或未經授權的分享與轉售</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">8. 第三方工具費用</h2>
              <p>課程教學中使用到的 AI Coding 平台及其他第三方外部網站工具，若產生費用需由學員自行負擔，與本課程費用無關。任何因此產生的花費或損失，學員須自行承擔。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">9. 平台加值服務</h2>
              <p>本平台內部的加值服務（包括但不限於 AI 工具、積分充值、額外諮詢等）為自選項目，依個人需求自行決定是否購買，本平台不強制消費。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">10. 保密義務</h2>
              <p>雙方同意就契約書內容應予保密，除呈報主管機關及法院外，不得洩漏予任何第三人。機密資料包括但不限於任何書面、錄音、電腦紀錄或口頭等之方式。保密義務不因服務終止或解除失其效力。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">11. 免責聲明</h2>
              <p>本平台的課程內容僅供教學與參考用途。對於學員使用 AI 工具所產生的作品或商業成果，本平台不承擔任何擔保或法律責任。本平台所分享的成功案例與收益數據僅為特定案例，不構成任何收益保證。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">12. 非通訊交易聲明</h2>
              <p>雙方同意本契約之數位影音教材，非屬通訊交易之商品。雙方同意本交易為非遞延性商品，收受教材後即完成交易。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">13. 條款修訂</h2>
              <p>本平台保留隨時修改本服務條款的權利。修改後的條款將公佈於本頁面，您繼續使用本平台即表示您同意修改後的條款。建議您定期查閱本頁面以瞭解最新條款。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">14. 準據法與管轄</h2>
              <p>本服務條款應依香港特別行政區法律為主要準據法解釋與適用。若本條款發生爭議，學員同意先循求民事仲裁途徑解決爭議，若仲裁無結果，再向消保官聲請調解，若調解未果，方可向民事法院訴請救濟。因本條款所生之法律糾紛，雙方同意以香港特別行政區法院為主要管轄法院；涉及台灣地區代理營運事務之爭議，雙方同意以臺灣臺北地方法院為第一審管轄法院。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">15. 聯絡方式</h2>
              <p>如您對本服務條款有任何疑問，請透過本平台的聯絡方式與我們聯繫。</p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
