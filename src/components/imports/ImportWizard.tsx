"use client";

import { useState, useEffect } from "react";
import { CheckCircle2, X } from "lucide-react";
import { api } from "@/lib/api";
import { tokenStorage } from "@/lib/api-client";
import type { ImportRecord, Template } from "@/types";
import { parseRecipientCSV } from "@/lib/csv-engine";
import { matchColumnsToTags } from "@/lib/field-matcher";
import { ImportUploadStep } from "./ImportUploadStep";
import { ImportMappingStep } from "./ImportMappingStep";
import { ImportValidationStep } from "./ImportValidationStep";
import { ImportConfirmStep } from "./ImportConfirmStep";

const STEPS = ["Upload", "Mapping", "Validation", "Confirm"];

export function ImportWizard() {
  const [step, setStep] = useState(0);
  const [importId, setImportId] = useState<string | null>(null);
  const [importRecord, setImportRecord] = useState<ImportRecord | null>(null);

  // Step 0: Upload
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");

  // Step 1: Mapping
  const [mapping, setMapping] = useState<Record<string, string>>({
    recipient_name: "Student Name",
    email: "Email",
    program_name: "Course",
    issue_date: "Date",
  });
  const [columns, setColumns] = useState<string[]>(["Student Name", "Email", "Course", "Date", "Grade"]);
  const [savingMapping, setSavingMapping] = useState(false);

  // Step 2: Validation
  const [validRows, setValidRows] = useState(0);
  const [invalidRows, setInvalidRows] = useState(0);
  const [errors, setErrors] = useState<Array<{ row: number; field: string; message: string }>>([]);

  // Step 3: Confirm
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (tokenStorage.isDemoMode()) {
      const demo = [
        { id: "tmpl-001", name: "Academic Honors Certificate", status: "published" } as Template,
        { id: "tmpl-002", name: "ML Workshop Completion", status: "published" } as Template,
      ];
      setTemplates(demo);
      setSelectedTemplate((prev) => prev || demo[0].id);
      return;
    }

    api.templates
      .list({ limit: 50 })
      .then((res) => {
        const items = res?.items || (Array.isArray(res) ? res : []);
        setTemplates(items);
        if (items.length > 0) {
          setSelectedTemplate((prev) => prev || items[0].id);
        }
      })
      .catch((err) => {
        setTemplates([]);
        setUploadError(err instanceof Error ? err.message : "Failed to load certificate templates.");
      });
  }, []);

  const handleUpload = async () => {
    if (!selectedFile) return;
    if (!tokenStorage.isDemoMode() && !selectedTemplate) {
      setUploadError("Please select a certificate template before uploading.");
      return;
    }
    setUploading(true);
    setUploadError(null);

    try {
      let cols: string[] = [];
      try {
        const text = await selectedFile.text();
        const parsedLocal = parseRecipientCSV(text);
        if (parsedLocal && parsedLocal.headers.length > 0) {
          cols = parsedLocal.headers;
        }
      } catch {
        // Binary formats (e.g. .xlsx) are parsed server-side
      }

      if (!tokenStorage.isDemoMode()) {
        const res = await api.imports.upload(selectedFile, selectedTemplate);
        setImportId(res.id);
        setImportRecord(res);
        if (res.column_headers && res.column_headers.length > 0) {
          cols = res.column_headers;
        }
      } else if (cols.length === 0) {
        cols = ["Full Name", "Course", "Date", "Score", "Email"];
      }

      if (cols.length === 0) {
        setUploadError("No column headers could be detected in this file.");
        return;
      }
      setColumns(cols);

      // Auto-detect column mappings via shared field-matcher (avoids "Course Name" overwriting "Recipient Name")
      const matched = matchColumnsToTags(cols, [
        "{{NAME}}",
        "{{EMAIL}}",
        "{{COURSE}}",
        "{{DATE}}",
        "{{SCORE}}",
      ]);
      const detected: Record<string, string> = {};
      if (matched["{{NAME}}"]?.matchedHeader) detected.recipient_name = matched["{{NAME}}"].matchedHeader;
      if (matched["{{EMAIL}}"]?.matchedHeader) detected.email = matched["{{EMAIL}}"].matchedHeader;
      if (matched["{{COURSE}}"]?.matchedHeader) detected.program_name = matched["{{COURSE}}"].matchedHeader;
      if (matched["{{DATE}}"]?.matchedHeader) detected.issue_date = matched["{{DATE}}"].matchedHeader;
      if (matched["{{SCORE}}"]?.matchedHeader) detected.grade = matched["{{SCORE}}"].matchedHeader;
      setMapping(detected);
      setStep(1);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to upload recipient file.");
    } finally {
      setUploading(false);
    }
  };

  const handleValidate = async () => {
    setSavingMapping(true);
    setUploadError(null);
    try {
      if (!tokenStorage.isDemoMode() && importId) {
        await api.imports.mapColumns(importId, mapping);
        const validation = await api.imports.validate(importId);
        setValidRows(validation.valid_rows);
        setInvalidRows(validation.invalid_rows);
        setErrors(validation.errors);
      } else if (selectedFile) {
        const text = await selectedFile.text();
        const parsed = parseRecipientCSV(text);
        setValidRows(parsed.validRows || parsed.records.length);
        setInvalidRows(parsed.errors.length);
        setErrors(parsed.errors);
      } else {
        setValidRows(0);
        setInvalidRows(0);
        setErrors([]);
      }
      setStep(2);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to validate mapped columns.");
    } finally {
      setSavingMapping(false);
    }
  };

  const handleConfirm = async () => {
    setConfirming(true);
    setUploadError(null);
    try {
      if (!tokenStorage.isDemoMode() && importId) {
        await api.imports.confirm(importId);
      }
      if (selectedFile) {
        try {
          const text = await selectedFile.text();
          const parsed = parseRecipientCSV(text);
          if (parsed.records.length > 0) {
            localStorage.setItem("certiflow_custom_recipients", JSON.stringify(parsed.records));
            localStorage.setItem("certiflow_active_csv_filename", selectedFile.name);
          }
        } catch {
          // Non-CSV files do not write local recipient preview cache
        }
      }
      setStep(3);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to confirm recipient import.");
    } finally {
      setConfirming(false);
    }
  };

  const resetFlow = () => {
    setStep(0);
    setSelectedFile(null);
    setImportId(null);
    setImportRecord(null);
    setUploadError(null);
  };

  return (
    <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs overflow-hidden">
      {/* Wizard Step Indicator Header */}
      <div className="px-6 py-5 border-b border-[var(--color-border)] flex items-center justify-between">
        <div className="flex items-center gap-0">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold border-2 transition-all ${i < step
                      ? "bg-emerald-500 border-emerald-500 text-white"
                      : i === step
                        ? "bg-[var(--color-primary)] border-[var(--color-primary)] text-white"
                        : "bg-white border-gray-200 text-gray-400"
                    }`}
                >
                  {i < step ? <CheckCircle2 className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <span
                  className={`text-[11px] font-semibold mt-1 whitespace-nowrap ${i === step
                      ? "text-[var(--color-primary)]"
                      : i < step
                        ? "text-emerald-600"
                        : "text-gray-400"
                    }`}
                >
                  {s}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`h-0.5 w-12 sm:w-20 mx-2 mb-4 transition-colors ${i < step ? "bg-emerald-400" : "bg-gray-200"
                    }`}
                />
              )}
            </div>
          ))}
        </div>

        {step > 0 && step < 3 && (
          <button
            onClick={resetFlow}
            className="text-[12px] text-[var(--color-text-tertiary)] hover:text-[var(--color-text)] flex items-center gap-1 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            Start over
          </button>
        )}
      </div>

      {/* Step View Container */}
      <div className="p-6 lg:p-8">
        {step === 0 && (
          <ImportUploadStep
            templates={templates}
            selectedTemplate={selectedTemplate}
            onSelectTemplate={setSelectedTemplate}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
            onUpload={handleUpload}
            uploading={uploading}
            uploadError={uploadError}
          />
        )}

        {step === 1 && (
          <ImportMappingStep
            columns={columns}
            filename={selectedFile?.name || importRecord?.original_filename}
            mapping={mapping}
            onMappingChange={(key, val) => setMapping((prev) => ({ ...prev, [key]: val }))}
            onBack={() => setStep(0)}
            onValidate={handleValidate}
            savingMapping={savingMapping}
          />
        )}

        {step === 2 && (
          <ImportValidationStep
            totalRows={validRows + invalidRows}
            validRows={validRows}
            invalidRows={invalidRows}
            errors={errors}
            onBack={() => setStep(1)}
            onConfirm={handleConfirm}
            confirming={confirming}
          />
        )}

        {step === 3 && (
          <ImportConfirmStep
            validRows={validRows}
            filename={selectedFile?.name || importRecord?.original_filename}
            onReset={resetFlow}
          />
        )}
      </div>
    </div>
  );
}
