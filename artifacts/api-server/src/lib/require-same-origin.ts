import type { NextFunction, Request, Response } from "express";
import { getBaseUrl } from "./base-url";

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function requireSameOrigin(req: Request, res: Response, next: NextFunction) {
  const applicationOrigin = normalizeOrigin(getBaseUrl());
  const configuredOrigin = process.env.CORS_ORIGIN
    ? normalizeOrigin(process.env.CORS_ORIGIN)
    : null;

  const originHeader = req.get("origin");
  const refererHeader = req.get("referer");
  const sourceOrigin = originHeader
    ? normalizeOrigin(originHeader)
    : refererHeader
      ? normalizeOrigin(refererHeader)
      : null;

  const allowedOrigins = new Set(
    [applicationOrigin, configuredOrigin].filter((origin): origin is string => Boolean(origin)),
  );

  if (!sourceOrigin || !allowedOrigins.has(sourceOrigin)) {
    res.status(403).json({ message: "拒絕跨站請求，請重新整理頁面後再試" });
    return;
  }

  next();
}