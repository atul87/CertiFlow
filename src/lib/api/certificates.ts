import { apiRequest, getClientApiBaseUrl, getCsrfToken, orgStorage } from "./client";
import { Certificate, CertificateStatus, CertificateTimelineEvent, PaginatedResponse } from "@/types";

export function normalizeCertificate(c: any): Certificate {
  const rawStatus = (c?.status || "active").toLowerCase();
  const normalizedStatus: CertificateStatus =
    rawStatus === "generated" || rawStatus === "issued" ? "active" : (rawStatus as CertificateStatus);

  return {
    id: c.id,
    organization_id: c.organization_id,
    certificate_number: c.certificate_number,
    verification_code: c.verification_code,
    status: normalizedStatus,
    recipient_name: c.recipient_name || c.recipient?.name || c.data?.recipient_name || c.data?.name || "Recipient",
    recipient_email: c.recipient_email || c.recipient?.email || c.data?.recipient_email || c.data?.email || c.data?.EMAIL || "",
    program_name: c.program_name || c.data?.program_name || c.data?.course_name || c.data?.course || c.data?.COURSE || c.template_snapshot?.template_name || c.template_snapshot?.name || "",
    issue_date: c.issue_date || c.data?.issue_date || c.issued_at || c.created_at,
    expiry_date: c.expiry_date || c.expires_at,
    template_id: c.template_id,
    template_name: c.template_name || c.template_snapshot?.template_name || c.template_snapshot?.name,
    job_id: c.issuance_job_id || c.job_id,
    sha256_hash: c.sha256_hash || c.file?.sha256,
    pdf_url: `${getClientApiBaseUrl()}/api/v1/certificates/${c.id}/pdf`,
    issuer_name: c.issuer_name,
    metadata: c.metadata || c.data || {},
    revoked_at: c.revoked_at,
    revocation_reason: c.revocation_reason,
    created_at: c.created_at,
    updated_at: c.updated_at || c.created_at,
  };
}

export const certificatesApi = {
  list: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    template_id?: string;
    search?: string;
  }) => {
    const cleanParams: Record<string, string> = {};
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "" && v !== "all") {
          cleanParams[k] = String(v);
        }
      });
    }
    const qs = new URLSearchParams(cleanParams).toString();
    const res = await apiRequest<PaginatedResponse<any>>(
      `/api/v1/certificates${qs ? `?${qs}` : ""}`
    );
    const items = (res?.items || (Array.isArray(res) ? res : [])).map(normalizeCertificate);
    return {
      ...res,
      items,
    } as PaginatedResponse<Certificate>;
  },

  get: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/certificates/${encodeURIComponent(id)}`);
    return normalizeCertificate(raw);
  },

  revoke: async (id: string, reason: string) => {
    const raw = await apiRequest<any>(`/api/v1/certificates/${encodeURIComponent(id)}/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason: reason.trim().length >= 3 ? reason.trim() : "Administrative revocation" }),
    });
    return normalizeCertificate(raw);
  },

  restore: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/certificates/${encodeURIComponent(id)}/restore`, {
      method: "POST",
    });
    return normalizeCertificate(raw);
  },

  bulkRevoke: (certificateIds: string[], reason: string) =>
    apiRequest<{ revoked_count: number; failed_ids: string[]; message: string }>(
      "/api/v1/certificates/bulk-revoke",
      {
        method: "POST",
        body: JSON.stringify({ certificate_ids: certificateIds, reason }),
      }
    ),

  getTimeline: async (id: string) => {
    const res = await apiRequest<any>(`/api/v1/certificates/${encodeURIComponent(id)}/timeline`);
    return (res?.events || (Array.isArray(res) ? res : [])) as CertificateTimelineEvent[];
  },

  getIntegrity: (id: string) =>
    apiRequest<Record<string, any>>(`/api/v1/certificates/${encodeURIComponent(id)}/integrity`),

  getPdfUrl: (id: string) => `${getClientApiBaseUrl()}/api/v1/certificates/${encodeURIComponent(id)}/pdf`,

  downloadPdf: async (id: string, filename = `certificate-${id}.pdf`) => {
    const headers: Record<string, string> = {};
    const orgId = orgStorage.getOrgId();
    if (orgId) headers["X-Organization-Id"] = orgId;
    const csrf = getCsrfToken();
    if (csrf) headers["X-CSRF-Token"] = csrf;

    const resp = await fetch(certificatesApi.getPdfUrl(id), {
      credentials: "include",
      headers,
    });
    if (!resp.ok) {
      throw new Error(`Failed to download PDF (HTTP ${resp.status})`);
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  sendEmail: (id: string, payload?: { template_id?: string; delivery_mode?: "link" | "attachment" | "both"; recipient_email?: string }) =>
    apiRequest(`/api/v1/certificates/${encodeURIComponent(id)}/email`, {
      method: "POST",
      body: JSON.stringify(payload || { delivery_mode: "link" }),
    }),

  bulkEmail: (ids: string[], templateId?: string, deliveryMode: "link" | "attachment" | "both" = "link") =>
    apiRequest("/api/v1/email-jobs", {
      method: "POST",
      body: JSON.stringify({
        certificate_ids: ids,
        template_id: templateId,
        delivery_mode: deliveryMode,
      }),
    }),
};
