import { NextRequest, NextResponse } from "next/server";
import { AppError } from "./state";
import { reportError } from "./logger";

const ERROR_STATUS: Record<AppError["code"], number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
};

const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export function apiOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: BASE_HEADERS });
}

export function apiError(message: string, code: AppError["code"] = "bad_request", status?: number): NextResponse {
  return NextResponse.json(
    { error: message, code },
    { status: status ?? ERROR_STATUS[code] ?? 400, headers: BASE_HEADERS },
  );
}

/** Wraps a JSON REST handler so AppErrors return exact HTTP statuses without leaking stack traces. */
export async function apiHandler(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code);
    }
    reportError(err, { where: "api_v1" });
    return NextResponse.json(
      { error: "Something went wrong. Please try again.", code: "internal_error" },
      { status: 500, headers: BASE_HEADERS },
    );
  }
}

/** Reads either JSON body or multipart/form-data into a FormData object so existing src/lib/* validators work identically. */
export async function readBodyAsFormData(req: NextRequest): Promise<FormData> {
  const ct = (req.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("multipart/form-data") || ct.includes("application/x-www-form-urlencoded")) {
    return req.formData();
  }
  const fd = new FormData();
  const body = await req.json().catch(() => ({}));
  if (body && typeof body === "object") {
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null) fd.append(key, String(item));
        }
      } else if (typeof value === "boolean") {
        fd.set(key, value ? "true" : "false");
      } else {
        fd.set(key, String(value));
      }
    }
  }
  return fd;
}
