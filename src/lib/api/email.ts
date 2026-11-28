import { apiRequest } from "./client";
import { EmailDelivery, EmailTemplate, SuppressionEntry, PaginatedResponse } from "@/types";

export const emailApi = {
  listDeliveries: (params?: { page?: number; limit?: number; status?: string }) => {
    const clean: Record<string, string> = {};
    if (params) {
      if (params.page) clean.page = String(params.page);
      if (params.limit) clean.limit = String(params.limit);
      if (params.status && params.status !== "all") clean.status = params.status;
    }
    const qs = new URLSearchParams(clean).toString();
    return apiRequest<PaginatedResponse<EmailDelivery>>(
      `/api/v1/email-deliveries${qs ? `?${qs}` : ""}`
    );
  },

  listTemplates: async (): Promise<EmailTemplate[]> => {
    const res = await apiRequest<any>("/api/v1/email/templates");
    return res?.items || (Array.isArray(res) ? res : []);
  },

  getTemplate: (id: string) =>
    apiRequest<EmailTemplate>(`/api/v1/email/templates/${encodeURIComponent(id)}`),

  createTemplate: (payload: {
    name: string;
    subject: string;
    html_body: string;
    text_body?: string;
  }) =>
    apiRequest<EmailTemplate>("/api/v1/email/templates", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateTemplate: (id: string, payload: Partial<EmailTemplate>) =>
    apiRequest<EmailTemplate>(`/api/v1/email/templates/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteTemplate: (id: string) =>
    apiRequest(`/api/v1/email/templates/${encodeURIComponent(id)}`, { method: "DELETE" }),

  sendBatch: (payload: {
    certificate_ids: string[];
    template_id?: string;
    delivery_mode?: "link" | "attachment" | "both";
  }) =>
    apiRequest("/api/v1/email-jobs", {
      method: "POST",
      body: JSON.stringify({
        certificate_ids: payload.certificate_ids,
        template_id: payload.template_id,
        delivery_mode: payload.delivery_mode || "link",
      }),
    }),

  getSettings: () => apiRequest<Record<string, any>>("/api/v1/email/settings"),

  updateSettings: (payload: Record<string, any>) =>
    apiRequest<Record<string, any>>("/api/v1/email/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  sendTestEmail: (payload: { recipient_email: string; template_id?: string }) =>
    apiRequest("/api/v1/email/test", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listSuppressions: async (): Promise<SuppressionEntry[]> => {
    const res = await apiRequest<any>("/api/v1/email/suppressions");
    return res?.items || (Array.isArray(res) ? res : []);
  },

  addSuppression: (email: string, reason = "manual") =>
    apiRequest<SuppressionEntry>("/api/v1/email/suppressions", {
      method: "POST",
      body: JSON.stringify({ email, reason }),
    }),

  removeSuppression: (email: string) =>
    apiRequest(`/api/v1/email/suppressions/${encodeURIComponent(email)}`, { method: "DELETE" }),

  retryDelivery: (id: string) =>
    apiRequest(`/api/v1/email-deliveries/${encodeURIComponent(id)}/retry`, { method: "POST" }),
};
