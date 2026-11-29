import { apiRequest, getClientApiBaseUrl } from "./client";
import { templatesApi } from "./templates";
import { IssuanceJob, IssuanceJobStatus, CreateJobPayload, PaginatedResponse } from "@/types";

function normalizeJob(raw: any): IssuanceJob {
  const s = (raw?.status || "queued").toLowerCase();
  const normalizedStatus: IssuanceJobStatus =
    s === "processing" || s === "starting"
      ? "running"
      : s === "completed_with_errors" || s === "partially_failed"
      ? "partial"
      : (s as IssuanceJobStatus);

  return {
    ...raw,
    status: normalizedStatus,
    priority: raw.priority || "normal",
    zip_url: raw.zip_info?.status === "ready" ? issuanceApi.getDownloadUrl(raw.id) : undefined,
  };
}

export const issuanceApi = {
  list: async (params?: { page?: number; limit?: number; status?: string }) => {
    const clean: Record<string, string> = {};
    if (params) {
      if (params.page) clean.page = String(params.page);
      if (params.limit) clean.limit = String(params.limit);
      if (params.status && params.status !== "all") clean.status = params.status;
    }
    const qs = new URLSearchParams(clean).toString();
    const res = await apiRequest<PaginatedResponse<any>>(
      `/api/v1/issuance-jobs${qs ? `?${qs}` : ""}`
    );
    const items = (res?.items || (Array.isArray(res) ? res : [])).map(normalizeJob);
    return { ...res, items } as PaginatedResponse<IssuanceJob>;
  },

  get: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/issuance-jobs/${encodeURIComponent(id)}`);
    return normalizeJob(raw);
  },

  create: async (payload: CreateJobPayload & { template_version_id?: string }) => {
    let versionId = payload.template_version_id;
    if (!versionId && payload.template_id) {
      const tmpl = await templatesApi.get(payload.template_id);
      versionId = tmpl.current_version_id;
    }
    if (!payload.import_id || !versionId) {
      throw new Error("Both an imported recipient dataset and a published template version are required.");
    }
    const raw = await apiRequest<any>("/api/v1/issuance-jobs", {
      method: "POST",
      body: JSON.stringify({
        import_id: payload.import_id,
        template_version_id: versionId,
        name: payload.name?.trim() || undefined,
        send_email: Boolean(payload.send_email),
        priority: payload.priority || "normal",
      }),
    });
    return normalizeJob(raw);
  },

  retry: (id: string) =>
    apiRequest<IssuanceJob>(`/api/v1/issuance-jobs/${encodeURIComponent(id)}/retry-failed`, {
      method: "POST",
    }),

  retryFailed: (id: string) => issuanceApi.retry(id),

  pause: (id: string) =>
    apiRequest<IssuanceJob>(`/api/v1/issuance-jobs/${encodeURIComponent(id)}/pause`, {
      method: "POST",
    }),

  resume: (id: string) =>
    apiRequest<IssuanceJob>(`/api/v1/issuance-jobs/${encodeURIComponent(id)}/resume`, {
      method: "POST",
    }),

  cancel: (id: string) =>
    apiRequest<IssuanceJob>(`/api/v1/issuance-jobs/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
    }),

  getProgress: (id: string) =>
    apiRequest<{ progress: number; completed: number; failed?: number; total: number; status: IssuanceJobStatus }>(
      `/api/v1/issuance-jobs/${encodeURIComponent(id)}/progress`
    ),

  requestZip: (id: string) =>
    apiRequest(`/api/v1/issuance-jobs/${encodeURIComponent(id)}/zip`, {
      method: "POST",
    }),

  getZipStatus: (id: string) =>
    apiRequest(`/api/v1/issuance-jobs/${encodeURIComponent(id)}/zip`),

  getDownloadUrl: (id: string) =>
    `${getClientApiBaseUrl()}/api/v1/issuance-jobs/${encodeURIComponent(id)}/zip/download`,

  getZipUrl: (id: string) => issuanceApi.getDownloadUrl(id),
};
