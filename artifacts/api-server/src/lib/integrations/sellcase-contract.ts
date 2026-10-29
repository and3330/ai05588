import { IntegrationError } from "./security";

export class SellCaseError extends IntegrationError {
  constructor(public category: string) { super(502, "SellCase 連線失敗"); }
}
export type StageRunner = <T>(stage: string, fn: () => Promise<T>) => Promise<T>;
export const directStage: StageRunner = async (_stage, fn) => fn();
export function safeCategory(e: unknown): string {
  if (e instanceof SellCaseError) return e.category;
  const error = e as { name?: string; code?: string; cause?: { code?: string } };
  const code = error?.cause?.code || error?.code;
  if (code && /^(23502|23503|23505|42P01|42703|40001|40P01)$/.test(code)) return `database_${code}`;
  if (error?.name === "TimeoutError" || error?.name === "AbortError") return "timeout";
  if (e instanceof SyntaxError) return "invalid_json";
  return "operation_failed";
}
export function parseToken(t: any) {
  if (!t || typeof t.access_token !== "string" || !t.access_token ||
      String(t.token_type).toLowerCase() !== "bearer") throw new SellCaseError("invalid_token_response");
  // Some providers serialize seconds as a string. An omitted lifetime means
  // refresh before reuse, never assume a long-lived access token.
  const expires = t.expires_in == null ? 0 : Number(t.expires_in);
  if (!Number.isFinite(expires) || expires < 0 || expires > 31536000 ||
      (t.refresh_token !== undefined && typeof t.refresh_token !== "string")) throw new SellCaseError("invalid_token_response");
  return { access_token: t.access_token as string, refresh_token: t.refresh_token as string | undefined, expires_in: expires };
}
export function toolJson(result: any): any {
  if (result.isError) throw new SellCaseError("mcp_tool_error");
  const text = result.content?.find((v: any) => v.type === "text")?.text;
  if (typeof text === "string") return JSON.parse(text);
  if (result.structuredContent) return result.structuredContent;
  throw new SellCaseError("missing_tool_json");
}
export function selectWebinar(data: any, expected?: string) {
  const rows = Array.isArray(data) ? data : data?.webinars;
  if (!Array.isArray(rows)) throw new SellCaseError("invalid_webinar_list");
  const candidates = expected ? rows.filter((w: any) => (w.webinarId ?? w.id ?? w.webinar_id) === expected) : rows;
  if (candidates.length !== 1) throw new SellCaseError(candidates.length ? "ambiguous_webinar_selection" : "webinar_not_available");
  const w = candidates[0], id = w.webinarId ?? w.id ?? w.webinar_id;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw new SellCaseError("invalid_webinar_id");
  return { id, title: typeof (w.title ?? w.webinarTitle ?? w.name) === "string" ? (w.title ?? w.webinarTitle ?? w.name).slice(0, 300) : "SellCase 說明會" };
}
