export type SocialProviders = { google: boolean; line: boolean };

/** Google refuses to sign anyone in inside an app's built-in browser. */
export function inAppBrowser(userAgent: string): "line" | "other" | null {
  if (/\bLine\//i.test(userAgent)) return "line";
  return /FBAN|FBAV|FB_IAB|Instagram|; wv\)/i.test(userAgent) ? "other" : null;
}

/** LINE's browser opens an address in the phone's own browser when it carries this parameter. */
export function externalBrowserUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.set("openExternalBrowser", "1");
  url.searchParams.delete("social");
  return url.toString();
}

const MESSAGES: Record<string, string> = {
  cancelled: "您取消了登入，可以再按一次，或改用 Email 登入。",
  failed: "這次沒有登入成功，請再按一次。如果還是不行，請改用 Email 登入。",
  unavailable: "這個登入方式目前無法使用，請改用 Email 登入。",
  staff: "管理帳號請用 Email 和密碼登入。",
  inactive: "您的帳號尚未啟用，請等待付款完成或聯繫客服。",
  blocked: "此測試帳號不可登入正式站。",
  taken: "這個登入方式已連結另一個帳號，請再按一次登入。",
};

export function socialMessage(search: string): string | null {
  const reason = new URLSearchParams(search).get("social");
  return reason ? (MESSAGES[reason] ?? MESSAGES.failed) : null;
}

/** Calls the sign-in API and throws an error whose message can be shown as it is. */
export async function socialApi<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/auth/social/${path}`, {
      credentials: "include",
      ...(body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("網路連線不穩，請再試一次。");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || "發生錯誤，請再試一次。"), { code: data.code as string | undefined });
  return data as T;
}
