import { apiRequest } from "./client";
import { ImportRecord, ImportRow, PaginatedResponse } from "@/types";

function normalizeImport(raw: any): ImportRecord {
  return {
    ...raw,
    original_filename: raw.original_filename || raw.filename || "import.csv",
    column_headers: raw.column_headers || raw.columns || [],
  };
}

export const importsApi = {
  list: async (params?: { page?: number; limit?: number; template_id?: string }) => {
    const clean: Record<string, string> = {};
    if (params) {
      if (params.page) clean.page = String(params.page);
      if (params.limit) clean.limit = String(params.limit);
      if (params.template_id) clean.template_id = params.template_id;
    }
    const qs = new URLSearchParams(clean).toString();
    const res = await apiRequest<PaginatedResponse<any>>(`/api/v1/imports${qs ? `?${qs}` : ""}`);
    const items = (res?.items || (Array.isArray(res) ? res : [])).map(normalizeImport);
    return { ...res, items } as PaginatedResponse<ImportRecord>;
  },

  get: async (id: string) => {
    const raw = await apiRequest<any>(`/api/v1/imports/${encodeURIComponent(id)}`);
    return normalizeImport(raw);
  },

  upload: async (file: File, templateId: string, templateVersionId?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("template_id", templateId);
    if (templateVersionId) {
      formData.append("template_version_id", templateVersionId);
    }
    const raw = await apiRequest<any>("/api/v1/imports", {
      method: "POST",
      body: formData,
    });
    return normalizeImport(raw);
  },

  getMapping: (id: string) =>
    apiRequest<{ mappings: Array<{ source_column?: string; target_field: string; target_label?: string; confidence?: number; required?: boolean }> }>(
      `/api/v1/imports/${encodeURIComponent(id)}/mapping`
    ),

  saveMapping: async (id: string, mapping: Record<string, string>, saveAsProfile = false) => {
    const mappings = Object.entries(mapping)
      .filter(([, sourceCol]) => Boolean(sourceCol))
      .map(([target_field, source_column]) => ({
        source_column,
        target_field,
        required: target_field === "recipient_name" || target_field === "email",
      }));

    const raw = await apiRequest<any>(`/api/v1/imports/${encodeURIComponent(id)}/mapping`, {
      method: "POST",
      body: JSON.stringify({ mappings, save_as_profile: saveAsProfile }),
    });
    return normalizeImport(raw);
  },

  mapColumns: (id: string, mapping: Record<string, string>) =>
    importsApi.saveMapping(id, mapping),

  validate: async (id: string) => {
    const imp = await apiRequest<any>(`/api/v1/imports/${encodeURIComponent(id)}/validate`, {
      method: "POST",
    });
    const errorsRes = await apiRequest<any>(`/api/v1/imports/${encodeURIComponent(id)}/errors?limit=50`).catch(() => ({ items: [] }));
    const errItems: Array<{ row: number; field: string; message: string }> = [];
    for (const row of errorsRes?.items || []) {
      for (const e of row.errors || []) {
        errItems.push({
          row: row.row_number,
          field: e.field || "unknown",
          message: e.message || "Validation error",
        });
      }
    }
    return {
      valid_rows: imp.valid_rows ?? 0,
      invalid_rows: imp.invalid_rows ?? 0,
      errors: errItems,
    };
  },

  getErrors: (id: string, params?: { page?: number; limit?: number }) => {
    const qs = params ? new URLSearchParams(params as any).toString() : "";
    return apiRequest<any>(`/api/v1/imports/${encodeURIComponent(id)}/errors${qs ? `?${qs}` : ""}`);
  },

  getRows: (id: string, params?: { page?: number; limit?: number; status?: string }) => {
    const qs = params ? new URLSearchParams(params as any).toString() : "";
    return apiRequest<PaginatedResponse<ImportRow>>(`/api/v1/imports/${encodeURIComponent(id)}/rows${qs ? `?${qs}` : ""}`);
  },

  confirm: (id: string) => importsApi.get(id),
};
