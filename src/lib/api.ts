import axios from "axios";
import type { PipelineEvent, QueryContext, SummaryPayload, Defect, EligibleVehicleGroup, VehicleAvailability, DefectMessage, CallLog, ApiKeyStatus } from "./types";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"
});

api.interceptors.request.use((config) => {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== "undefined" && error?.response?.status === 401) {
      window.location.href = "/";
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
  return api.post(`/query/sessions/${sessionId}/messages`, { content, documentId, context });
};

export const getDocumentCost = (docId: string) => api.get(`/cost/document/${docId}`);
export const getDailyCost = () => api.get("/cost/daily");

export const getEligibleDefectDocuments = () =>
  api.get<EligibleVehicleGroup[]>("/defects/eligible-documents");

/** "Can't find your vehicle?" — is this make/model/year certified, waiting, or missing? */
export const checkVehicleAvailability = (make: string, model: string, year: string) =>
  api.get<VehicleAvailability>("/defects/availability", { params: { make, model, year } });

export const getAnalyticsOverview = () => api.get("/analytics/overview");

export const listDefects = () => api.get("/defects");
export const getDefects = listDefects;
export const getDefect = (id: string) => api.get(`/defects/${id}`);
export const createDefect = (documentId: string, reportedDefect: string, purchaseDate?: string, currentMileage?: number) =>
  api.post("/defects", { documentId, reportedDefect, purchaseDate, currentMileage });
export const addDefectMessage = (id: string, content: string) => api.post(`/defects/${id}/messages`, { content });
export const sendDefectMessage = addDefectMessage;

export const listVapiAgents = () => api.get("/vapi-agents");
export const getVapiAgentPrompt = (key: string) => api.get(`/vapi-agents/${key}/prompt`);
export const updateVapiAgentPrompt = (key: string, prompt: string) =>
  api.patch(`/vapi-agents/${key}/prompt`, { prompt });
// Served by the backend rather than the frontend's own env, so a key saved in
// Settings > API Keys applies without redeploying the frontend.
export const getVapiPublicConfig = () => api.get<{ publicKey: string }>("/vapi-agents/public-config");

export const listApiKeys = () => api.get<ApiKeyStatus[]>("/app-settings/api-keys");
export const saveApiKey = (key: string, value: string) =>
  api.put<ApiKeyStatus>(`/app-settings/api-keys/${key}`, { value });
export const clearApiKey = (key: string) => api.delete<ApiKeyStatus>(`/app-settings/api-keys/${key}`);
export const testApiKey = (key: string, value?: string) =>
  api.post<{ ok: boolean; message: string }>(`/app-settings/api-keys/${key}/test`, { value });

export const startCallLog = (vapiCallId: string, agentKey: string, agentName?: string) =>
  api.post<CallLog>("/calls", { vapiCallId, agentKey, agentName });
export const listCallLogs = () => api.get<CallLog[]>("/calls");
export const getCallLog = (id: string) => api.get<CallLog>(`/calls/${id}`);

export default api;

/** "Delete" for admins and reviewers: hides the document everywhere, keeps history. */
export const archiveDocument = (docId: string, reason?: string) =>
  api.post(`/review/${docId}/archive`, { reason });

/** Admin only: bring an archived document back. */
export const restoreDocument = (docId: string) => api.post(`/review/${docId}/restore`);
