"use client";

import { useParams } from "next/navigation";
import { CertificateEditorWorkspace } from "@/features/editor/components/CertificateEditorWorkspace";

export default function ProjectVisualEditorPage() {
  const params = useParams();
  const projectId = params?.id as string;

  return <CertificateEditorWorkspace templateId={projectId} mode="project" />;
}
