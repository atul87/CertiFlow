"use client";

import { useState, useEffect } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { EditorTopBar } from "./EditorTopBar";
import { EditorLeftSidebar } from "./EditorLeftSidebar";
import { EditorCanvas } from "./EditorCanvas";
import { EditorRightInspector } from "./EditorRightInspector";
import { ExportModal } from "./ExportModal";
import { useEditorStore } from "../use-editor-store";
import { api } from "@/lib/api";
import { tokenStorage } from "@/lib/api-client";
import { backendElementsToLayers } from "../element-adapter";
import { DEFAULT_ACADEMIC_LAYERS, SAMPLE_RECIPIENTS } from "../sample-data";

interface CertificateEditorWorkspaceProps {
  templateId: string;
  mode: "template" | "project";
}

export function CertificateEditorWorkspace({
  templateId,
  mode,
}: CertificateEditorWorkspaceProps) {
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const hydrateFromBackend = useEditorStore((s) => s.hydrateFromBackend);
  const templateName = useEditorStore((s) => s.templateName);

  useEffect(() => {
    let cancelled = false;

    async function loadTemplate() {
      if (tokenStorage.isDemoMode()) {
        hydrateFromBackend({
          templateId,
          templateName: "AI Workshop 2026",
          layers: DEFAULT_ACADEMIC_LAYERS,
          recipients: SAMPLE_RECIPIENTS,
        });
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError(null);
      try {
        const [tmpl, versionsRes, importsRes] = await Promise.allSettled([
          api.templates.get(templateId),
          api.templates.listVersions(templateId),
          api.imports.list({ limit: 1 }),
        ]);

        if (cancelled) return;

        if (tmpl.status !== "fulfilled" || !tmpl.value) {
          throw new Error("Template not found or inaccessible.");
        }

        const template = tmpl.value;
        const versions =
          versionsRes.status === "fulfilled" && Array.isArray(versionsRes.value)
            ? versionsRes.value
            : [];
        const activeVersion =
          versions.find((v: any) => v.id === template.current_version_id) ||
          versions.find((v: any) => v.status === "draft") ||
          versions[0] ||
          null;

        const width = activeVersion?.width || Math.round((template.width_mm || 297) * 11.811);
        const height = activeVersion?.height || Math.round((template.height_mm || 210) * 11.811);
        const converted = backendElementsToLayers(activeVersion?.elements, width, height);

        let recipients = SAMPLE_RECIPIENTS;
        if (importsRes.status === "fulfilled") {
          const firstImport = importsRes.value?.items?.[0];
          if (firstImport?.id) {
            try {
              const rowsRes = await api.imports.getRows(firstImport.id, { limit: 6, status: "valid" });
              const rows = rowsRes?.items || [];
              if (rows.length > 0) {
                recipients = rows.map((r: any, idx: number) => ({
                  id: r.id || `row-${idx}`,
                  row: r.row_number || idx + 1,
                  name: r.data?.recipient_name || r.data?.name || "Recipient",
                  course: r.data?.program_name || r.data?.course || r.data?.course_name || template.name,
                  date: r.data?.issue_date || "2026",
                  score: r.data?.score || "Completed",
                  email: r.data?.recipient_email || r.data?.email || "",
                  certificateId: `PREVIEW-${idx + 1}`,
                }));
              }
            } catch {
              // Keep sample recipients if import rows cannot be loaded
            }
          }
        }

        hydrateFromBackend({
          templateId: template.id,
          versionId: activeVersion?.id || template.current_version_id || null,
          versionStatus: activeVersion?.status || template.status,
          templateName: template.name,
          orientation: template.orientation || "landscape",
          canvasWidth: width,
          canvasHeight: height,
          layers: converted.length > 0 ? converted : DEFAULT_ACADEMIC_LAYERS,
          recipients,
        });
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Failed to load template design.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTemplate();
    return () => {
      cancelled = true;
    };
  }, [templateId, hydrateFromBackend]);

  if (loading) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center bg-[var(--color-background)]">
        <div className="flex items-center gap-2.5 text-[13px] font-medium text-[var(--color-text-secondary)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--color-primary)]" />
          <span>Loading template canvas…</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center bg-[var(--color-background)] p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-red-200 p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <h2 className="text-[16px] font-bold text-[var(--color-text)]">Unable to open editor</h2>
          <p className="text-[13px] text-[var(--color-text-secondary)]">{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] w-full flex flex-col overflow-hidden bg-[var(--color-background)]">
      <EditorTopBar
        projectId={templateId}
        projectName={templateName || "Certificate Template"}
        mode={mode}
        onOpenExportModal={() => setIsExportOpen(true)}
      />

      <div className="flex-1 flex overflow-hidden">
        <EditorLeftSidebar />
        <EditorCanvas />
        <EditorRightInspector />
      </div>

      <ExportModal isOpen={isExportOpen} onClose={() => setIsExportOpen(false)} />
    </div>
  );
}
