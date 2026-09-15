import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 selection:text-primary-foreground">
      <Navbar />
      <main className="pt-32 pb-24">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">隱私權政策</h1>
          <p className="text-sm text-muted-foreground mb-12">最後更新日期：{new Date().getFullYear()} 年 3 月</p>

          <div className="prose-custom space-y-8 text-muted-foreground leading-relaxed">
            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">1. 前言</h2>
              <p>AI大學|AI University（以下稱「本平台」）非常重視您的隱私權。本隱私權政策說明本平台如何蒐集、使用、保護及分享您的個人資料。使用本平台的服務即表示您同意本政策的內容。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">2. 蒐集的資料類型</h2>
              <p>本平台可能蒐集以下類型的個人資料：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li><strong className="text-foreground">基本資料：</strong>姓名、電子信箱、電話號碼、職業等註冊時提供的資訊</li>
                <li><strong className="text-foreground">使用資料：</strong>瀏覽記錄、點擊行為、裝置資訊、IP 位址、瀏覽器類型</li>
                <li><strong className="text-foreground">交易資料：</strong>如涉及付費服務，包括付款相關資訊（不直接儲存信用卡資料）</li>
                <li><strong className="text-foreground">通訊資料：</strong>您透過客服、表單或電子郵件與我們聯繫時的通訊內容</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">3. 資料蒐集方式</h2>
              <p>本平台透過以下方式蒐集您的資料：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li>您主動填寫的註冊表單、報名表或聯絡表單</li>
                <li>使用 Cookie 及類似追蹤技術自動蒐集的資料</li>
                <li>第三方分析工具（如 Google Analytics）所提供的匿名統計資料</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">4. 資料使用目的</h2>
              <p>本平台蒐集的個人資料將用於以下目的：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li>提供、維護及改善本平台的服務品質</li>
                <li>處理您的報名、註冊及付款事宜</li>
                <li>發送課程通知、更新資訊及行銷活動訊息</li>
                <li>回應您的詢問與提供客戶服務</li>
                <li>進行資料分析以優化用戶體驗</li>
                <li>遵循法律義務及保護本平台的合法權益</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">5. 資料保護措施</h2>
              <p>本平台採取合理的技術與組織措施來保護您的個人資料，包括但不限於：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li>使用 SSL/TLS 加密技術保護資料傳輸</li>
                <li>限制有權存取個人資料的人員範圍</li>
                <li>定期檢視並更新安全措施</li>
              </ul>
              <p className="mt-2">然而，請注意網際網路上的資料傳輸無法保證百分之百的安全性。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">6. 資料分享與揭露</h2>
              <p>本平台不會出售您的個人資料。在以下情況下，本平台可能與第三方分享您的資料：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li>取得您的明確同意時</li>
                <li>為提供服務而委託的合作夥伴（如金流服務商、電子郵件服務商）</li>
                <li>依法律要求或配合司法機關調查時</li>
                <li>為保護本平台、用戶或公眾的權利與安全時</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">7. Cookie 政策</h2>
              <p>本平台使用 Cookie 及類似技術來提升您的瀏覽體驗。Cookie 是儲存在您裝置上的小型文字檔案，用於記住您的偏好設定和瀏覽活動。您可以透過瀏覽器設定管理或刪除 Cookie，但這可能會影響部分功能的使用。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">8. 您的權利</h2>
              <p>根據個人資料保護法，您享有以下權利：</p>
              <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                <li>查詢、閱覽或請求複製您的個人資料</li>
                <li>請求補充或更正您的個人資料</li>
                <li>請求停止蒐集、處理或利用您的個人資料</li>
                <li>請求刪除您的個人資料</li>
                <li>隨時取消訂閱行銷通訊</li>
              </ul>
              <p className="mt-2">如需行使上述權利，請透過本平台提供的聯絡方式與我們聯繫。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">9. 未成年人保護</h2>
              <p>本平台的服務主要面向成年人。若未滿 18 歲的未成年人欲使用本平台服務，應在法定代理人或監護人的同意與指導下進行。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">10. 政策修訂</h2>
              <p>本平台保留隨時修改本隱私權政策的權利。修改後的政策將公佈於本頁面並更新「最後更新日期」。建議您定期查閱本頁面以瞭解最新政策。</p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">11. 聯絡方式</h2>
              <p>如您對本隱私權政策有任何疑問或需要行使您的資料權利，請透過本平台的聯絡方式與我們聯繫。</p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
