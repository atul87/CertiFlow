import { apiRequest } from "./client";

export const systemApi = {
  health: () => apiRequest<{ status: string; dependencies?: Record<string, string>; version?: string }>("/api/v1/health/ready"),

  workerStatus: () => apiRequest<Record<string, any>>("/api/v1/analytics/queue"),

  getActivity: (params?: { page?: number; limit?: number; action?: string; resource_type?: string }) => {
    const qs = params ? new URLSearchParams(params as any).toString() : "";
    return apiRequest<{ items: any[]; total: number }>(`/api/v1/activity${qs ? `?${qs}` : ""}`);
  },
};
