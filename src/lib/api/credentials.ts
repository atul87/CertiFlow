import { apiRequest } from "./client";
import { DigitalCredential, Achievement, IssuerProfile, SigningKey, PaginatedResponse } from "@/types";

export const credentialsApi = {
  list: (params?: { page?: number; limit?: number; status?: string }) => {
    const clean: Record<string, string> = {};
    if (params) {
      if (params.limit) clean.limit = String(params.limit);
      if (params.page) clean.skip = String((params.page - 1) * (params.limit || 50));
      if (params.status) clean.status = params.status;
    }
    const qs = new URLSearchParams(clean).toString();
    return apiRequest<PaginatedResponse<DigitalCredential>>(
      `/api/v1/credentials${qs ? `?${qs}` : ""}`
    );
  },

  get: (id: string) =>
    apiRequest<DigitalCredential>(`/api/v1/credentials/${encodeURIComponent(id)}`),

  create: (payload: {
    recipient_name?: string;
    recipient_email?: string;
    achievement_id?: string;
    certificate_id: string;
    expires_at?: string;
  }) =>
    apiRequest<DigitalCredential>("/api/v1/credentials", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  revoke: (id: string, reason: string) =>
    apiRequest<DigitalCredential>(`/api/v1/credentials/${encodeURIComponent(id)}/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason: reason.trim().length >= 3 ? reason.trim() : "Administrative revocation" }),
    }),

  restore: (id: string) =>
    apiRequest<DigitalCredential>(`/api/v1/credentials/${encodeURIComponent(id)}/restore`, {
      method: "POST",
    }),

  suspend: (id: string, reason: string) =>
    apiRequest<DigitalCredential>(`/api/v1/credentials/${encodeURIComponent(id)}/suspend`, {
      method: "POST",
      body: JSON.stringify({ reason: reason.trim().length >= 3 ? reason.trim() : "Suspended by administrator" }),
    }),

  listAchievements: () => apiRequest<{ items: Achievement[]; total: number }>("/api/v1/achievements"),

  createAchievement: (payload: Partial<Achievement>) =>
    apiRequest<Achievement>("/api/v1/achievements", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateAchievement: (id: string, payload: Partial<Achievement>) =>
    apiRequest<Achievement>(`/api/v1/achievements/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteAchievement: (id: string) =>
    apiRequest(`/api/v1/achievements/${encodeURIComponent(id)}`, { method: "DELETE" }),

  getIssuerProfile: async (): Promise<IssuerProfile> => {
    const raw = await apiRequest<any>("/api/v1/issuers/profile");
    return {
      ...raw,
      display_name: raw.display_name || raw.name,
      did: raw.did || raw.issuer_url || raw.issuer_id,
      contact_email: raw.contact_email || raw.email,
      logo_url: raw.logo_url || raw.logo,
    };
  },

  updateIssuerProfile: (payload: Partial<IssuerProfile>) =>
    apiRequest<IssuerProfile>("/api/v1/issuers/profile", {
      method: "PUT",
      body: JSON.stringify({
        name: payload.name || payload.display_name,
        description: payload.description,
        website: payload.website,
        email: payload.contact_email || (payload as any).email,
        logo: payload.logo_url || (payload as any).logo,
      }),
    }),

  getKeys: () => apiRequest<SigningKey[]>("/api/v1/issuers/keys"),

  rotateKey: () =>
    apiRequest<SigningKey>("/api/v1/issuers/keys/rotate", {
      method: "POST",
    }),
};
