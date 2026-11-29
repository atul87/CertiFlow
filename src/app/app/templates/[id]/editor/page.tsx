"use client";

import { useParams } from "next/navigation";
import { CertificateEditorWorkspace } from "@/features/editor/components/CertificateEditorWorkspace";

export default function TemplateVisualEditorPage() {
  const params = useParams();
  const templateId = params?.id as string;

  return <CertificateEditorWorkspace templateId={templateId} mode="template" />;
}
