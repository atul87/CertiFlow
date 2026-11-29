"use client";

import { useState, useEffect } from "react";
import { Plus, RefreshCw, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  IssuanceJobCard,
  IssuanceFilters,
  IssuanceCreateModal,
  type IssuanceFilterTab,
} from "@/components/issuance";
import {
  useIssuanceJobs,
  useCreateIssuanceJob,
  usePauseIssuanceJob,
  useResumeIssuanceJob,
  useCancelIssuanceJob,
  useRetryIssuanceJob,
  useTemplates,
} from "@/lib/query";
import { api, tokenStorage } from "@/lib/api-client";
import type { IssuanceJob, Template, ImportRecord } from "@/types";

export default function IssuancePage() {
  const [tab, setTab] = useState<IssuanceFilterTab>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [initialTemplateId, setInitialTemplateId] = useState("");
  const [imports, setImports] = useState<ImportRecord[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const tmpl = sp.get("template");
      if (tmpl) {
        setInitialTemplateId(tmpl);
        setIsModalOpen(true);
      } else if (sp.get("create") === "1") {
        setIsModalOpen(true);
      }
    }
  }, []);

  useEffect(() => {
    if (tokenStorage.isDemoMode()) return;
    api.imports
      .list({ limit: 50 })
      .then((res) => setImports(res?.items || (Array.isArray(res) ? res : [])))
      .catch(() => setImports([]));
  }, []);

  // TanStack Query for live issuance jobs with polling
  const {
    data: jobsData,
    isLoading,
    isRefetching,
    refetch,
  } = useIssuanceJobs(
    { status: tab === "all" ? undefined : tab },
    {
      // Poll every 3 seconds if any job is currently queued or running
      refetchInterval: (query: any) => {
        const items: IssuanceJob[] =
          (query.state.data as any)?.items ||
          (Array.isArray(query.state.data) ? query.state.data : []);
        const hasActive = items.some((j) => j.status === "running" || j.status === "queued");
        return hasActive ? 3000 : false;
      },
    }
  );

  const { data: templatesData } = useTemplates({ status: "published" });

  const createJobMutation = useCreateIssuanceJob();
  const pauseJobMutation = usePauseIssuanceJob();
  const resumeJobMutation = useResumeIssuanceJob();
  const cancelJobMutation = useCancelIssuanceJob();
  const retryJobMutation = useRetryIssuanceJob();

  // Baseline fallback demo jobs if backend is offline
  const fallbackJobs: IssuanceJob[] = [
    {
      id: "job-001",
      organization_id: "org_default_01",
      name: "Q3 Full Stack Bootcamp Graduation",
      template_name: "Academic Honors Certificate",
      template_id: "tmpl-001",
      status: "completed",
      priority: "normal",
      total: 450,
      completed: 450,
      failed: 0,
      progress: 100,
      created_at: "2026-09-29T14:00:00.000Z",
      updated_at: "2026-09-29T15:00:00.000Z",
    },
    {
      id: "job-002",
      organization_id: "org_default_01",
      name: "Hackathon 2026 Winner Honors",
      template_name: "Winner Plaque Gold",
      template_id: "tmpl-002",
      status: "running",
      priority: "high",
      total: 120,
      completed: 84,
      failed: 0,
      progress: 70,
      estimated_remaining_seconds: 14,
      created_at: "2026-09-29T17:45:00.000Z",
      updated_at: "2026-09-29T17:50:00.000Z",
    },
    {
      id: "job-003",
      organization_id: "org_default_01",
      name: "Cloud Architect Certification",
      template_name: "AWS Certified Partner",
      template_id: "tmpl-003",
      status: "queued",
      priority: "normal",
      total: 800,
      completed: 0,
      failed: 0,
      progress: 0,
      created_at: "2026-09-29T17:55:00.000Z",
      updated_at: "2026-09-29T17:55:00.000Z",
    },
  ];

  const demoMode = tokenStorage.isDemoMode();
  const apiJobs: IssuanceJob[] =
    (jobsData as any)?.items || (Array.isArray(jobsData) ? jobsData : []);
  const jobs: IssuanceJob[] =
    apiJobs.length > 0 ? apiJobs : demoMode ? fallbackJobs : [];

  const filteredJobs = jobs.filter((j) => {
    if (tab === "all") return true;
    if (tab === "processing") return j.status === "running" || j.status === "queued";
    return j.status === tab;
  });

  const apiTemplates: Template[] =
    (templatesData as any)?.items || (Array.isArray(templatesData) ? templatesData : []);
  const templates: Template[] =
    apiTemplates.length > 0
      ? apiTemplates
      : demoMode
      ? [
          { id: "tmpl-001", name: "Academic Honors Certificate", status: "published" } as Template,
          { id: "tmpl-002", name: "Winner Plaque Gold", status: "published" } as Template,
          { id: "tmpl-003", name: "AWS Certified Partner", status: "published" } as Template,
        ]
      : [];

  const handleAction = async (action: string, id: string) => {
    setActionError(null);
    try {
      if (action === "pause") await pauseJobMutation.mutateAsync(id);
      else if (action === "resume") await resumeJobMutation.mutateAsync(id);
      else if (action === "cancel") await cancelJobMutation.mutateAsync(id);
      else if (action === "retry") await retryJobMutation.mutateAsync(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Failed to ${action} issuance job.`);
    }
  };

  const handleCreateJob = async (payload: {
    template_id: string;
    import_id?: string;
    name: string;
    send_email: boolean;
    priority: "normal" | "high";
  }) => {
    setActionError(null);
    try {
      await createJobMutation.mutateAsync(payload);
      setIsModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to start batch issuance job.");
    }
  };

  const counts: Partial<Record<IssuanceFilterTab, number>> = {
    all: jobs.length,
    processing: jobs.filter((j) => j.status === "running" || j.status === "queued").length,
    completed: jobs.filter((j) => j.status === "completed").length,
    failed: jobs.filter((j) => j.status === "failed").length,
    paused: jobs.filter((j) => j.status === "paused").length,
    cancelled: jobs.filter((j) => j.status === "cancelled").length,
  };

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-screen-xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--color-text)] tracking-tight">Issuance</h1>
          <p className="text-[14px] text-[var(--color-text-secondary)] mt-0.5">
            Monitor background certificate generation pipelines, queue states, and batch distributions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button onClick={() => setIsModalOpen(true)} className="flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            New Batch
          </Button>
        </div>
      </div>

      {/* Operational Filter Tabs */}
      {actionError && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700 flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} className="text-[12px] font-semibold hover:underline">Dismiss</button>
        </div>
      )}
      <IssuanceFilters currentTab={tab} onTabChange={setTab} counts={counts} />

      {/* Job Cards Stream */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-[var(--color-border)] p-6 animate-pulse space-y-3">
              <div className="h-4 bg-gray-100 rounded w-1/4" />
              <div className="h-3 bg-gray-100 rounded w-1/2" />
              <div className="h-2.5 bg-gray-100 rounded w-full" />
            </div>
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[var(--color-border)] p-12 text-center shadow-xs">
          <Layers className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="text-[15px] font-bold text-[var(--color-text)]">
            {tab === "all" ? "No issuance jobs yet" : `No ${tab} jobs found`}
          </h3>
          <p className="text-[13px] text-[var(--color-text-secondary)] mt-1 mb-5">
            There are no issuance jobs matching the current filter state.
          </p>
          <Button onClick={() => setIsModalOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Start Batch Issuance
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredJobs.map((job) => (
            <IssuanceJobCard
              key={job.id}
              job={job}
              onAction={handleAction}
              onExpand={(id) => setExpandedId((prev) => (prev === id ? null : id))}
              expanded={expandedId === job.id}
            />
          ))}
        </div>
      )}

      {/* Launch Batch Modal */}
      <IssuanceCreateModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        templates={templates}
        imports={imports}
        initialTemplateId={initialTemplateId}
        onCreateJob={handleCreateJob}
        loading={createJobMutation.isPending}
      />
    </div>
  );
}
