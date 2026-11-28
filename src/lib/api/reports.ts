import { apiRequest, getClientApiBaseUrl } from "./client";
import { Report, ReportType, CreateReportPayload, PaginatedResponse } from "@/types";

const UI_TO_BACKEND_REPORT_TYPE: Record<ReportType, string> = {
  certificates: "certificate_report",
  emails: "email_report",
  verification: "verification_report",
  issuance: "summary_report",
  credentials: "certificate_report",
  analytics: "summary_report",
};

const BACKEND_TO_UI_REPORT_TYPE: Record<string, ReportType> = {
  certificate_report: "certificates",
  email_report: "emails",
  verification_report: "verification",
  activity_report: "analytics",
  summary_report: "analytics",
};

function normalizeReport(raw: any): Report {
  const uiType = BACKEND_TO_UI_REPORT_TYPE[raw.type] || (raw.type as ReportType) || "certificates";
  const statusMap: Record<string, Report["status"]> = {
    completed: "ready",
    ready: "ready",
    failed: "failed",
    cancelled: "failed",
    expired: "failed",
  };
  return {
    id: raw.id,
    name: raw.filters?.name || `${uiType.charAt(0).toUpperCase() + uiType.slice(1)} Report`,
    type: uiType,
    status: statusMap[raw.status] || "generating",
    format: raw.format || "csv",
    download_url: raw.download_url || (raw.status === "completed" ? reportsApi.getDownloadUrl(raw.id) : undefined),
    created_at: raw.created_at,
    generated_at: raw.completed_at || raw.generated_at,
    row_count: raw.row_count,
  };
}

export const reportsApi = {
  list: async (params?: { page?: number; limit?: number }) => {
    const qs = params ? new URLSearchParams(params as any).toString() : "";
    const res = await apiRequest<PaginatedResponse<any>>(`/api/v1/reports${qs ? `?${qs}` : ""}`);
    const items = (res?.items || (Array.isArray(res) ? res : [])).map(normalizeReport);
    return { ...res, items } as PaginatedResponse<Report>;
  },

  get: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/reports/${encodeURIComponent(id)}`);
    return normalizeReport(raw);
  },

  create: async (payload: CreateReportPayload) => {
    const backendType = UI_TO_BACKEND_REPORT_TYPE[payload.type] || "certificate_report";
    const raw = await apiRequest<any>("/api/v1/reports", {
      method: "POST",
      body: JSON.stringify({
        type: backendType,
        format: payload.format,
        date_range: "last_30_days",
        from_date: payload.date_from,
        to_date: payload.date_to,
        filters: payload.name ? { name: payload.name } : {},
      }),
    });
    return normalizeReport(raw);
  },

  delete: (id: string) =>
    apiRequest(`/api/v1/reports/${encodeURIComponent(id)}`, { method: "DELETE" }),

  getDownloadUrl: (id: string) => `${getClientApiBaseUrl()}/api/v1/reports/${encodeURIComponent(id)}/download`,
};
