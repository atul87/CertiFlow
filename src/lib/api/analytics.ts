import { apiRequest } from "./client";
import { DashboardStats, TimeSeriesPoint, AnalyticsSummary } from "@/types";

const RANGE_TO_PRESET: Record<string, string> = {
  "7d": "last_7_days",
  "30d": "last_30_days",
  "90d": "last_90_days",
  "12m": "this_year",
};

export const analyticsApi = {
  getOverview: async (dateRange = "last_30_days"): Promise<DashboardStats & Record<string, any>> => {
    const raw = await apiRequest<any>(`/api/v1/analytics/dashboard?date_range=${encodeURIComponent(dateRange)}`);
    const kpis = raw?.kpis || {};
    const certVal = kpis.certificates_issued?.value ?? 0;
    const changePct = kpis.certificates_issued?.change_percentage ?? 0;
    return {
      ...raw,
      total_certificates: certVal,
      certificates_this_month: certVal,
      certificates_change_pct: changePct,
      total_credentials: kpis.active_certificates?.value ?? certVal,
      verification_scans: kpis.verifications_total?.value ?? kpis.verifications_successful?.value ?? 0,
      verification_rate: 100,
      emails_sent: kpis.emails_sent?.value ?? 0,
      email_delivery_rate: kpis.delivery_rate?.value ?? 0,
      quota_used_pct: 0,
      quota_remaining: 0,
      storage_mb: 0,
    };
  },

  getTrend: async (range: "7d" | "30d" | "90d" | "12m" = "30d"): Promise<TimeSeriesPoint[]> => {
    const preset = RANGE_TO_PRESET[range] || "last_30_days";
    const raw = await apiRequest<any>(`/api/v1/analytics/dashboard?date_range=${encodeURIComponent(preset)}`);
    const trend = raw?.issuance_trend;
    const labels: string[] = trend?.labels || [];
    const values: number[] = trend?.datasets?.[0]?.values || [];
    return labels.map((date, idx) => ({ date, value: Number(values[idx] || 0) }));
  },

  getSummary: async (period = "30d"): Promise<AnalyticsSummary> => {
    const preset = RANGE_TO_PRESET[period] || period;
    const [dash, certStats] = await Promise.all([
      apiRequest<any>(`/api/v1/analytics/dashboard?date_range=${encodeURIComponent(preset)}`),
      apiRequest<any>(`/api/v1/analytics/certificates?date_range=${encodeURIComponent(preset)}`).catch(() => null),
    ]);
    const labels: string[] = dash?.issuance_trend?.labels || [];
    const values: number[] = dash?.issuance_trend?.datasets?.[0]?.values || [];
    return {
      period,
      total_issued: dash?.kpis?.certificates_issued?.value ?? 0,
      total_verified: dash?.kpis?.verifications_successful?.value ?? 0,
      total_emails: dash?.kpis?.emails_sent?.value ?? 0,
      trends: labels.map((date, idx) => ({ date, value: Number(values[idx] || 0) })),
      top_templates: (certStats?.by_template || []).map((t: any) => ({
        template_id: t.template_id || t.id || "",
        template_name: t.name || t.template_name || "Template",
        count: t.count || 0,
      })),
    };
  },

  getCertificateStats: (dateRange = "last_30_days") =>
    apiRequest<Record<string, any>>(`/api/v1/analytics/certificates?date_range=${encodeURIComponent(dateRange)}`),

  getIssuanceStats: (dateRange = "last_30_days") =>
    apiRequest<Record<string, any>>(`/api/v1/analytics/issuance?date_range=${encodeURIComponent(dateRange)}`),

  getEmailStats: (dateRange = "last_30_days") =>
    apiRequest<Record<string, any>>(`/api/v1/analytics/emails?date_range=${encodeURIComponent(dateRange)}`),

  getVerificationStats: (dateRange = "last_30_days") =>
    apiRequest<Record<string, any>>(`/api/v1/analytics/verification?date_range=${encodeURIComponent(dateRange)}`),

  getUsageStats: () => apiRequest<Record<string, any>>("/api/v1/analytics/usage"),

  getTemplatesStats: () => apiRequest<Record<string, any>>("/api/v1/analytics/templates"),

  getStorageStats: () => apiRequest<Record<string, any>>("/api/v1/analytics/storage"),
};
