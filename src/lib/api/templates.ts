import { apiRequest } from "./client";
import { Template, TemplateStatus, TemplateVersion, PaginatedResponse } from "@/types";

function normalizeTemplate(raw: any): Template {
  const ver = raw?.current_version;
  const isPublished = ver?.status === "published" || Boolean(raw?.published_version_id);
  const status: TemplateStatus =
    raw.status === "archived"
      ? "archived"
      : isPublished
      ? "published"
      : raw.status === "published"
      ? "published"
      : "draft";

  return {
    id: raw.id,
    name: raw.name,
    description: raw.description || "",
    status,
    thumbnail_url: raw.thumbnail_url,
    background_url: raw.background_url,
    width_mm: raw.width_mm || (ver?.orientation === "portrait" ? 210 : 297),
    height_mm: raw.height_mm || (ver?.orientation === "portrait" ? 297 : 210),
    orientation: ver?.orientation || raw.orientation || "landscape",
    current_version_id: raw.current_version_id || ver?.id || "",
    version_number: ver?.version || raw.version_number || 1,
    variable_tags: (ver?.fields || []).map((f: any) => f.key) || raw.variable_tags || [],
    created_at: raw.created_at,
    updated_at: raw.updated_at,
    published_at: ver?.status === "published" ? ver.updated_at : raw.published_at,
  };
}

export const templatesApi = {
  list: async (params?: { page?: number; limit?: number; status?: string; search?: string }) => {
    const clean: Record<string, string> = {};
    let filterPublishedClient = false;
    if (params) {
      if (params.page) clean.page = String(params.page);
      if (params.limit) clean.limit = String(params.limit);
      if (params.search) clean.search = params.search;
      if (params.status === "published") {
        clean.status = "active";
        filterPublishedClient = true;
      } else if (params.status === "archived") {
        clean.status = "archived";
      } else if (params.status && params.status !== "all") {
        clean.status = "active";
      }
    }
    const qs = new URLSearchParams(clean).toString();
    const res = await apiRequest<PaginatedResponse<any>>(`/api/v1/templates${qs ? `?${qs}` : ""}`);
    let items = (res?.items || (Array.isArray(res) ? res : [])).map(normalizeTemplate);
    if (filterPublishedClient) {
      const publishedOnly = items.filter((t) => t.status === "published");
      if (publishedOnly.length > 0) {
        items = publishedOnly;
      }
    }
    return { ...res, items } as PaginatedResponse<Template>;
  },

  get: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/templates/${encodeURIComponent(id)}`);
    return normalizeTemplate(raw);
  },

  create: async (payload: {
    name: string;
    description?: string;
    width_mm?: number;
    height_mm?: number;
    orientation?: "landscape" | "portrait";
    canvas_json?: any;
  }) => {
    const raw = await apiRequest<any>("/api/v1/templates", {
      method: "POST",
      body: JSON.stringify({
        name: payload.name,
        description: payload.description || "",
      }),
    });
    return normalizeTemplate(raw);
  },

  update: async (id: string, payload: Partial<Template>) => {
    const raw = await apiRequest<any>(`/api/v1/templates/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: payload.name,
        description: payload.description,
      }),
    });
    return normalizeTemplate(raw);
  },

  archive: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/templates/${encodeURIComponent(id)}/archive`, {
      method: "POST",
    });
    return normalizeTemplate(raw);
  },

  delete: (id: string) => templatesApi.archive(id),

  publish: async (id: string) => {
    const res = await apiRequest<any>(`/api/v1/templates/${encodeURIComponent(id)}/publish`, {
      method: "POST",
    });
    const detail = await templatesApi.get(id).catch(() => null);
    return detail || normalizeTemplate(res);
  },

  duplicate: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/templates/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    });
    return normalizeTemplate(raw);
  },

  createVersion: (id: string, payload: { orientation?: string; width?: number; height?: number; elements?: any[] }) =>
    apiRequest<TemplateVersion>(`/api/v1/templates/${encodeURIComponent(id)}/versions`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateVersion: (templateId: string, versionId: string, payload: { width?: number; height?: number; orientation?: string; elements?: any[] }) =>
    apiRequest<TemplateVersion>(
      `/api/v1/templates/${encodeURIComponent(templateId)}/versions/${encodeURIComponent(versionId)}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    ),

  listVersions: (id: string) =>
    apiRequest<TemplateVersion[]>(`/api/v1/templates/${encodeURIComponent(id)}/versions`),

  preview: (id: string, sampleData?: Record<string, string>) =>
    apiRequest<{ preview_url: string; width: number; height: number; format: string }>(
      `/api/v1/templates/${encodeURIComponent(id)}/preview`,
      {
        method: "POST",
        body: JSON.stringify({ sample_data: sampleData || {} }),
      }
    ),
};
