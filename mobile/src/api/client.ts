import Constants from "expo-constants";
import { Platform } from "react-native";
import type {
  ApiBooking,
  ApiChatMessage,
  ApiJob,
  ApiNotification,
  ApiPublicProviderProfile,
  ApiUser,
  ApiWalletSummary,
  ApiWorkerBid,
  ApiWorkerProfile,
  BootstrapResponse,
  JobDetailResponse,
} from "@shared";

function resolveApiBase(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl && envUrl.trim()) return envUrl.replace(/\/+$/, "");

  const extraUrl = (Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined)?.apiBaseUrl;
  if (extraUrl && !extraUrl.includes("localhost")) return extraUrl.replace(/\/+$/, "");

  // In Android emulator, host machine localhost is 10.0.2.2; on physical phone, use Metro host LAN IP if available
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const lanHost = hostUri.split(":")[0];
    if (lanHost && lanHost !== "localhost" && lanHost !== "127.0.0.1") {
      return `http://${lanHost}:3000`;
    }
  }
  if (Platform.OS === "android") return "http://10.0.2.2:3000";
  return "http://localhost:3000";
}

export const API_BASE_URL = resolveApiBase();

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

let activeToken: string | null = null;
let onUnauthorizedCb: (() => void) | null = null;

export function setApiToken(token: string | null) {
  activeToken = token;
}

export function getApiToken(): string | null {
  return activeToken;
}

export function setOnUnauthorized(cb: (() => void) | null) {
  onUnauthorizedCb = cb;
}

export function fileUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function fileAuthHeaders(): Record<string, string> {
  return activeToken ? { Authorization: `Bearer ${activeToken}` } : {};
}

async function request<T>(
  path: string,
  opts: {
    method?: string;
    body?: unknown;
    formData?: FormData;
    skipAuthClear?: boolean;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }
  let body: BodyInit | undefined;
  if (opts.formData) {
    body = opts.formData;
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const timeoutMs = opts.timeoutMs ?? (opts.formData ? 25_000 : 10_000);
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timedOut = false;
  const timer = controller
    ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs)
    : null;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: opts.method ?? "GET",
      headers,
      body,
      signal: controller?.signal,
    });
  } catch {
    throw new ApiClientError(
      timedOut
        ? "Madadgaar server took too long to respond. Check your Wi-Fi or mobile data and try again."
        : "Could not connect to Madadgaar server. Check your internet connection and try again.",
      0,
      timedOut ? "timeout" : "network_error",
    );
  } finally {
    if (timer) clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && activeToken && !opts.skipAuthClear) {
      onUnauthorizedCb?.();
    }
    throw new ApiClientError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      data?.code,
    );
  }
  return data as T;
}

