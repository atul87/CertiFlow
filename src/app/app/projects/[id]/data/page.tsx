"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImportWizard, ImportHistory } from "@/components/imports";

export default function ProjectDataPage() {
  const params = useParams();
  const projectId = params?.id as string;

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
          <Link href={`/app/projects/${projectId}/mapping`}>
            Continue to Column Mapping
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-[22px] font-bold text-[var(--color-text)]">Recipient Dataset</h1>
        <p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">
          Upload recipient spreadsheets and verify parsed rows for this project.
        </p>
      </div>

      <ImportWizard />
      <ImportHistory />
    </div>
  );
}
