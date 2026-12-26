import React from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import { BeautifulButton } from "@/components/ui/beautiful-button";
import { BeautifulInput } from "@/components/ui/beautiful-input";
import { socialApi } from "@/lib/social-login";

type Pending = { provider: "google" | "line"; name: string; email: string | null };
type Step = "ask" | "email" | "code" | "new";
const RESEND_SECONDS = 60;

/**
 * Shown once, when a Google or LINE account is not attached to a student yet. It exists so
 * that nobody who already bought a course ends up in a second, empty account.
 */
export default function LoginConnect() {
  const pending = useQuery({
    queryKey: ["social-login-pending"],
    queryFn: () => socialApi<Pending>("pending"),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const [step, setStep] = React.useState<Step | null>(null);
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [wait, setWait] = React.useState(0);

  React.useEffect(() => {
    if (!pending.data) return;
    setName(pending.data.name);
    if (pending.data.email) setNewEmail(pending.data.email);
    // Google already told us an address we can trust, so a new student needs no code.
    setStep(pending.data.email ? "ask" : "email");
  }, [pending.data]);

  React.useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : "發生錯誤，請再試一次。");
    } finally {
      setBusy(false);
    }
  };
  const go = (next: Step) => { setError(null); setStep(next); };
  const done = (returnTo: string) => window.location.replace(returnTo);

  const sendCode = () => run(async () => {
    await socialApi("code", { email });
    setCode("");
    setWait(RESEND_SECONDS);
    setStep("code");
  });
  const verify = () => run(async () => {
    const result = await socialApi<{ status: string; returnTo: string; email: string }>("verify", { code });
    if (result.status === "signed_in") { done(result.returnTo); return; }
    setNewEmail(result.email);
    setStep("new");
  });
  const create = () => run(async () => {
    const result = await socialApi<{ returnTo: string }>("create", { name });
    done(result.returnTo);
  });
  const submit = (action: () => void) => (event: React.FormEvent) => { event.preventDefault(); action(); };

  const provider = pending.data?.provider === "line" ? "LINE" : "Google";
  const alert = error && (
    <div role="alert" className="flex items-center gap-3 rounded-xl bg-destructive/10 p-4 text-destructive">
      <AlertCircle className="h-5 w-5 shrink-0" />
      <p className="text-base font-medium">{error}</p>
    </div>
  );
  const plain = "min-h-12 w-full text-base font-medium text-primary underline underline-offset-4 disabled:text-muted-foreground disabled:no-underline";

  return (
    <div className="flex min-h-screen justify-center bg-background px-6 py-12 font-sans">
      <main className="w-full max-w-md" data-testid="login-connect" data-step={step ?? ""}>
        <div className="mb-10 flex items-center gap-3">
          <img src="/logo-nobg.png" alt="" className="h-12 w-12 shrink-0 object-contain" />
          <span className="min-w-0 break-words font-display text-2xl font-bold leading-tight text-foreground">AI大學|AI University</span>
        </div>

        {pending.isLoading && <p className="text-lg text-muted-foreground">讀取中…</p>}
        {pending.isError && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-extrabold">請重新登入</h1>
            <p className="text-lg text-muted-foreground">{pending.error.message}</p>
            <Link href="/login" className="text-lg text-primary underline underline-offset-4">回登入頁</Link>
          </div>
        )}

        {step === "ask" && (
          <div className="space-y-5">
            <h1 className="font-display text-3xl font-extrabold">您買過課程嗎？</h1>
            <p className="text-lg text-muted-foreground">
              {newEmail} 還沒有學員帳號。買課時如果用別的 Email，請選「買過」，課程才接得回來。
            </p>
            <BeautifulButton type="button" size="lg" className="w-full" onClick={() => go("email")} data-testid="button-bought">買過，接回我的課程</BeautifulButton>
            <button type="button" className={plain} onClick={() => go("new")} data-testid="button-is-new">沒買過，我是新學員</button>
          </div>
        )}

        {step === "email" && (
          <form className="space-y-6" onSubmit={submit(sendCode)}>
            <h1 className="font-display text-3xl font-extrabold">請輸入您的 Email</h1>
            <p className="text-lg text-muted-foreground">買過課的話，請填買課時用的 Email。只要做這一次，之後按 {provider} 就能登入。</p>
            <BeautifulInput label="Email" type="email" name="email" autoComplete="email" inputMode="email" placeholder="name@example.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
            {alert}
            <BeautifulButton type="submit" size="lg" className="w-full" isLoading={busy} data-testid="button-send-code">寄驗證碼給我</BeautifulButton>
          </form>
        )}

        {step === "code" && (
          <form className="space-y-6" onSubmit={submit(verify)}>
            <h1 className="font-display text-3xl font-extrabold">請輸入驗證碼</h1>
            <p className="break-words text-lg text-muted-foreground">6 位數字已寄到 {email}。沒看到的話，請找一下垃圾信件。</p>
            <BeautifulInput label="驗證碼" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required value={code} onChange={(e) => setCode(e.target.value)} />
            {alert}
            <BeautifulButton type="submit" size="lg" className="w-full" isLoading={busy} data-testid="button-verify">確認</BeautifulButton>
            <button type="button" className={plain} disabled={wait > 0 || busy} onClick={sendCode} data-testid="button-resend">{wait > 0 ? `${wait} 秒後可重新寄送` : "重新寄送驗證碼"}</button>
            <button type="button" className={plain} onClick={() => go("email")} data-testid="button-other-email">換一個 Email</button>
          </form>
        )}

        {step === "new" && (
          <form className="space-y-6" onSubmit={submit(create)}>
            <h1 className="font-display text-3xl font-extrabold">建立新帳號</h1>
            <p className="break-words text-lg text-muted-foreground">{newEmail} 還沒有學員帳號。如果您買過課，請先換成買課時用的 Email。</p>
            <BeautifulInput label="姓名" name="name" autoComplete="name" maxLength={80} required value={name} onChange={(e) => setName(e.target.value)} />
            {alert}
            <BeautifulButton type="submit" size="lg" className="w-full" isLoading={busy} data-testid="button-create">我是新學員，建立帳號</BeautifulButton>
            <button type="button" className={plain} onClick={() => go("email")} data-testid="button-other-email">我買過課，換一個 Email</button>
          </form>
        )}

        {step && (
          <p className="mt-10 text-center text-base text-muted-foreground">
            <Link href="/login" className="underline underline-offset-4">回登入頁</Link>
          </p>
        )}
      </main>
    </div>
  );
}
