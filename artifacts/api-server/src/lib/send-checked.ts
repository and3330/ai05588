import type { Response } from "express";
import type { z } from "zod";

/**
 * Send a JSON response after checking it against its OpenAPI schema
 * (lib/api-spec/openapi.yaml → @workspace/api-zod).
 *
 * The `data` parameter is typed from the schema, so a field the route drops or
 * renames fails `pnpm run typecheck`. At run time a mismatch (for example a
 * NaN amount or a missing field) answers 500 outside production, so it shows
 * up on the first test click. In production the mismatch is logged and the
 * data is still sent, so one bad number does not blank an admin screen.
 */
export function sendChecked<S extends z.ZodTypeAny>(res: Response, schema: S, data: z.input<S>): void {
  const result = schema.safeParse(data);
  if (result.success) {
    res.json(result.data);
    return;
  }
  const issues = result.error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
  const route = `${res.req?.method ?? ""} ${res.req?.originalUrl ?? ""}`.trim();
  console.error(`API response does not match the spec for ${route}: ${issues}`);
  if (process.env.NODE_ENV === "production") {
    res.json(data);
    return;
  }
  res.status(500).json({ message: "回應欄位與 API 規格不符", issues: result.error.issues.slice(0, 5) });
}
