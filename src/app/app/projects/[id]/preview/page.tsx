"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Template } from "@/types";

export default function ProjectPreviewPage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [template, setTemplate] = useState<Template | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [sampleName, setSampleName] = useState("Atul Kumar");
  const [sampleProgram, setSampleProgram] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const renderPreview = useCallback(async (tName?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.templates.preview(projectId, {
        recipient_name: sampleName,
        program_name: sampleProgram || tName || "Certificate Program",
        issue_date: new Date().toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
      });
      setImageUrl(res?.preview_url || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to render certificate preview.");
    } finally {
      setLoading(false);
    }
  }, [projectId, sampleName, sampleProgram]);

  useEffect(() => {
    api.templates
      .get(projectId)
      .then((t) => {
        setTemplate(t);
        setSampleProgram(t.name);
        return renderPreview(t.name);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Template not found.");
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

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
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/app/projects/${projectId}/editor`}>Edit Canvas</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href={`/app/projects/${projectId}/generate`}>
              Continue to Generate
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Link>
          </Button>
        </div>
      </div>

      <div>
        <h1 className="text-[22px] font-bold text-[var(--color-text)]">
          Live Preview {template ? `— ${template.name}` : ""}
        </h1>
        <p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">
          Test dynamic sample values against the live server renderer before batch issuance.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[var(--color-border)] p-5 flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1 w-full">
          <label className="block text-[11px] font-bold text-[var(--color-text-tertiary)] mb-1">
            Sample Recipient Name
          </label>
          <input
            value={sampleName}
            onChange={(e) => setSampleName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
          />
        </div>
        <div className="flex-1 w-full">
          <label className="block text-[11px] font-bold text-[var(--color-text-tertiary)] mb-1">
            Sample Program Name
          </label>
          <input
            value={sampleProgram}
            onChange={(e) => setSampleProgram(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
          />
        </div>
        <Button onClick={() => renderPreview()} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Render Preview
        </Button>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6">
        {loading ? (
          <div className="h-80 rounded-xl bg-gray-50 flex items-center justify-center text-[13px] text-[var(--color-text-secondary)]">
            Rendering sample certificate…
          </div>
        ) : imageUrl ? (
          <div className="max-w-3xl mx-auto rounded-xl overflow-hidden border border-[var(--color-border)] shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="Live certificate preview" className="w-full h-auto block" />
          </div>
        ) : (
          <div className="h-64 flex items-center justify-center text-[13px] text-[var(--color-text-secondary)]">
            No preview image available yet.
          </div>
        )}
      </div>
    </div>
  );
}
