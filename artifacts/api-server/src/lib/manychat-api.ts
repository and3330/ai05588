/**
 * ManyChat Public API client.
 *
 * Docs: https://api.manychat.com/swagger
 * Auth: Bearer <PAGE_TOKEN>  (Settings → API in the ManyChat dashboard;
 *                              format `pageId:hash`)
 *
 * Env: MANYCHAT_PAGE_TOKEN — page-level token. If unset, every helper
 *                            no-ops (logs + returns) so callers don't crash.
 *
 * Channels: `fb` (Messenger), `ig` (Instagram), `wa` (WhatsApp), `tg` (Telegram).
 *           Most read endpoints are channel-agnostic; subscriber lookups need
 *           the right channel.
 */

const BASE = "https://api.manychat.com";

function getToken(): string | null {
  return process.env.MANYCHAT_PAGE_TOKEN || null;
}

export function isManychatEnabled(): boolean {
  return !!getToken();
}

type Json = Record<string, unknown> | unknown[];
type Channel = "fb" | "ig" | "wa" | "tg";

interface ApiOk<T> {
  status: "success";
  data: T;
}
interface ApiErr {
  status: "error";
  message?: string;
  details?: unknown;
}
type ApiResp<T> = ApiOk<T> | ApiErr;

async function call<T = unknown>(
  method: "GET" | "POST",
  path: string,
  body?: Json,
): Promise<ApiResp<T>> {
  const token = getToken();
  if (!token) {
    return { status: "error", message: "MANYCHAT_PAGE_TOKEN not configured" };
  }
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed: ApiResp<T>;
    try {
      parsed = JSON.parse(text) as ApiResp<T>;
    } catch {
      return { status: "error", message: `Non-JSON response (${res.status}): ${text.slice(0, 200)}` };
    }
    if (!res.ok && parsed.status !== "error") {
      return { status: "error", message: `HTTP ${res.status}`, details: parsed };
    }
    return parsed;
  } catch (err) {
    return { status: "error", message: (err as Error).message };
  }
}

// ────────────────────────────────────────────────────────────
// Page-level lookups (cached for 60s)
// ────────────────────────────────────────────────────────────
interface PageInfo { id: number; name: string; username?: string; category?: string; is_pro?: boolean; }
interface Tag { id: number; name: string; }
interface CustomField { id: number; name: string; type: string; description?: string; }
interface Flow { ns: string; name: string; folder_id?: number; }

const cache = new Map<string, { value: unknown; expires: number }>();
async function cached<T>(key: string, fn: () => Promise<T>, ttlMs = 60_000): Promise<T> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.value as T;
  const value = await fn();
  cache.set(key, { value, expires: now + ttlMs });
  return value;
}

export async function getPageInfo(): Promise<ApiResp<PageInfo>> {
  return call<PageInfo>("GET", "/fb/page/getInfo");
}

async function cachedOrThrow<T>(key: string, fn: () => Promise<T>, ttlMs = 60_000): Promise<T> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.value as T;
  const value = await fn();
  cache.set(key, { value, expires: now + ttlMs });
  return value;
}

export async function getTags(): Promise<Tag[]> {
  return cachedOrThrow("tags", async () => {
    const r = await call<Tag[]>("GET", "/fb/page/getTags");
    if (r.status !== "success") throw new Error("ManyChat getTags failed: " + JSON.stringify(r));
    return r.data;
  });
}

export async function getCustomFields(): Promise<CustomField[]> {
  return cachedOrThrow("fields", async () => {
    const r = await call<CustomField[]>("GET", "/fb/page/getCustomFields");
    if (r.status !== "success") throw new Error("ManyChat getCustomFields failed: " + JSON.stringify(r));
    return r.data;
  });
}

export async function getFlows(): Promise<Flow[]> {
  return cachedOrThrow("flows", async () => {
    const r = await call<{ flows: Flow[] }>("GET", "/fb/page/getFlows");
    if (r.status !== "success") throw new Error("ManyChat getFlows failed: " + JSON.stringify(r));
    return r.data.flows || [];
  });
}

export function clearManychatCache(): void {
  cache.clear();
}

// ────────────────────────────────────────────────────────────
// Tags & custom fields — lookup-or-create by name
// ────────────────────────────────────────────────────────────
export async function ensureTagId(name: string): Promise<number | null> {
  const tags = await getTags();
  const found = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  const created = await call<Tag>("POST", "/fb/page/createTag", { name });
  if (created.status === "success") {
    cache.delete("tags");
    return created.data.id;
  }
  console.warn("ManyChat: createTag failed", name, created);
  return null;
}

