import type { Page, Warranty, Vehicle, VehicleFields, VehicleWarranties, LibraryRow, KindRequest, UploadRequest, UploadSuccess, ReviewChecklist, Report, CheckRequest, Ticket, TicketStatus, EligibleWarranty } from "./warranty";
import axios, { type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import type { PipelineEvent, QueryContext, SummaryPayload, Defect, EligibleVehicleGroup, VehicleAvailability, DefectMessage, ApiKeyStatus } from "./types";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"
});

// ── Tab-switch cache ────────────────────────────────────────────────────────
// GET responses are kept in memory, so going back to a tab shows its data at
// once while a fresh copy loads quietly in the background for the next visit.
// - A browser refresh empties it (memory only).
// - Any successful change (POST/PATCH/PUT/DELETE: upload, approve, archive…)
//   empties it, so your own actions always show up straight away.
// - Polling callers pass { fresh: true } to always hit the network.
declare module "axios" {
  interface AxiosRequestConfig {
    /** Skip the tab-switch cache and always ask the server. */
    fresh?: boolean;
  }
}
const CACHE_MAX_AGE_MS = 5 * 60_000; // never show anything older than this
const REVALIDATE_AFTER_MS = 5_000; // refresh in the background when older than this
const NEVER_CACHE = [/^\/auth\//, /\/events$/, /\/file$/, /\/pdf-url$/, /^\/app-settings\//, /^\/defects\//];
const cache = new Map<string, { at: number; res: AxiosResponse }>();
const inflight = new Map<string, Promise<AxiosResponse>>();
const network = axios.getAdapter(axios.defaults.adapter);

export function clearApiCache() {
  cache.clear();
  inflight.clear();
}

function cacheKey(config: InternalAxiosRequestConfig) {
  const auth = String(config.headers?.Authorization || "").slice(-16); // per user
  return `${auth}|${config.url}|${JSON.stringify(config.params || {})}`;
}

function fetchAndStore(key: string, config: InternalAxiosRequestConfig) {
  const running = inflight.get(key);
  if (running) return running;
  const p = network(config)
    .then((res) => {
      // A write or an explicit refresh may have invalidated this request in flight.
      if (inflight.get(key) === p) cache.set(key, { at: Date.now(), res });
      return res;
    })
    .finally(() => { if (inflight.get(key) === p) inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

api.defaults.adapter = async (config) => {
  const method = (config.method || "get").toLowerCase();
  if (method !== "get") {
    const res = await network(config);
    clearApiCache();
    return res;
  }
  const url = config.url || "";
  if (config.responseType === "arraybuffer" || NEVER_CACHE.some((r) => r.test(url))) {
    return network(config);
  }
  const key = cacheKey(config);
  if (config.fresh) {
    cache.delete(key);
    inflight.delete(key);
  }
  const hit = cache.get(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < CACHE_MAX_AGE_MS) {
    if (age > REVALIDATE_AFTER_MS) fetchAndStore(key, config).catch(() => {
      if (cache.get(key) === hit) cache.delete(key);
    });
    return { ...hit.res, config };
  }
  return fetchAndStore(key, config);
};

// ── Warm connection ─────────────────────────────────────────────────────────
// The API is in the US; opening a new secure connection costs ~1 s from India.
// Browsers drop idle connections after a few minutes, which made the first
// click after a pause feel slow. While the tab is visible we send a tiny
// request if nothing else has gone out for a while, and right away when the
// user comes back to the tab.
let lastRequestAt = Date.now();
const WARM_EVERY_MS = 90_000;
function keepWarm(minIdleMs: number) {
  if (typeof window === "undefined" || document.visibilityState !== "visible") return;
  if (!localStorage.getItem("token") || Date.now() - lastRequestAt < minIdleMs) return;
  api.get("/auth/me", { fresh: true }).catch(() => undefined);
}
if (typeof window !== "undefined") {
  setInterval(() => keepWarm(WARM_EVERY_MS - 5_000), WARM_EVERY_MS);
  document.addEventListener("visibilitychange", () => keepWarm(20_000));
  window.addEventListener("focus", () => keepWarm(20_000));
}

api.interceptors.request.use((config) => {
  lastRequestAt = Date.now();
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== "undefined" && error?.response?.status === 401 && error.config?.url !== "/auth/login") {
      // Ignore a late 401 from an earlier session. Login errors belong to the form.
      const token = localStorage.getItem("token");
      if (token && error.config?.headers?.Authorization === `Bearer ${token}`) {
        clearApiCache();
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.replace("/");
      }
    }
    return Promise.reject(error);
  }
);

export const getDocumentEvents = (docId: string) =>
  api.get<PipelineEvent[]>(`/documents/${docId}/events`);

export const getDocumentSummary = (docId: string) =>
  api.get<SummaryPayload>(`/documents/${docId}/summary`);

export const certifyDocument = (docId: string) =>
  api.post(`/review/${docId}/admin-approve`, { comment: "Certified via UI" });

export const patchReviewMetadata = (docId: string, data: Record<string, unknown>) =>
  api.patch(`/review/${docId}/metadata`, data);

export const raiseQuery = (payload: {
  documentId?: string;
  sessionId?: string;
  question?: string;
  answerSnapshot?: string;
}) => api.post("/support/tickets", payload);

export const createChatSession = (documentFilename: string) =>
  api.post("/query/sessions", { title: documentFilename });

export const getChatSession = (sessionId: string) =>
  api.get(`/query/sessions/${sessionId}`);

export const sendChatMessage = (
  sessionId: string,
  content: string,
  documentId: string,
  context?: QueryContext | Record<string, unknown>
) => {
  if (!documentId?.trim()) return Promise.reject(new Error("Choose a warranty first"));
  return api.post(`/query/sessions/${sessionId}/messages`, { content, documentId, context }, { timeout: 150_000 });
};

export const getDocumentCost = (docId: string) => api.get(`/cost/document/${docId}`);
export const getDailyCost = () => api.get("/cost/daily");

export const getEligibleDefectDocuments = () =>
  api.get<EligibleVehicleGroup[]>("/defects/eligible-documents", { timeout: 30_000 });

/** "Can't find your vehicle?" — is this make/model/year certified, waiting, or missing? */
export const checkVehicleAvailability = (make: string, model: string, year: string) =>
  api.get<VehicleAvailability>("/defects/availability", { timeout: 30_000, params: { make, model, year } });

export const getAnalyticsOverview = (fresh = false) => api.get("/analytics/overview", { fresh });

export const listDefects = (fresh = false) => api.get<Defect[]>("/defects", { fresh });
export const getDefects = listDefects;
export const getDefect = (id: string) => api.get<Defect>(`/defects/${id}`, { timeout: 30_000 });
export const createDefect = (documentId: string, reportedDefect: string, purchaseDate?: string, currentMileage?: number) =>
  // Allow for the API’s 120-second answer limit plus transfer time.
  api.post("/defects", { documentId, reportedDefect, purchaseDate, currentMileage }, { timeout: 150_000 });
export const addDefectMessage = (id: string, content: string) => api.post<DefectMessage>(`/defects/${id}/messages`, { content }, { timeout: 150_000 });
export const sendDefectMessage = addDefectMessage;

export const listApiKeys = () => api.get<ApiKeyStatus[]>("/app-settings/api-keys", { timeout: 30_000 });
export const saveApiKey = (key: string, value: string) =>
  api.put<ApiKeyStatus>(`/app-settings/api-keys/${key}`, { value });
export const clearApiKey = (key: string) => api.delete<ApiKeyStatus>(`/app-settings/api-keys/${key}`);
export const testApiKey = (key: string, value?: string) =>
  api.post<{ ok: boolean; message: string }>(`/app-settings/api-keys/${key}/test`, { value });

export default api;

/** "Delete" for admins and reviewers: hides the document everywhere, keeps history. */
export const archiveDocument = (docId: string, reason?: string) =>
  api.post(`/review/${docId}/archive`, { reason });

/** Admin only: bring an archived document back. */
export const restoreDocument = (docId: string) => api.post(`/review/${docId}/restore`);

export const apiMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (message) return Array.isArray(message) ? message.join(" ") : String(message);
    if (!error.response) return "We couldn't reach the service. Please check your connection and try again.";
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
};
const read = async <T,>(url: string, params?: Record<string, unknown>) =>
  (await api.get<T>(url, { params, fresh: true, timeout: 30000 })).data;
async function readPages<T>(url: string, params: Record<string, unknown> = {}) {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const result = await read<Page<T>>(url, { ...params, page, limit: 100 });
    rows.push(...result.data);
    if (!result.data.length || rows.length >= result.total) return rows;
  }
}
export interface QueueRow extends Partial<Omit<Warranty, "ownerConfirmedKind">> {
  documentId: string;
  finalStatus: Warranty["reviewStatus"];
  ownerConfirmedKind: boolean;
  usableByOwner: boolean;
  vinFoundButRegular: boolean;
}
export type Choices = Array<
  Pick<EligibleWarranty, "make" | "model" | "year" | "yearTo" | "years"> & { vehicles: Omit<EligibleWarranty, "make" | "model" | "year">[] }
>;
const key = encodeURIComponent;
export function inServiceApiError(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) return "";
  const message = apiMessage(error);
  return /in[- ]?service[ -]?date/i.test(message) ? message : "";
}
export const warrantiesApi = {
  vehicles: async () => (await read<Vehicle[]>("/vehicles")).map((v) => ({
    ...v,
    purchaseDate: v.purchaseDate?.slice(0, 10),
    inServiceDate: v.inServiceDate?.slice(0, 10) ?? null,
  })),
  coverage: (id: string) => read<VehicleWarranties>("/vehicles/" + key(id) + "/warranties"),
  async saveVehicle(id: string | undefined, fields: Partial<VehicleFields>) {
    return (
      id ? await api.patch<Vehicle>("/vehicles/" + key(id), fields) : await api.post<Vehicle>("/vehicles", fields)
    ).data;
  },
  deleteVehicle: (id: string) => api.delete("/vehicles/" + key(id)),
  documents: (repository?: string) => readPages<Warranty>("/documents", { repository }),
  document: (id: string) => read<Warranty>("/documents/" + key(id)),
  library: () => readPages<LibraryRow>("/documents/library"),
  libraryPage: (q: string, assetType: string, page: number, limit = 6) =>
    read<Page<LibraryRow>>("/documents/library", {
      q: q || undefined,
      assetType: assetType || undefined,
      page,
      limit,
    }),
  pins: () => read<LibraryRow[]>("/documents/pins"),
  pin: (id: string, remove: boolean) =>
    api.request({ url: "/documents/" + key(id) + "/pin", method: remove ? "DELETE" : "POST" }),
  async upload(input: UploadRequest) {
    const body = new FormData();
    for (const [name, value] of Object.entries(input))
      if (value != null && value !== "") body.append(name, value instanceof File ? value : String(value));
    return (await api.post<UploadSuccess>("/documents/upload", body, { timeout: 180000 })).data;
  },
  async kind(id: string, input: KindRequest) {
    return (
      await api.post<Warranty | { documentId: string; warrantyKind: string; message: string }>(
        "/documents/" + key(id) + "/warranty-kind",
        input,
      )
    ).data;
  },
  queue: () => read<QueueRow[]>("/review/pending"),
  reject: (id: string, reason: string) => api.post("/review/" + key(id) + "/reject", { reason }),
  approve: (id: string, checklist: ReviewChecklist) =>
    api.post("/review/" + key(id) + "/reviewer-approve", { checklist }),
  reports: () => read<Report[]>("/defects"),
  report: (id: string) => read<Report>("/defects/" + key(id)),
  eligible: () => read<Choices>("/defects/eligible-documents"),
  check: async (body: CheckRequest) => (await api.post<Report>("/defects", body, { timeout: 150000 })).data,
  tickets: (status: TicketStatus | "", page: number, limit: number) =>
    read<Page<Ticket>>("/support/tickets", { status: status || undefined, page, limit }),
  updateTicket: (id: string, status: TicketStatus) => api.patch("/support/tickets/" + key(id), { status }),
  async contact(note: string, documentId?: string) {
    try {
      await api.post("/support/tickets", { note, documentId: documentId || undefined });
    } catch (e) {
      if (!documentId || !axios.isAxiosError(e) || e.response?.status !== 404) throw e;
      await api.post("/support/tickets", { note });
    }
  },
};
