"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ShieldCheck,
  Award,
  Calendar,
  User,
  Building,
  Download,
  ExternalLink,
  AlertTriangle,
  Code2,
  ChevronDown,
  ChevronUp,
  Upload,
  FileCheck,
  FileText,
  Search,
  Check,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, API_BASE_URL } from "@/lib/api-client";

export default function VerificationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const [activeMode, setActiveMode] = useState<"code" | "file" | "crypto">("code");
  const [loading, setLoading] = useState(true);
  const [showJson, setShowJson] = useState(false);
  const [vcData, setVcData] = useState<any>(null);

  // File verification state
  const [fileVerifying, setFileVerifying] = useState(false);
  const [fileResult, setFileResult] = useState<any>(null);

  // Crypto JSON verification state
  const [jsonInput, setJsonInput] = useState("");
  const [jsonVerifying, setJsonVerifying] = useState(false);
  const [jsonResult, setJsonResult] = useState<any>(null);

  // Live verified state from backend for code lookup
  const [record, setRecord] = useState({
    id: id || "",
    recipient: "Verifying...",
    event: "Checking credential registry...",
    issuer: "CertiFlow Ledger",
    issueDate: "",
    status: "checking",
    isAuthentic: false,
    publicDownloadAvailable: false,
    fingerprint: "Pending ledger check",
    verifiedAt: new Date().toISOString(),
    isLiveFromBackend: false,
  });

  useEffect(() => {
    let isMounted = true;

    async function fetchVerification() {
      setLoading(true);
      let vcLookupId: string | null = id.startsWith("cred_") ? id : null;
      try {
        const res: any = await api.public.verifyCode(id);
        if (isMounted && res) {
          if (res.credential_id) {
            vcLookupId = res.credential_id;
          }
          if (res.certificate) {
            setRecord({
              id: res.certificate.certificate_number || id,
              recipient: res.certificate.recipient_name,
              event: res.certificate.program_name || "Certified Achievement",
              issuer: res.certificate.issuer_name || "CertiFlow Verified Issuer",
              issueDate: res.certificate.issue_date || "Active",
              status: res.status || (res.valid ? "valid" : "invalid"),
              isAuthentic: Boolean(res.valid),
              publicDownloadAvailable: res.certificate.public_download_available !== false,
              fingerprint: res.valid ? "SHA-256 Validated via Platform Ledger" : "Integrity or Status Check Failed",
              verifiedAt: res.verified_at || new Date().toISOString(),
              isLiveFromBackend: true,
            });
          } else {
            setRecord((prev) => ({
              ...prev,
              id,
              isLiveFromBackend: true,
              isAuthentic: false,
              publicDownloadAvailable: false,
              status: res.status || "not_found",
              recipient: "Unknown / Unverified Recipient",
              event: res.message || "Credential Not Found on Platform",
              issuer: "Unregistered Issuer",
              issueDate: "Not Issued",
              fingerprint: "No record found on cryptographic ledger",
            }));
          }
        }
      } catch {
        if (isMounted) {
          setRecord((prev) => ({
            ...prev,
            id,
            isLiveFromBackend: false,
            isAuthentic: false,
            publicDownloadAvailable: false,
            status: "not_found",
            recipient: "Unknown / Unverified Recipient",
            event: "Credential Not Found or Registry Unavailable",
            issuer: "Unregistered Issuer",
            issueDate: "Not Issued",
            fingerprint: "No record found on cryptographic ledger",
          }));
        }
      }

      if (vcLookupId) {
        try {
          const vc = await api.public.getVC(vcLookupId);
          if (isMounted && vc) {
            setVcData(vc);
            setJsonInput(JSON.stringify(vc, null, 2));
          }
        } catch {
          // Digital credential optional
        }
      }
      if (isMounted) setLoading(false);
    }

    fetchVerification();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileVerifying(true);
    setFileResult(null);

    try {
      const res = await api.public.verifyFile(file);
      setFileResult(res);
    } catch (err: any) {
      setFileResult({
        valid: false,
        status: "invalid",
        integrity_matched: false,
        algorithm: "SHA-256",
        file_sha256: "",
        message: err?.message || "Uploaded PDF failed cryptographic verification against the ledger.",
      });
    } finally {
      setFileVerifying(false);
    }
  };

  const handleVerifyPayload = async () => {
    if (!jsonInput.trim()) return;
    setJsonVerifying(true);
    setJsonResult(null);

    try {
      const parsed = JSON.parse(jsonInput);
      const res = await api.public.verifyPayload(parsed);
      setJsonResult(res);
    } catch (err: any) {
      setJsonResult({
        valid: false,
        status: "error",
        message: err.message || "Invalid JSON or signature mismatch",
      });
    } finally {
      setJsonVerifying(false);
    }
  };

  const isValid = record.status === "valid" && record.isAuthentic;
  const isRevoked = record.status === "revoked";
  const isNotFound = record.status === "not_found";

  return (
    <div className="min-h-screen bg-[var(--color-background)] text-[var(--color-text)] flex flex-col justify-between">
      {/* Mini verification header */}
      <header className="border-b border-[var(--color-border)] bg-white/80 backdrop-blur-md sticky top-0 z-20">
        <div className="container-marketing h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-7 h-7 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <span className="text-[16px] font-bold text-[var(--color-text)]">CertiFlow</span>
            <span className="text-[12px] text-[var(--color-text-tertiary)] font-mono">/ Public Trust</span>
          </Link>

          <div className="flex items-center gap-2">
            {record.isLiveFromBackend && (
              <span className="text-[11px] bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full font-semibold">
                Live Backend Connected
              </span>
            )}
            <div
              className={`flex items-center gap-1.5 text-[12px] px-3 py-1 rounded-full font-semibold border ${
                isValid
                  ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                  : "text-gray-700 bg-gray-100 border-gray-200"
              }`}
            >
              {isValid ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-gray-500" />
              )}
              <span>{isValid ? "Public Ledger Active" : "Verification Registry"}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Verification Card */}
      <main className="container-marketing py-10 max-w-3xl mx-auto flex-1 space-y-6">
        {/* Verification Mode Selector */}
        <div className="flex justify-center">
          <div className="bg-white border border-[var(--color-border)] p-1 rounded-xl inline-flex flex-wrap justify-center gap-1 text-[12px] font-semibold max-w-full">
            <button
              onClick={() => setActiveMode("code")}
              className={`px-4 py-1.5 rounded-lg transition-colors ${
                activeMode === "code" ? "bg-[var(--color-primary)] text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Verify by Code / QR
            </button>
            <button
              onClick={() => setActiveMode("file")}
              className={`px-4 py-1.5 rounded-lg transition-colors ${
                activeMode === "file" ? "bg-[var(--color-primary)] text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Verify Original PDF File
            </button>
            <button
              onClick={() => setActiveMode("crypto")}
              className={`px-4 py-1.5 rounded-lg transition-colors ${
                activeMode === "crypto" ? "bg-[var(--color-primary)] text-white shadow-xs" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              W3C VC JSON Validator
            </button>
          </div>
        </div>

        {/* MODE 1: VERIFY BY CODE */}
        {activeMode === "code" && (
          <div
            className={`bg-white rounded-2xl border-2 p-6 sm:p-10 shadow-lg relative overflow-hidden ${
              isValid ? "border-emerald-500/40" : isRevoked ? "border-red-500/40" : "border-amber-500/40"
            }`}
          >
            {/* Status banner */}
            <div className="flex items-center gap-3 pb-6 border-b border-[var(--color-border)] mb-8">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  isValid
                    ? "bg-emerald-100 text-emerald-700"
                    : isRevoked
                    ? "bg-red-100 text-red-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {isValid ? <ShieldCheck className="w-7 h-7" /> : <AlertTriangle className="w-7 h-7" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[12px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                      isValid
                        ? "text-emerald-700 bg-emerald-50"
                        : isRevoked
                        ? "text-red-700 bg-red-50"
                        : "text-amber-700 bg-amber-50"
                    }`}
                  >
                    {isValid
                      ? "✓ Verified Authentic"
                      : isRevoked
                      ? "⚠ Revoked Credential"
                      : isNotFound
                      ? "✕ Credential Not Found"
                      : "Status: " + record.status}
                  </span>
                  <span className="text-[12px] font-mono text-[var(--color-text-tertiary)]">
                    {record.id}
                  </span>
                </div>
                <h1 className="text-[20px] font-bold text-[var(--color-text)] mt-1">
                  Official Credential Verification
                </h1>
              </div>
            </div>

            {/* Certificate Detail Fields */}
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] flex items-start gap-3">
                <User className="w-4 h-4 text-[var(--color-primary)] mt-1 shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold text-[var(--color-text-tertiary)] uppercase tracking-wider">
                    Recipient Name
                  </p>
                  <p className="text-[18px] font-bold text-[var(--color-text)] font-serif">
                    {record.recipient}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] flex items-start gap-3">
                <Award className="w-4 h-4 text-[var(--color-primary)] mt-1 shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold text-[var(--color-text-tertiary)] uppercase tracking-wider">
                    Course / Program Title
                  </p>
                  <p className="text-[16px] font-semibold text-[var(--color-text)]">
                    {record.event}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] flex items-start gap-3">
                  <Building className="w-4 h-4 text-[var(--color-text-secondary)] mt-1 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--color-text-tertiary)] uppercase tracking-wider">
                      Issuing Organization
                    </p>
                    <p className="text-[14px] font-medium text-[var(--color-text)]">
                      {record.issuer}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-[var(--color-text-secondary)] mt-1 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--color-text-tertiary)] uppercase tracking-wider">
                      Date Issued
                    </p>
                    <p className="text-[14px] font-medium text-[var(--color-text)]">
                      {record.issueDate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Cryptographic Proof Badge */}
              <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-[11px] font-mono text-[var(--color-text-tertiary)] flex flex-col sm:flex-row justify-between sm:items-center gap-1">
                <span>SHA-256 Signature:</span>
                <span className="text-[var(--color-text)] font-semibold">{record.fingerprint}</span>
              </div>

              {/* Collapsible W3C Verifiable Credential JSON viewer */}
              {vcData && (
                <div className="border border-purple-200 bg-purple-50/50 rounded-xl p-3 text-[13px]">
                  <button
                    type="button"
                    onClick={() => setShowJson(!showJson)}
                    className="w-full flex items-center justify-between text-purple-900 font-semibold"
                  >
                    <span className="flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-purple-700" />
                      W3C Verifiable Credential Data Model v2.0
                    </span>
                    {showJson ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {showJson && (
                    <pre className="mt-2.5 p-3 rounded-lg bg-gray-900 text-gray-100 text-[11px] overflow-x-auto max-h-60 font-mono">
                      {JSON.stringify(vcData, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="mt-8 pt-6 border-t border-[var(--color-border)] flex flex-wrap gap-3 items-center justify-between">
              {record.isAuthentic && record.publicDownloadAvailable ? (
                <a
                  href={api.verification.getPublicDownloadUrl(id)}
                  target="_blank"
                  rel="noreferrer"
                  role="button"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-[13px] font-semibold text-gray-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Verified PDF
                </a>
              ) : (
                <Link
                  href="/verify"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-[13px] font-semibold text-gray-800 transition-colors"
                >
                  <Search className="w-3.5 h-3.5" />
                  Search Another Credential
                </Link>
              )}

              <Button size="sm" asChild>
                <Link href="/signup">
                  Issue Credentials with CertiFlow
                  <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </Button>
            </div>
          </div>
        )}

        {/* MODE 2: VERIFY BY PHYSICAL FILE UPLOAD */}
        {activeMode === "file" && (
          <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 sm:p-10 shadow-lg space-y-6">
            <div>
              <h2 className="text-[18px] font-bold text-gray-900">Upload Physical Certificate PDF</h2>
              <p className="text-[12px] text-gray-500 mt-1">
                Drag and drop any issued certificate PDF. The backend computes the SHA-256 checksum and compares it against the immutable issuance ledger.
              </p>
            </div>

            <div className="border-2 border-dashed border-gray-300 hover:border-indigo-500 rounded-2xl p-8 text-center cursor-pointer relative bg-gray-50/50 transition-colors">
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileUpload}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-[14px] font-bold text-gray-900">Click or Drag PDF Certificate Here</p>
              <p className="text-[12px] text-gray-400 mt-1">Supports print-ready 300 DPI vector PDFs up to 20MB</p>
            </div>

            {fileVerifying && (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-[13px] flex items-center gap-2">
                <Search className="w-4 h-4 animate-spin" />
                <span>Computing SHA-256 digest and checking platform registry...</span>
              </div>
            )}

            {fileResult && (
              <div
                className={`p-5 rounded-2xl border space-y-3 ${
                  fileResult.valid
                    ? "border-emerald-300 bg-emerald-50/60"
                    : "border-red-300 bg-red-50/70"
                }`}
              >
                {fileResult.valid ? (
                  <>
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-[15px]">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <span>Physical File Integrity Verified! (SHA-256 Match)</span>
                    </div>
                    <div className="text-[12px] space-y-1 text-emerald-950 font-mono">
                      <p><strong>Computed Hash:</strong> {fileResult.file_sha256}</p>
                      <p><strong>Certificate #:</strong> {fileResult.certificate?.certificate_number || record.id}</p>
                      <p><strong>Recipient:</strong> {fileResult.certificate?.recipient_name || record.recipient}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-red-800 font-bold text-[15px]">
                      <ShieldAlert className="w-5 h-5 text-red-600" />
                      <span>Physical File Verification Failed</span>
                    </div>
                    <p className="text-[12px] text-red-700">
                      {fileResult.message || "The uploaded PDF did not match an issued certificate digest."}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* MODE 3: INDEPENDENT CRYPTOGRAPHIC VERIFIER */}
        {activeMode === "crypto" && (
          <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 sm:p-10 shadow-lg space-y-6">
            <div>
              <h2 className="text-[18px] font-bold text-gray-900">W3C Verifiable Credentials Offline Verifier</h2>
              <p className="text-[12px] text-gray-500 mt-1">
                Paste any standard W3C VC or 1EdTech Open Badges 3.0 JSON-LD payload to cryptographically verify its Ed25519 signature proof.
              </p>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1">
                JSON-LD Credential Document
              </label>
              <textarea
                rows={10}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder="Paste { '@context': [...], 'type': ['VerifiableCredential'], 'proof': {...} }"
                className="w-full p-3 font-mono text-[11px] rounded-xl border border-[var(--color-border)] bg-gray-900 text-gray-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <Button onClick={handleVerifyPayload} loading={jsonVerifying}>
              <ShieldCheck className="w-4 h-4 mr-2" />
              Cryptographically Validate Ed25519 Proof
            </Button>

            {jsonResult && (
              <div
                className={`p-4 rounded-xl border ${
                  jsonResult.valid
                    ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                    : "bg-red-50 border-red-300 text-red-800"
                } text-[13px]`}
              >
                <div className="flex items-center gap-2 font-bold mb-1">
                  {jsonResult.valid ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
                  <span>{jsonResult.valid ? "Cryptographic Signature VALID" : "Signature Verification Failed"}</span>
                </div>
                <p className="text-[12px] opacity-90">{jsonResult.message || "Ed25519 Data Integrity proof matched RFC 8785 canonical hash."}</p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] py-6 text-center text-[12px] text-[var(--color-text-tertiary)] bg-white">
        CertiFlow Cryptographic Credential Registry · W3C VC v2.0 & 1EdTech Open Badges 3.0 · © 2026 All rights reserved
      </footer>
    </div>
  );
}