export const api = {
  // Bootstrap (10s cap handles Vercel/Supabase cold starts without aborting prematurely; UI hydrates cache in 0ms)
  bootstrap: () => request<BootstrapResponse>("/api/v1/bootstrap", { skipAuthClear: true, timeoutMs: 10_000 }),

  // Auth
  requestOtp: (phone: string, channel: "whatsapp" | "sms" = "whatsapp") =>
    request<{ phone: string; channel: string; devCode: string | null; message: string }>(
      "/api/v1/auth/request-otp",
      { method: "POST", body: { phone, channel } },
    ),
  verifyOtp: (payload: {
    phone: string;
    code: string;
    name?: string;
    role?: "customer" | "worker";
    categoryIds?: number[];
    areaIds?: number[];
    area?: string;
  }) =>
    request<{ token: string; user: ApiUser }>("/api/v1/auth/verify-otp", {
      method: "POST",
      body: payload,
    }),
  demoLogin: (phone: string) =>
    request<{ token: string; user: ApiUser }>("/api/v1/auth/demo", {
      method: "POST",
      body: { phone },
    }),
  me: () => request<{ user: ApiUser | null }>("/api/v1/auth/me", { skipAuthClear: true }),
  logout: () => request<{ ok: boolean }>("/api/v1/auth/me", { method: "DELETE", skipAuthClear: true }),

  // Jobs
  searchJobs: (params: { q?: string; category?: string; area?: string; listingType?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set("q", params.q);
    if (params.category && params.category !== "all") sp.set("category", params.category);
    if (params.area && params.area !== "all") sp.set("area", params.area);
    if (params.listingType && params.listingType !== "all") sp.set("listingType", params.listingType);
    if (params.limit) sp.set("limit", String(params.limit));
    if (params.offset) sp.set("offset", String(params.offset));
    const qs = sp.toString();
    return request<{ items: ApiJob[]; total: number; limit: number; offset: number; hasMore: boolean }>(
      `/api/v1/jobs${qs ? `?${qs}` : ""}`,
    );
  },
  myJobs: () => request<{ items: ApiJob[] }>("/api/v1/jobs/mine"),
  createJob: (formData: FormData) =>
    request<{ jobId: string; ok: boolean }>("/api/v1/jobs", { method: "POST", formData }),
  getJob: (jobId: string) => request<JobDetailResponse>(`/api/v1/jobs/${jobId}`),
  updateJob: (jobId: string, body: { title: string; description: string; budgetMin?: number | null; budgetMax?: number | null }) =>
    request<{ ok: boolean }>(`/api/v1/jobs/${jobId}`, { method: "PATCH", body }),
  cancelJob: (jobId: string) => request<{ ok: boolean }>(`/api/v1/jobs/${jobId}`, { method: "DELETE" }),
  sendInquiry: (jobId: string, body: { message: string; offerPrice?: number | null; phone?: string }) =>
    request<{ ok: boolean; message: string }>(`/api/v1/jobs/${jobId}/inquiries`, { method: "POST", body }),

  // Chat
  getMessages: (jobId: string, workerId?: string | null) =>
    request<{ messages: ApiChatMessage[] }>(
      `/api/v1/jobs/${jobId}/messages${workerId ? `?workerId=${encodeURIComponent(workerId)}` : ""}`,
    ),
  sendMessage: (jobId: string, message: string, workerId?: string | null) =>
    request<{ message: ApiChatMessage }>(`/api/v1/jobs/${jobId}/messages`, {
      method: "POST",
      body: { message, workerId: workerId ?? undefined },
    }),

  // Bids
  submitBid: (
    jobId: string,
    body: { amount: number; timingText: string; message: string; inclusions?: string; exclusions?: string },
  ) => request<{ ok: boolean }>(`/api/v1/jobs/${jobId}/bids`, { method: "POST", body }),
  withdrawBid: (bidId: string) => request<{ ok: boolean }>(`/api/v1/bids/${bidId}/withdraw`, { method: "POST" }),
  acceptBid: (bidId: string, exactAddress: string) =>
    request<{ ok: boolean; bookingId: string }>(`/api/v1/bids/${bidId}/accept`, {
      method: "POST",
      body: { exactAddress },
    }),

  // Bookings & Reviews
  myBookings: () => request<{ items: ApiBooking[] }>("/api/v1/bookings"),
  progressBooking: (bookingId: string, action: "start" | "request_completion" | "confirm" | "not_finished" | "cancel", code?: string) =>
    request<{ ok: boolean }>(`/api/v1/bookings/${bookingId}/progress`, {
      method: "POST",
      body: { action, code },
    }),
  disputeBooking: (bookingId: string, details: string) =>
    request<{ ok: boolean }>(`/api/v1/bookings/${bookingId}/dispute`, {
      method: "POST",
      body: { details },
    }),
  submitReview: (bookingId: string, stars: number, comment: string) =>
    request<{ ok: boolean }>(`/api/v1/bookings/${bookingId}/reviews`, {
      method: "POST",
      body: { stars, comment },
    }),

  // Provider Hub & Public Profile
  workerJobs: () => request<{ items: ApiJob[] }>("/api/v1/worker/jobs"),
  workerBids: () => request<{ items: ApiWorkerBid[] }>("/api/v1/worker/bids"),
  getWorkerProfile: () =>
    request<{ profile: ApiWorkerProfile | null; photoIds: string[] }>("/api/v1/worker/profile"),
  saveWorkerProfile: (body: {
    displayName: string;
    bio: string;
    experienceYears: number;
    categoryIds: number[];
    areaIds: number[];
    acceptingBids: boolean;
    pauseMode: "active" | "24h" | "72h" | "indefinite";
    hideAvatarPublicly: boolean;
  }) => request<{ ok: boolean }>("/api/v1/worker/profile", { method: "PUT", body }),
  uploadAvatar: (formData: FormData) =>
    request<{ ok: boolean }>("/api/v1/worker/avatar", { method: "POST", formData }),
  removeAvatar: () => request<{ ok: boolean }>("/api/v1/worker/avatar", { method: "DELETE" }),
  uploadWorkerPhoto: (formData: FormData) =>
    request<{ ok: boolean }>("/api/v1/worker/photos", { method: "POST", formData }),
  removeWorkerPhoto: (id: string) =>
    request<{ ok: boolean }>(`/api/v1/worker/photos/${id}`, { method: "DELETE" }),
  submitIdentity: (formData: FormData) =>
    request<{ ok: boolean; message: string }>("/api/v1/worker/identity", { method: "POST", formData }),
  getWallet: () => request<ApiWalletSummary>("/api/v1/worker/wallet"),
  getPublicProvider: (id: string) =>
    request<{ profile: ApiPublicProviderProfile }>(`/api/v1/providers/${id}`),

  // Notifications, Account, Reports & Push
  getNotifications: () => request<{ items: ApiNotification[]; unread: number }>("/api/v1/notifications"),
  markNotificationsRead: () => request<{ ok: boolean }>("/api/v1/notifications", { method: "POST" }),
  getAccount: () =>
    request<{ user: ApiUser; prefs: { in_app: boolean; whatsapp: boolean; push: boolean } }>("/api/v1/account"),
  updateAccount: (body: { displayName?: string; prefs?: { in_app?: boolean; whatsapp?: boolean; push?: boolean } }) =>
    request<{ ok: boolean; prefs: { in_app: boolean; whatsapp: boolean; push: boolean } }>("/api/v1/account", {
      method: "PATCH",
      body,
    }),
  submitAppeal: (message: string) =>
    request<{ ok: boolean; message: string }>("/api/v1/account/appeal", { method: "POST", body: { message } }),
  deleteAccount: (confirm: string) =>
    request<{ ok: boolean; message: string }>("/api/v1/account/delete", { method: "POST", body: { confirm } }),
  createReport: (body: { targetType: string; targetId: string; category: string; details?: string }) =>
    request<{ ok: boolean; message: string }>("/api/v1/reports", { method: "POST", body }),
  registerPushToken: (token: string, platform: "android" | "ios", deviceName?: string | null) =>
    request<{ ok: boolean }>("/api/v1/devices/push-token", {
      method: "POST",
      body: { token, platform, deviceName },
    }),
  unregisterPushToken: (token: string) =>
    request<{ ok: boolean }>("/api/v1/devices/push-token", { method: "DELETE", body: { token } }),

  // Admin
  adminOverview: () =>
    request<{
      reports: any[];
      appeals: any[];
      identity: any[];
      lowBids: any[];
      settings: any;
      history: any[];
    }>("/api/v1/admin"),
  adminAction: (payload: Record<string, unknown>) =>
    request<{ ok: boolean; message?: string; balance_pkr?: number }>("/api/v1/admin", {
      method: "POST",
      body: payload,
    }),
};
