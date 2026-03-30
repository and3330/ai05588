import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle, ArrowRight, Clock, CalendarCheck, Download, Loader2, MessageCircle, Phone, ExternalLink } from "lucide-react";
import { Footer } from "../components/Footer";

interface AttendeeData {
  firstName?: string;
  lastName?: string;
  email?: string;
  [key: string]: unknown;
}

async function getAttendeeData(): Promise<AttendeeData | null> {
  try {
    const str = new URL(window.location.href).searchParams.get("data") || "";
    if (!str) return null;
    const cipherText = decodeURIComponent(window.atob(str));
    const pwUtf8 = new TextEncoder().encode("ewebinar");
    const pwHash = await crypto.subtle.digest("SHA-256", pwUtf8);
    const ivStr = atob(cipherText).slice(0, 12);
    const iv = new Uint8Array(Array.from(ivStr).map((ch) => ch.charCodeAt(0)));
    const alg = { name: "AES-GCM" as const, iv };
    const key = await crypto.subtle.importKey("raw", pwHash, alg, false, ["decrypt"]);
    const ctStr = atob(cipherText).slice(12);
    const ctUint8 = new Uint8Array(Array.from(ctStr).map((ch) => ch.charCodeAt(0)));
    const plainBuffer = await crypto.subtle.decrypt(alg, key, ctUint8);
    const decrypted = new TextDecoder().decode(plainBuffer);
    return JSON.parse(decrypted);
  } catch {
    return null;
  }
}

export default function ThankYou() {
  const [attendee, setAttendee] = useState<AttendeeData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAttendeeData()
      .then(async (data) => {
        setAttendee(data);
        if (sessionStorage.getItem("registration_tracked")) return;
        if (typeof window.fbq === "function") {
          window.fbq("track", "CompleteRegistration", {
            content_name: "AI一人公司 線上說明會",
          });
        }
        if (typeof window.gtag === "function") {
          window.gtag("event", "sign_up", {
            method: "ewebinar",
          });
        }

        const name = data?.firstName
          ? `${data.firstName}${data.lastName || ""}`
          : "朋友";
        const email = data?.email;
        let notifyOk = false;
        if (email) {
          try {
            const sessionLink = (data as any)?.sessionLink || (data as any)?.joinUrl || (data as any)?.attendUrl || undefined;
            const res = await fetch("/api/notify/seminar-registration", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name, email, source: "eWebinar 說明會", sessionLink }),
            });
            notifyOk = res.ok;
          } catch {}

          const refCode = localStorage.getItem("referral_code");
          if (refCode) {
            try {
              await fetch("/api/referral/track", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  email,
                  referralCode: refCode,
                  source: "seminar_registration",
                }),
              });
            } catch {}
          }
        }

        if (notifyOk || !email) {
          sessionStorage.setItem("registration_tracked", "1");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const displayName = attendee?.firstName
    ? `${attendee.firstName}${attendee.lastName || ""}`
    : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl w-full text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 15 }}
            className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-8"
          >
            <CheckCircle className="w-10 h-10 text-green-600" />
          </motion.div>

          <h1 className="text-4xl sm:text-5xl font-black text-foreground mb-4">
            {displayName ? `${displayName}，報名成功！🎉` : "報名成功！🎉"}
          </h1>
          <p className="text-xl text-muted-foreground mb-10">
            你已成功預約<span className="text-primary font-bold">「AI 一人公司」</span>線上說明會
            {attendee?.email && (
              <span className="block text-base mt-2">確認信已寄到 <span className="font-medium text-foreground">{attendee.email}</span></span>
            )}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm"
            >
              <CalendarCheck className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-foreground mb-1">查看信箱</h3>
              <p className="text-sm text-muted-foreground">說明會連結已寄到你的 Email</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm"
            >
              <Clock className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-foreground mb-1">準時參加</h3>
              <p className="text-sm text-muted-foreground">依照信件中的時間上線觀看</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm"
            >
              <ExternalLink className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-foreground mb-1">進入說明會</h3>
              <p className="text-sm text-muted-foreground">也可以直接點下方連結進入</p>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55 }}
            className="bg-gradient-to-br from-blue-50 to-primary/5 rounded-2xl p-8 border border-primary/20 mb-10"
          >
            <h3 className="text-lg font-bold text-foreground mb-3">你的說明會連結</h3>
            <div className="bg-white rounded-xl p-4 border border-border mb-4">
              <a
                href="https://ictaorg.ewebinar.com/webinar/23759"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:text-primary/80 break-all text-sm font-medium underline underline-offset-2"
              >
                https://ictaorg.ewebinar.com/webinar/23759
              </a>
            </div>
            <a
              href="https://ictaorg.ewebinar.com/webinar/23759"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              立即進入說明會
              <ArrowRight className="w-5 h-5" />
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-2xl p-8 border border-primary/20 mb-8"
          >
            <div className="flex items-center justify-center gap-2 mb-3">
              <Download className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-bold text-foreground">等待說明會的期間，先裝好這個工具！</h3>
            </div>
            <p className="text-muted-foreground mb-2">
              <span className="font-bold text-foreground">Typeless Pro</span> — 不用打字，用語音直接輸入。不管你要用 AI 還是日常打字，都不用再手打了。就算不會打字，一樣可以用 AI 加系統！
            </p>
            <p className="text-primary font-bold mb-4">
              想用但不會打字，也想學 AI 嗎？就下載它吧！
            </p>
            <a
              href="https://www.typeless.com/?via=anting"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              免費下載 Typeless Pro
              <ArrowRight className="w-4 h-4" />
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="bg-card rounded-2xl p-8 border border-border/50 shadow-sm mb-8"
          >
            <h3 className="text-lg font-bold text-foreground mb-2">
              錯過說明會？再次報名
            </h3>
            <p className="text-muted-foreground mb-4">
              如果錯過了時間，可以重新選擇一場適合的說明會場次
            </p>
            <a
              href="https://ictaorg.ewebinar.com/webinar/23759"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-bold text-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
            >
              重新報名說明會
              <ArrowRight className="w-5 h-5" />
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="bg-card rounded-2xl p-6 border border-border/50 shadow-sm mb-8"
          >
            <p className="text-muted-foreground mb-3">
              還有問題嗎？可以直接問官方
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href="https://lin.ee/xTi1XBz"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#06C755] text-white font-bold hover:bg-[#05b34d] transition-all hover:-translate-y-0.5 shadow-md"
              >
                <MessageCircle className="w-5 h-5" />
                LINE 詢問
              </a>
              <a
                href="https://wa.me/85251648207"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#25D366] text-white font-bold hover:bg-[#1da851] transition-all hover:-translate-y-0.5 shadow-md"
              >
                <Phone className="w-5 h-5" />
                WhatsApp 詢問
              </a>
            </div>
          </motion.div>

          <a
            href="/"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm"
          >
            ← 返回首頁
          </a>
        </motion.div>
      </div>

      <Footer />
    </div>
  );
}
