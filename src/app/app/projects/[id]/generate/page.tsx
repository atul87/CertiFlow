"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Zap, CheckCircle2, Loader2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Template, ImportRecord, IssuanceJob } from "@/types";

export default function ProjectGeneratePage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [template, setTemplate] = useState<Template | null>(null);
  const [imports, setImports] = useState<ImportRecord[]>([]);
  const [selectedImportId, setSelectedImportId] = useState("");
  const [batchName, setBatchName] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [activeJob, setActiveJob] = useState<IssuanceJob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.templates.get(projectId), api.imports.list({ limit: 20 })])
      .then(([t, impRes]) => {
        setTemplate(t);
        setBatchName(`${t.name} Batch`);
        const ready = (impRes?.items || []).filter(
          (i: ImportRecord) => i.status === "ready" || i.status === "confirmed" || i.status === "validated"
        );
        setImports(ready);
        if (ready[0]?.id) setSelectedImportId(ready[0].id);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Failed to initialize generation step.");
      });
  }, [projectId]);

  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status === "completed" || activeJob.status === "failed" || activeJob.status === "cancelled") {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await api.issuance.get(activeJob.id);
        setActiveJob(updated);
      } catch {
        // Keep polling on transient error
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [activeJob]);

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!template || !selectedImportId) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (template.status === "draft") {
        await api.templates.publish(template.id);
      }
      const created = await api.issuance.create({
        template_id: template.id,
        import_id: selectedImportId,
        name: batchName.trim() || `${template.name} Batch`,
        send_email: sendEmail,
      });
      setActiveJob(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to launch batch issuance.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-screen-lg mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href={`/app/projects/${projectId}`}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Project
        </Link>
        <Button variant="outline" size="sm" asChild>
          <Link href="/app/issuance">All Issuance Jobs</Link>
        </Button>
      </div>

      <div>
        <h1 className="text-[22px] font-bold text-[var(--color-text)]">
          Generate Certificates {template ? `— ${template.name}` : ""}
        </h1>
        <p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">
          Launch an asynchronous batch issuance job using this template and a validated recipient import.
        </p>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700">
          {errorMsg}
        </div>
      )}

      {!activeJob ? (
        <form onSubmit={handleLaunch} className="bg-white rounded-2xl border border-[var(--color-border)] p-6 space-y-5">
          <div>
            <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">Batch Name</label>
            <input
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px]"
              required
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">
              Validated Recipient Import
            </label>
            {imports.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-[13px] text-amber-800 flex items-center justify-between">
                <span>No validated recipient imports available yet.</span>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/app/projects/${projectId}/data`}>Upload CSV</Link>
                </Button>
              </div>
            ) : (
              <select
                value={selectedImportId}
                onChange={(e) => setSelectedImportId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px] bg-white"
              >
                {imports.map((imp) => (
                  <option key={imp.id} value={imp.id}>
                    {imp.original_filename} ({imp.valid_rows || imp.total_rows} valid recipients)
                  </option>
                ))}
              </select>
            )}
          </div>

          <label className="flex items-center gap-2 text-[13px] text-[var(--color-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="rounded border-gray-300"
            />
            <span>Automatically email certificates to recipients upon completion</span>
          </label>

          <Button type="submit" disabled={!selectedImportId || submitting} loading={submitting}>
            <Zap className="w-4 h-4 mr-1.5" />
            Launch Batch Issuance
          </Button>
        </form>
      ) : (
        <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {activeJob.status === "completed" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
              )}
              <div>
                <h3 className="text-[15px] font-bold text-[var(--color-text)]">
                  {activeJob.name || "Issuance Batch"}
                </h3>
                <p className="text-[12px] text-[var(--color-text-secondary)]">
                  Status: {activeJob.status} · {activeJob.completed}/{activeJob.total} generated
                </p>
              </div>
            </div>
            <span className="font-mono text-[14px] font-bold text-indigo-600">
              {Math.round(activeJob.progress || 0)}%
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${Math.min(100, activeJob.progress || 0)}%` }}
            />
          </div>

          {activeJob.status === "completed" && (
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild size="sm">
                <Link href="/app/certificates">View Issued Certificates</Link>
              </Button>
              {activeJob.zip_url && (
                <Button variant="outline" size="sm" asChild>
                  <a href={activeJob.zip_url} target="_blank" rel="noopener">
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download ZIP Archive
                  </a>
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
