"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Sliders,
  Eye,
  Zap,
  Edit3,
  Globe,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/date";
import type { Template, ImportRecord, IssuanceJob } from "@/types";

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [template, setTemplate] = useState<Template | null>(null);
  const [imports, setImports] = useState<ImportRecord[]>([]);
  const [jobs, setJobs] = useState<IssuanceJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [t, impRes, jobRes] = await Promise.all([
        api.templates.get(projectId),
        api.imports.list({ limit: 20 }),
        api.issuance.list({ limit: 20 }),
      ]);
      setTemplate(t);
      setImports(impRes?.items || []);
      setJobs(((jobRes?.items || []) as IssuanceJob[]).filter((j) => j.template_id === projectId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load project details.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (projectId) load();
  }, [projectId, load]);

  const handlePublish = async () => {
    if (!template) return;
    setPublishing(true);
    try {
      const updated = await api.templates.publish(template.id);
      setTemplate(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to publish template.");
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 max-w-screen-xl mx-auto">
        <div className="h-64 rounded-2xl bg-white border border-[var(--color-border)] animate-pulse" />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="p-8 max-w-screen-xl mx-auto text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
        <h2 className="text-[17px] font-bold">Project not found</h2>
        <p className="text-[13px] text-[var(--color-text-secondary)]">{errorMsg}</p>
        <Button asChild variant="outline">
          <Link href="/app/projects">Back to Projects</Link>
        </Button>
      </div>
    );
  }

  const readyImports = imports.filter((i) => i.status === "ready" || i.status === "confirmed" || i.status === "validated");
  const totalIssued = jobs.reduce((acc, j) => acc + (j.completed || 0), 0);

  const steps = [
    {
      num: "01",
      title: "Design Template",
      desc: "Customize typography, variables, and QR placement on the visual canvas.",
      href: `/app/projects/${projectId}/editor`,
      status: template.status === "published" ? "Published" : `Draft v${template.version_number}`,
      icon: Edit3,
      done: template.status === "published",
    },
    {
      num: "02",
      title: "Recipient Dataset",
      desc: "Upload a CSV/XLSX roster or select a confirmed import in this workspace.",
      href: `/app/projects/${projectId}/data`,
      status: readyImports.length > 0 ? `${readyImports.length} ready import(s)` : "No imports yet",
      icon: FileSpreadsheet,
      done: readyImports.length > 0,
    },
    {
      num: "03",
      title: "Column Mapping",
      desc: "Match spreadsheet columns to template placeholders and validate rows.",
      href: `/app/projects/${projectId}/mapping`,
      status: `${template.variable_tags?.length || 0} template variables`,
      icon: Sliders,
      done: readyImports.length > 0,
    },
    {
      num: "04",
      title: "Preview & Issue Batch",
      desc: "Inspect live rendered output and launch bulk issuance or download ZIPs.",
      href: `/app/projects/${projectId}/generate`,
      status: jobs.length > 0 ? `${totalIssued} certificates issued` : "Ready to launch",
      icon: Zap,
      done: jobs.length > 0,
    },
  ];

  return (
    <div className="p-6 lg:p-8 max-w-screen-xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href="/app/projects"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Projects
        </Link>
        <div className="flex items-center gap-2">
          {template.status === "draft" && (
            <Button variant="outline" size="sm" onClick={handlePublish} loading={publishing}>
              <Globe className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
              Publish Template
            </Button>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link href={`/app/projects/${projectId}/preview`}>
              <Eye className="w-3.5 h-3.5 mr-1.5" />
              Live Preview
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href={`/app/projects/${projectId}/editor`}>
              <Edit3 className="w-3.5 h-3.5 mr-1.5" />
              Open Visual Editor
            </Link>
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 space-y-2">
        <div className="flex items-center gap-2">
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 capitalize ${
              template.status === "published"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-gray-100 text-gray-700"
            }`}
          >
            {template.status === "published" ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
            {template.status}
          </span>
          <span className="text-[12px] text-[var(--color-text-tertiary)] font-mono">
            v{template.version_number}
          </span>
        </div>
        <h1 className="text-[24px] font-bold text-[var(--color-text)]">{template.name}</h1>
        <p className="text-[13px] text-[var(--color-text-secondary)]">
          {template.description || "Production certificate pipeline."}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {steps.map((s) => (
          <Link
            key={s.num}
            href={s.href}
            className="bg-white rounded-2xl border border-[var(--color-border)] hover:border-[var(--color-primary)] p-5 transition-all flex items-start gap-4 group"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.done ? "bg-emerald-50 text-emerald-600" : "bg-indigo-50 text-indigo-600"}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-[var(--color-text-tertiary)]">
                  Step {s.num}
                </span>
                <span className="text-[11px] font-semibold text-indigo-600">{s.status}</span>
              </div>
              <h2 className="text-[15px] font-bold text-[var(--color-text)] group-hover:text-[var(--color-primary)] mt-0.5">
                {s.title}
              </h2>
              <p className="text-[12px] text-[var(--color-text-secondary)] mt-1">{s.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      {jobs.length > 0 && (
        <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 space-y-3">
          <h3 className="text-[15px] font-bold text-[var(--color-text)]">Recent Batch Runs</h3>
          <div className="divide-y divide-[var(--color-border)]">
            {jobs.slice(0, 5).map((j) => (
              <div key={j.id} className="py-3 flex items-center justify-between text-[13px]">
                <div>
                  <p className="font-semibold text-[var(--color-text)]">
                    {j.name || `Batch #${j.id.slice(-6).toUpperCase()}`}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-tertiary)]" suppressHydrationWarning>
                    {formatRelativeTime(j.created_at)} · {j.completed}/{j.total} completed
                  </p>
                </div>
                <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                  {j.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
