"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FolderKanban,
  Plus,
  Search,
  RefreshCw,
  ArrowRight,
  Layers,
  Award,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { tokenStorage } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/date";
import type { Template, IssuanceJob } from "@/types";

export default function ProjectsPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [jobs, setJobs] = useState<IssuanceJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "published" | "draft" | "archived">("all");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    if (tokenStorage.isDemoMode()) {
      setTemplates([]);
      setJobs([]);
      setLoading(false);
      return;
    }

    try {
      const [tRes, jRes] = await Promise.allSettled([
        api.templates.list({ limit: 50 }),
        api.issuance.list({ limit: 50 }),
      ]);
      if (tRes.status === "fulfilled") {
        setTemplates((tRes.value as any)?.items || []);
      } else {
        setTemplates([]);
        setErrorMsg("Unable to load projects from the server.");
      }
      if (jRes.status === "fulfilled") {
        setJobs((jRes.value as any)?.items || []);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load workspace projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = {
    all: templates.length,
    published: templates.filter((t) => t.status === "published").length,
    draft: templates.filter((t) => t.status === "draft").length,
    archived: templates.filter((t) => t.status === "archived").length,
  };

  const filtered = templates.filter((t) => {
    if (filter !== "all" && t.status !== filter) return false;
    if (
      search &&
      !t.name.toLowerCase().includes(search.toLowerCase()) &&
      !(t.description || "").toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setCreateErr(null);
    try {
      const created = await api.templates.create({
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        orientation: "landscape",
      });
      setShowCreate(false);
      setNewName("");
      setNewDesc("");
      router.push(`/app/projects/${created.id}`);
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : "Failed to create project.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-screen-2xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--color-text)] tracking-tight">
            Projects
          </h1>
          <p className="text-[14px] text-[var(--color-text-secondary)] mt-0.5">
            End-to-end certificate issuance pipelines linking template design, recipient imports, and batch runs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            New Project
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={load} className="text-[12px] font-semibold hover:underline">Retry</button>
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-gray-100/80 p-1 rounded-xl w-fit flex-wrap">
          {(["all", "published", "draft", "archived"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold capitalize transition-all flex items-center gap-1.5 ${
                filter === tab
                  ? "bg-white text-[var(--color-text)] shadow-xs"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
              }`}
            >
              <span>{tab}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${filter === tab ? "bg-[var(--color-primary)] text-white" : "bg-gray-200 text-gray-600"}`}>
                {counts[tab]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects…"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--color-border)] bg-white text-[13px] focus:outline-none focus:border-[var(--color-primary)]"
          />
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-2xl border border-[var(--color-border)] bg-white animate-pulse p-5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[var(--color-border)] p-12 text-center space-y-3">
          <FolderKanban className="w-9 h-9 text-gray-300 mx-auto" />
          <h3 className="text-[16px] font-bold text-[var(--color-text)]">
            {search || filter !== "all" ? "No matching projects" : "No projects yet"}
          </h3>
          <p className="text-[13px] text-[var(--color-text-secondary)] max-w-md mx-auto">
            Create a project to design a certificate template, import recipients, map variables, and issue certificates in batches.
          </p>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Create Project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((tmpl) => {
            const projectJobs = jobs.filter((j) => j.template_id === tmpl.id);
            const totalIssued = projectJobs.reduce((sum, j) => sum + (j.completed || 0), 0);
            const isPublished = tmpl.status === "published";
            return (
              <div
                key={tmpl.id}
                className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 capitalize ${
                        isPublished
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : tmpl.status === "archived"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-gray-100 text-gray-700 border-gray-200"
                      }`}
                    >
                      {isPublished ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {tmpl.status}
                    </span>
                  </div>

                  <Link href={`/app/projects/${tmpl.id}`} className="block group">
                    <h2 className="text-[15px] font-bold text-[var(--color-text)] group-hover:text-[var(--color-primary)] transition-colors truncate">
                      {tmpl.name}
                    </h2>
                    <p className="text-[12px] text-[var(--color-text-secondary)] line-clamp-2 mt-0.5">
                      {tmpl.description || "Certificate pipeline with visual layout and CSV variable mapping."}
                    </p>
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--color-border)] text-[11px] text-[var(--color-text-tertiary)]">
                  <div className="flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-gray-400" />
                    <span>{tmpl.variable_tags?.length || 0} fields</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-gray-400" />
                    <span>{totalIssued} issued</span>
                  </div>
                  <div className="text-right" suppressHydrationWarning>
                    {formatRelativeTime(tmpl.updated_at)}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1 justify-center" asChild>
                    <Link href={`/app/projects/${tmpl.id}/editor`}>Open Designer</Link>
                  </Button>
                  <Button size="sm" className="flex-1 justify-center gap-1" asChild>
                    <Link href={`/app/projects/${tmpl.id}`}>
                      Pipeline <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreate(false);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-[var(--color-border)] p-6 space-y-4">
            <h2 className="text-[17px] font-bold text-[var(--color-text)]">Create New Project</h2>
            {createErr && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12px] text-red-700">
                {createErr}
              </div>
            )}
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1">
                  Project / Program Name <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Cloud Engineering Cohort 2026"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border)] text-[14px] focus:outline-none focus:border-[var(--color-primary)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Completion certificate for graduates"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border)] text-[13px] focus:outline-none focus:border-[var(--color-primary)] resize-none"
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-[var(--color-border)] text-[13px] font-semibold text-[var(--color-text-secondary)]"
                >
                  Cancel
                </button>
                <Button type="submit" loading={creating} className="flex-1 justify-center">
                  Create Project
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