export async function ensureCustomFieldId(name: string, type: CustomField["type"] = "text"): Promise<number | null> {
  const fields = await getCustomFields();
  const found = fields.find((f) => f.name.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  const created = await call<CustomField>("POST", "/fb/page/createCustomField", { caption: name, type });
  if (created.status === "success") {
    cache.delete("fields");
    return created.data.id;
  }
  console.warn("ManyChat: createCustomField failed", name, created);
  return null;
}

// ────────────────────────────────────────────────────────────
// Subscriber lookup (try Messenger → IG → WhatsApp)
// ────────────────────────────────────────────────────────────
interface Subscriber {
  id: string;
  page_id?: string;
  user_refs?: unknown[];
  first_name?: string;
  last_name?: string;
  name?: string;
  email?: string | null;
  phone?: string | null;
  ig_username?: string | null;
}

const CHANNEL_PREFIX: Record<Channel, string> = { fb: "/fb", ig: "/fb", wa: "/wa", tg: "/tg" };
// NOTE: ManyChat's IG subscribers are accessed under /fb/* with ig_id field.
// For practical purposes, /fb/subscriber/findByCustomField + /fb/subscriber/findBySystemField
// cover Messenger AND Instagram (same Page entity).

export async function findSubscriberByEmail(email: string): Promise<Subscriber | null> {
  if (!email) return null;
  // Primary: ManyChat's documented system-field lookup (works for Messenger + IG via /fb namespace).
  const r = await call<Subscriber[]>(
    "GET",
    `/fb/subscriber/findBySystemField?email=${encodeURIComponent(email)}`,
  );
  if (r.status === "success" && Array.isArray(r.data) && r.data.length > 0) return r.data[0];
  // Fallback: if the page has a *custom* email field with the same email value,
  // resolve its numeric id and query findByCustomField. Skip silently if no such field.
  const fields = await getCustomFields().catch(() => [] as CustomField[]);
  const emailField = fields.find((f) => f.name.toLowerCase() === "email");
  if (emailField) {
    const r2 = await call<Subscriber[]>(
      "GET",
      `/fb/subscriber/findByCustomField?field_id=${emailField.id}&field_value=${encodeURIComponent(email)}`,
    );
    if (r2.status === "success" && Array.isArray(r2.data) && r2.data.length > 0) return r2.data[0];
  }
  return null;
}

export async function findSubscriberByPhone(phone: string): Promise<Subscriber | null> {
  if (!phone) return null;
  const r = await call<Subscriber[]>(
    "GET",
    `/fb/subscriber/findBySystemField?phone=${encodeURIComponent(phone)}`,
  );
  if (r.status === "success" && Array.isArray(r.data) && r.data.length > 0) return r.data[0];
  // Also try WhatsApp
  const r2 = await call<Subscriber[]>(
    "GET",
    `/wa/subscriber/findByPhone?phone=${encodeURIComponent(phone)}`,
  );
  if (r2.status === "success" && Array.isArray(r2.data) && r2.data.length > 0) return r2.data[0];
  return null;
}

export async function getSubscriberInfo(subscriberId: string, channel: Channel = "fb"): Promise<Subscriber | null> {
  const r = await call<Subscriber>("GET", `${CHANNEL_PREFIX[channel]}/subscriber/getInfo?subscriber_id=${subscriberId}`);
  return r.status === "success" ? r.data : null;
}

// ────────────────────────────────────────────────────────────
// Subscriber actions
// ────────────────────────────────────────────────────────────
export async function addTag(subscriberId: string, tagId: number, channel: Channel = "fb") {
  return call("POST", `${CHANNEL_PREFIX[channel]}/subscriber/addTag`, { subscriber_id: subscriberId, tag_id: tagId });
}

export async function removeTag(subscriberId: string, tagId: number, channel: Channel = "fb") {
  return call("POST", `${CHANNEL_PREFIX[channel]}/subscriber/removeTag`, { subscriber_id: subscriberId, tag_id: tagId });
}

export async function setCustomField(subscriberId: string, fieldId: number, value: unknown, channel: Channel = "fb") {
  return call("POST", `${CHANNEL_PREFIX[channel]}/subscriber/setCustomField`, {
    subscriber_id: subscriberId,
    field_id: fieldId,
    field_value: value,
  });
}

export async function setCustomFields(
  subscriberId: string,
  fields: Array<{ field_id: number; field_value: unknown }>,
  channel: Channel = "fb",
) {
  return call("POST", `${CHANNEL_PREFIX[channel]}/subscriber/setCustomFields`, {
    subscriber_id: subscriberId,
    fields,
  });
}

export async function sendFlow(subscriberId: string, flowNs: string, channel: Channel = "fb") {
  return call("POST", `${CHANNEL_PREFIX[channel]}/sending/sendFlow`, {
    subscriber_id: subscriberId,
    flow_ns: flowNs,
  });
}

export async function sendText(subscriberId: string, text: string, channel: Channel = "fb", messageTag?: string) {
  const body: Json = {
    subscriber_id: subscriberId,
    data: {
      version: "v2",
      content: { messages: [{ type: "text", text }] },
    },
  };
  if (messageTag) (body as Record<string, unknown>).message_tag = messageTag;
  return call("POST", `${CHANNEL_PREFIX[channel]}/sending/sendContent`, body);
}

// ────────────────────────────────────────────────────────────
// Convenience: tag by name, set field by name (auto-create both)
// ────────────────────────────────────────────────────────────
export async function addTagByName(subscriberId: string, tagName: string, channel: Channel = "fb") {
  const id = await ensureTagId(tagName);
  if (!id) return { status: "error", message: `Failed to ensure tag "${tagName}"` } as ApiErr;
  return addTag(subscriberId, id, channel);
}

export async function setFieldByName(
  subscriberId: string,
  fieldName: string,
  value: unknown,
  type: CustomField["type"] = "text",
  channel: Channel = "fb",
) {
  const id = await ensureCustomFieldId(fieldName, type);
  if (!id) return { status: "error", message: `Failed to ensure field "${fieldName}"` } as ApiErr;
  return setCustomField(subscriberId, id, value, channel);
}

// ────────────────────────────────────────────────────────────
// High-level event notifiers (silent fail by design)
// ────────────────────────────────────────────────────────────
async function findSubscriberAny(opts: { email?: string | null; phone?: string | null }): Promise<Subscriber | null> {
  if (opts.email) {
    const s = await findSubscriberByEmail(opts.email);
    if (s) return s;
  }
  if (opts.phone) {
    const s = await findSubscriberByPhone(opts.phone);
    if (s) return s;
  }
  return null;
}

export async function manychatNotifyCoursePurchase(opts: {
  email: string;
  name: string;
  phone?: string | null;
  amount: number;
  currency: string;
  plan: string;
  gateway: string;
}): Promise<void> {
  if (!isManychatEnabled()) return;
  try {
    const sub = await findSubscriberAny({ email: opts.email, phone: opts.phone });
    if (!sub) {
      console.log(`ManyChat: subscriber not found for ${opts.email}, skipping`);
      return;
    }
    await Promise.all([
      addTagByName(sub.id, "已購課"),
      setFieldByName(sub.id, "last_purchase_amount", opts.amount),
      setFieldByName(sub.id, "last_purchase_at", new Date().toISOString()),
      setFieldByName(sub.id, "last_purchase_gateway", opts.gateway),
    ]);
    console.log(`ManyChat: tagged 已購課 + fields for ${opts.email} (sub ${sub.id})`);
  } catch (err) {
    console.error("ManyChat course purchase notify error:", err);
  }
}

export async function manychatNotifyCreditTopup(opts: {
  email: string;
  name: string;
  phone?: string | null;
  credits: number;
  amount: number;
}): Promise<void> {
  if (!isManychatEnabled()) return;
  try {
    const sub = await findSubscriberAny({ email: opts.email, phone: opts.phone });
    if (!sub) return;
    await Promise.all([
      addTagByName(sub.id, "已儲值"),
      setFieldByName(sub.id, "last_topup_credits", opts.credits),
      setFieldByName(sub.id, "last_topup_at", new Date().toISOString()),
    ]);
  } catch (err) {
    console.error("ManyChat credit topup notify error:", err);
  }
}

export async function manychatNotifyConsultationBooking(opts: {
  email: string;
  name: string;
  phone?: string | null;
  planType: string;
}): Promise<void> {
  if (!isManychatEnabled()) return;
  try {
    const sub = await findSubscriberAny({ email: opts.email, phone: opts.phone });
    if (!sub) return;
    await Promise.all([
      addTagByName(sub.id, "已預約諮詢"),
      setFieldByName(sub.id, "last_consultation_plan", opts.planType),
      setFieldByName(sub.id, "last_consultation_at", new Date().toISOString()),
    ]);
  } catch (err) {
    console.error("ManyChat consultation notify error:", err);
  }
}
