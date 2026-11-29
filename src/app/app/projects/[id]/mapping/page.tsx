"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { matchColumnsToTags } from "@/lib/field-matcher";
import type { Template, ImportRecord } from "@/types";

export default function ProjectMappingPage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [template, setTemplate] = useState<Template | null>(null);
  const [imports, setImports] = useState<ImportRecord[]>([]);
  const [selectedImportId, setSelectedImportId] = useState<string>("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.templates.get(projectId), api.imports.list({ limit: 20 })])
      .then(([t, impRes]) => {
        setTemplate(t);
        const list = impRes?.items || [];
        setImports(list);
        if (list[0]?.id) setSelectedImportId(list[0].id);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load template and imports.");
      });
  }, [projectId]);

  const activeImport = imports.find((i) => i.id === selectedImportId);
  const targetFields = template?.variable_tags?.length
    ? template.variable_tags
    : ["recipient_name", "recipient_email", "program_name", "issue_date"];

  useEffect(() => {
    if (!activeImport) return;
    const headers = activeImport.column_headers || [];
    const fields = template?.variable_tags?.length
      ? template.variable_tags
      : ["recipient_name", "recipient_email", "program_name", "issue_date"];
    const tagged = fields.map((f) => {
      const upper = f.replace(/^\{\{|\}\}$/g, "").toUpperCase();
      if (upper === "RECIPIENT_NAME" || upper === "NAME") return "{{NAME}}";
      if (upper === "PROGRAM_NAME" || upper === "COURSE" || upper === "COURSE_NAME") return "{{COURSE}}";
      if (upper === "ISSUE_DATE" || upper === "DATE") return "{{DATE}}";
      if (upper === "RECIPIENT_EMAIL" || upper === "EMAIL") return "{{EMAIL}}";
      return `{{${upper}}}`;
    });
    const matchedResults = matchColumnsToTags(headers, tagged);
    const nextMap: Record<string, string> = {};
    fields.forEach((field, idx) => {
      const res = matchedResults[tagged[idx]];
      if (res?.matchedHeader && res.matchedHeader !== "AUTO_GENERATED_HASH") {
        nextMap[field] = res.matchedHeader;
      }
    });
    setMapping(nextMap);
  }, [activeImport, template]);

  const handleSaveMapping = async () => {
    if (!selectedImportId) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await api.imports.saveMapping(selectedImportId, mapping);
      await api.imports.validate(selectedImportId);
      setStatusMsg("Mapping saved and import validated.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save column mapping.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-screen-xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href={`/app/projects/${projectId}`}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Project
        </Link>
        <Button size="sm" asChild>
          <Link href={`/app/projects/${projectId}/preview`}>
            Continue to Preview
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-[22px] font-bold text-[var(--color-text)]">
          Column Mapping {template ? `— ${template.name}` : ""}
        </h1>
        <p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">
          Map uploaded CSV headers to the template&apos;s dynamic variable fields.
        </p>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {imports.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[var(--color-border)] p-10 text-center space-y-3">
          <FileSpreadsheet className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-[14px] font-semibold text-[var(--color-text)]">No recipient datasets uploaded yet</p>
          <Button asChild size="sm">
            <Link href={`/app/projects/${projectId}/data`}>Upload CSV First</Link>
          </Button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 space-y-5">
          <div>
            <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">
              Select Dataset
            </label>
            <select
              value={selectedImportId}
              onChange={(e) => setSelectedImportId(e.target.value)}
              className="w-full max-w-md px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[13px] bg-white"
            >
              {imports.map((imp) => (
                <option key={imp.id} value={imp.id}>
                  {imp.original_filename} ({imp.valid_rows || imp.total_rows} rows)
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-[var(--color-border)] border rounded-xl border-[var(--color-border)]">
            {targetFields.map((field) => (
              <div key={field} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[13px] font-bold text-indigo-700">{`{{${field}}}`}</span>
                  <p className="text-[11px] text-[var(--color-text-tertiary)]">Template dynamic field</p>
                </div>
                <select
                  value={mapping[field] || ""}
                  onChange={(e) => setMapping((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="sm:w-64 px-3 py-2 rounded-lg border border-[var(--color-border)] text-[13px] bg-white"
                >
                  <option value="">-- Unmapped --</option>
                  {(activeImport?.column_headers || []).map((col) => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSaveMapping} loading={saving}>
              Save Mapping & Validate
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
