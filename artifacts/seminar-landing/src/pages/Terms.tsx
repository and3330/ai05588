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
              <p>歡迎使用 Nocoding AI 大學（以下稱「本平台」）所提供的各項服務。當您使用本平台的服務時，即表示您已閱讀、瞭解並同意接受本服務條款的所有內容。若您不同意本條款的任何部分，請勿使用本平台的服務。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">2. 服務內容</h2>
              <p>本平台提供 AI 無代碼建站相關的線上說明會、課程內容、數位學習資源及相關服務。本平台保留隨時修改、暫停或終止服務的權利，且無需事先通知用戶。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">3. 用戶註冊與帳號</h2>
              <p>使用本平台的部分服務可能需要進行註冊。您同意在註冊時提供真實、正確、完整的個人資料，並在資料變更時及時更新。您應妥善保管帳號與密碼，對於使用您帳號所進行的一切活動，您應負完全責任。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">4. 智慧財產權</h2>
              <p>本平台上所有內容，包括但不限於文字、圖片、影片、音頻、程式碼、課程教材及商標標誌，均受中華民國著作權法及國際智慧財產權法律保護。未經本平台書面授權，您不得複製、修改、散佈、傳輸、展示、出版或以任何形式使用本平台的內容。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">5. 用戶行為規範</h2>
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
              <h2 className="text-xl font-bold text-foreground mb-3">6. 付款與退款政策</h2>
              <p>本平台提供免費說明會服務。如涉及付費課程，付款方式與退款政策將於購買頁面另行說明。一般情況下，數位課程一經購買並開通使用權限後，除法律另有規定外，恕不接受退款。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">7. 免責聲明</h2>
              <p>本平台的課程內容僅供教學與參考用途。對於學員使用 AI 工具所產生的作品或商業成果，本平台不承擔任何擔保或法律責任。本平台所分享的成功案例與收益數據僅為特定案例，不構成任何收益保證。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">8. 條款修訂</h2>
              <p>本平台保留隨時修改本服務條款的權利。修改後的條款將公佈於本頁面，您繼續使用本平台即表示您同意修改後的條款。建議您定期查閱本頁面以瞭解最新條款。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">9. 準據法與管轄</h2>
              <p>本服務條款應依中華民國法律解釋與適用。因本條款所生的任何爭議，雙方同意以臺灣臺北地方法院為第一審管轄法院。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">10. 聯絡方式</h2>
              <p>如您對本服務條款有任何疑問，請透過本平台的聯絡方式與我們聯繫。</p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
