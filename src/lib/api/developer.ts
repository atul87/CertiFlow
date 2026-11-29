import { apiRequest } from "./client";
import { ApiKey, Webhook, WebhookLog, ServiceAccount } from "@/types";

export const developerApi = {
  // API Keys
  listApiKeys: async (): Promise<ApiKey[]> => {
    const res = await apiRequest<any>("/api/v1/api-keys");
    const items = res?.items || (Array.isArray(res) ? res : []);
    return items.map((k: any) => {
      const prefix = k.prefix || k.key_prefix || "ck_live_";
      return {
        ...k,
        key_prefix: prefix,
        last_four: k.last_four || prefix.slice(-4),
      };
    });
  },

  createApiKey: async (payload: { name: string; scopes: string[] }): Promise<ApiKey & { key: string }> => {
    const k = await apiRequest<any>("/api/v1/api-keys", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const prefix = k.prefix || k.key_prefix || "ck_live_";
    return {
      ...k,
      key_prefix: prefix,
      last_four: k.last_four || (k.key ? k.key.slice(-4) : prefix.slice(-4)),
    };
  },

  revokeApiKey: (id: string) =>
    apiRequest(`/api/v1/api-keys/${encodeURIComponent(id)}/revoke`, { method: "POST" }),

  deleteApiKey: (id: string) =>
    apiRequest(`/api/v1/api-keys/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Webhooks
  listWebhooks: async (): Promise<Webhook[]> => {
    const res = await apiRequest<any>("/api/v1/webhooks");
    const items = res?.items || (Array.isArray(res) ? res : []);
    return items.map((w: any) => ({
      ...w,
      name: w.name || w.description || w.url,
      status: w.status === "disabled" ? "inactive" : w.status,
      secret_prefix: w.secret_prefix || "whsec_",
      success_rate: typeof w.delivery_count === "number" ? (w.delivery_count > 0 ? w.success_rate : 0) : (w.success_rate ?? 0),
    }));
  },

  createWebhook: async (payload: { name?: string; url: string; events: string[]; description?: string }) => {
    const w = await apiRequest<any>("/api/v1/webhooks", {
      method: "POST",
      body: JSON.stringify({
        url: payload.url,
        events: payload.events,
        description: payload.description || payload.name,
      }),
    });
    return {
      ...w,
      name: w.description || payload.name || w.url,
      status: w.status === "disabled" ? "inactive" : w.status,
      secret_prefix: "whsec_",
      success_rate: 100,
    } as Webhook & { secret: string };
  },

  updateWebhook: (id: string, payload: Partial<Webhook> & { description?: string }) =>
    apiRequest<Webhook>(`/api/v1/webhooks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        url: payload.url,
        events: payload.events,
        status: payload.status === "inactive" ? "disabled" : payload.status,
        description: payload.description || payload.name,
      }),
    }),

  deleteWebhook: (id: string) =>
    apiRequest(`/api/v1/webhooks/${encodeURIComponent(id)}`, { method: "DELETE" }),

  testWebhook: (id: string) =>
    apiRequest<{ success: boolean; delivery_id: string; http_status?: number; message: string }>(
      `/api/v1/webhooks/${encodeURIComponent(id)}/test`,
      { method: "POST" }
    ),

  rotateWebhookSecret: (id: string) =>
    apiRequest<Webhook & { secret: string }>(`/api/v1/webhooks/${encodeURIComponent(id)}/rotate-secret`, {
      method: "POST",
    }),

  listWebhookLogs: async (webhookId: string): Promise<WebhookLog[]> => {
    const res = await apiRequest<any>(`/api/v1/webhooks/${encodeURIComponent(webhookId)}/deliveries`);
    const items = res?.items || (Array.isArray(res) ? res : []);
    return items.map((d: any) => ({
      id: d.id,
      webhook_id: d.webhook_endpoint_id || webhookId,
      event: d.event_type,
      status_code: d.http_status,
      duration_ms: d.response_time_ms,
      delivered_at: d.delivered_at || d.created_at,
      attempts: d.attempt || 1,
      success: d.status === "delivered",
    }));
  },

  retryWebhookDelivery: (deliveryId: string) =>
    apiRequest(`/api/v1/webhook-deliveries/${encodeURIComponent(deliveryId)}/retry`, {
      method: "POST",
    }),

  // Service Accounts
  listServiceAccounts: () => apiRequest<ServiceAccount[]>("/api/v1/service-accounts"),

  createServiceAccount: (payload: { name: string; description?: string }) =>
    apiRequest<ServiceAccount>("/api/v1/service-accounts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteServiceAccount: (id: string) =>
    apiRequest(`/api/v1/service-accounts/${encodeURIComponent(id)}`, { method: "DELETE" }),

  getApiUsage: () =>
    apiRequest<{
      period: string;
      total_requests: number;
      successful_2xx: number;
      client_errors_4xx: number;
      server_errors_5xx: number;
      rate_limited_429: number;
      average_latency_ms: number;
      by_key: Array<Record<string, any>>;
      by_endpoint: Array<Record<string, any>>;
    }>("/api/v1/api-usage"),
};
