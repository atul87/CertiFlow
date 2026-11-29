import { apiRequest } from "./client";
import { Subscription, UsageMeters, UsageMeter, Invoice, PlanPricing } from "@/types";

export const billingApi = {
  getSubscription: async (): Promise<Subscription> => {
    const raw = await apiRequest<any>("/api/v1/subscription");
    const planObj = raw?.plan || {};
    const interval: "month" | "year" = raw?.billing_interval === "yearly" ? "year" : "month";
    return {
      id: raw.id,
      plan_id: raw.plan_id,
      plan_name: planObj.name || raw.plan_id,
      status: raw.status,
      current_period_start: raw.current_period_start,
      current_period_end: raw.current_period_end,
      cancel_at_period_end: Boolean(raw.cancel_at_period_end),
      amount: interval === "year" ? (planObj.price_yearly ?? 0) : (planObj.price_monthly ?? 0),
      currency: planObj.currency || "INR",
      interval,
      seats: planObj.entitlements?.max_members ?? 1,
      trial_end: raw.trial_ends_at || raw.trial_end,
    };
  },

  getUsage: async (): Promise<UsageMeters & { meters: UsageMeter[] }> => {
    const raw = await apiRequest<any>("/api/v1/billing/usage");
    const m = raw?.metrics || {};
    const certs = m.certificates_generated || { used: 0, limit: 100, usage_percentage: 0 };
    const emails = m.emails_sent || { used: 0, limit: 100, usage_percentage: 0 };
    const storageBytes = m.storage_bytes || { used: 0, limit: 1073741824, usage_percentage: 0 };
    const apiReqs = m.api_requests || { used: 0, limit: -1, usage_percentage: 0 };

    const storageUsedMb = Math.round(((storageBytes.used || 0) / (1024 * 1024)) * 10) / 10;
    const storageLimitMb = storageBytes.limit > 0 ? Math.round(storageBytes.limit / (1024 * 1024)) : -1;
    const safePct = (item: any) =>
      item?.limit !== undefined && item.limit < 0 ? 0 : (item?.usage_percentage || 0);

    const meters: UsageMeter[] = [
      { id: "certificates", label: "Certificates Issued", used: certs.used || 0, limit: certs.limit ?? 100, unit: "certs" },
      { id: "emails", label: "Emails Dispatched", used: emails.used || 0, limit: emails.limit ?? 100, unit: "emails" },
      { id: "storage", label: "Cloud Storage", used: storageUsedMb, limit: storageLimitMb, unit: "MB" },
      { id: "api", label: "API Requests", used: apiReqs.used || 0, limit: apiReqs.limit ?? -1, unit: "calls" },
    ];

    return {
      plan: raw?.plan_id || "free",
      period: raw?.period || "",
      certificates: { used: certs.used || 0, limit: certs.limit ?? 100, percent: safePct(certs) },
      emails: { used: emails.used || 0, limit: emails.limit ?? 100, percent: safePct(emails) },
      storage_mb: { used: storageUsedMb, limit: storageLimitMb, percent: safePct(storageBytes) },
      api_requests: { used: apiReqs.used || 0, limit: apiReqs.limit ?? -1, percent: safePct(apiReqs) },
      meters,
    };
  },

  listInvoices: async (): Promise<Invoice[]> => {
    const res = await apiRequest<any>("/api/v1/billing/invoices");
    const items = res?.items || (Array.isArray(res) ? res : []);
    return items.map((inv: any) => ({
      ...inv,
      pdf_url: inv.invoice_pdf_url || inv.pdf_url,
      issued_at: inv.created_at,
    }));
  },

  getInvoices: async (): Promise<Invoice[]> => billingApi.listInvoices(),

  listPlans: async (): Promise<PlanPricing[]> => {
    const res = await apiRequest<any>("/api/v1/plans");
    const items = res?.items || (Array.isArray(res) ? res : []);
    return items.map((p: any) => ({
      id: p.plan_id,
      name: p.name,
      description: p.description,
      monthly_price: p.price_monthly ?? 0,
      yearly_price: p.price_yearly ?? 0,
      certificate_quota: p.entitlements?.max_certificates_monthly ?? 100,
      features: p.features || [],
      is_popular: p.plan_id === "pro",
    }));
  },

  createCheckoutSession: (payload: {
    plan_id: string;
    interval?: "month" | "year";
    billing_interval?: "monthly" | "yearly";
    success_url?: string;
    cancel_url?: string;
  }) =>
    apiRequest<{ checkout_url: string; session_id: string; provider: string; plan_id: string }>(
      "/api/v1/subscription/checkout",
      {
        method: "POST",
        body: JSON.stringify({
          plan_id: payload.plan_id,
          billing_interval: payload.billing_interval || (payload.interval === "year" ? "yearly" : "monthly"),
          success_url: payload.success_url,
          cancel_url: payload.cancel_url,
        }),
      }
    ),

  updateSubscription: (payload: { plan_id: string; interval: "month" | "year" }) =>
    billingApi.createCheckoutSession(payload),

  cancelSubscription: (immediate = false, reason?: string) =>
    apiRequest<Subscription>("/api/v1/subscription/cancel", {
      method: "POST",
      body: JSON.stringify({ immediate, reason }),
    }),

  resumeSubscription: () =>
    apiRequest<{ message: string; status: string; cancel_at_period_end: boolean }>(
      "/api/v1/subscription/resume",
      { method: "POST" }
    ),

  getCostEstimate: () => apiRequest<Record<string, any>>("/api/v1/billing/cost-estimate"),
};
