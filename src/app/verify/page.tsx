"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Search,
  FileCheck,
  Code2,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Award,
  Upload,
  Sparkles,
  Lock,
  Clock,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import { Navbar } from "@/components/navigation/navbar";
import { Footer } from "@/components/marketing/footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api, isDemoAuthEnabled } from "@/lib/api-client";

const SAMPLE_DEMO_PRESETS = [
  { code: "CERT-AF72K9", name: "Sample Recipient" },
  { code: "CERT-BM81L2", name: "Sample Honors" },
];

export default function PublicVerifyDirectoryPage() {
  const router = useRouter();
  const demoEnabled = isDemoAuthEnabled();
  const [activeTab, setActiveTab] = useState<"code" | "file" | "crypto">("code");
  const [searchCode, setSearchCode] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<any | null>(null);

  // File verification state
  const [fileVerifying, setFileVerifying] = useState(false);
  const [fileResult, setFileResult] = useState<any | null>(null);

  // JSON payload verification state
  const [jsonInput, setJsonInput] = useState("");
  const [jsonVerifying, setJsonVerifying] = useState(false);
  const [jsonResult, setJsonResult] = useState<any | null>(null);

  const handleSearchCode = async (codeToSearch?: string) => {
    const code = (codeToSearch || searchCode).trim();
    if (!code) return;

    setSearching(true);
    setSearchResult(null);

    try {
      const res: any = await api.public.verifyCode(code);
      if (res && res.certificate) {
        const isValid = Boolean(res.valid);
        setSearchResult({
          valid: isValid,
          code: res.certificate.certificate_number || code,
          recipient: res.certificate.recipient_name,
          course: res.certificate.program_name || "Issued Certificate",
          issuer: res.certificate.issuer_name || "CertiFlow Verified Issuer",
          date: res.certificate.issue_date || "",
          sha256: isValid ? "SHA-256 Ledger Verified" : undefined,
          message: res.message || (!isValid ? `Credential status: ${res.status || "invalid"}` : undefined),
        });
      } else {
        setSearchResult({
          valid: false,
          code,
          recipient: "Unknown Recipient",
          course: "Credential Not Found",
          message: res?.message || "No issued certificate found with this verification code.",
        });
      }
    } catch (err: any) {
      setSearchResult({
        valid: false,
        code,
        recipient: "Verification Unavailable",
        course: "Record Not Found",
        message: err?.message || "Could not locate this certificate in the immutable ledger.",
      });
    } finally {
      setSearching(false);
    }
  };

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
        message: err?.message || "Uploaded PDF did not match any authentic certificate in the ledger.",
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
        message: err.message || "Invalid JSON or cryptographic signature mismatch",
      });
    } finally {
      setJsonVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)] text-[var(--color-text)]">
      {/* Navbar */}
      <Navbar />

      <main className="flex-1 pt-24 pb-20">
        <div className="container-marketing max-w-4xl mx-auto space-y-10">
          {/* Header */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[12px] font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Immutable Cryptographic Ledger</span>
            </div>
            <h1 className="text-[32px] sm:text-[40px] font-bold tracking-tight text-gray-950">
              Verify Digital Credentials & Certificates
            </h1>
            <p className="text-[15px] text-gray-600 max-w-2xl mx-auto leading-relaxed">
              Verify the authenticity, issuer signature, and tamper-proof hash of any credential issued on CertiFlow.
              Conforms to the <strong>W3C Verifiable Credentials Data Model v2.0</strong>.
            </p>
          </div>

          {/* Verification Tabs */}
          <div className="flex justify-center">
            <div className="inline-flex p-1 rounded-xl bg-gray-100 border border-[var(--color-border)] text-[13px] font-semibold">
              <button
                onClick={() => setActiveTab("code")}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
                  activeTab === "code"
                    ? "bg-white text-[var(--color-primary)] shadow-2xs font-bold"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                <Search className="w-4 h-4" />
                <span>Certificate ID Lookup</span>
              </button>
              <button
                onClick={() => setActiveTab("file")}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
                  activeTab === "file"
                    ? "bg-white text-[var(--color-primary)] shadow-2xs font-bold"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                <FileCheck className="w-4 h-4" />
                <span>PDF Checksum Check</span>
              </button>
              <button
                onClick={() => setActiveTab("crypto")}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
                  activeTab === "crypto"
                    ? "bg-white text-[var(--color-primary)] shadow-2xs font-bold"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                <Code2 className="w-4 h-4" />
                <span>W3C VC JSON-LD</span>
              </button>
            </div>
          </div>

          {/* TAB 1: CODE LOOKUP */}
          {activeTab === "code" && (
            <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 sm:p-8 shadow-2xs space-y-6">
              <div>
                <label className="block text-[13px] font-bold text-gray-800 mb-2">
                  Enter Certificate ID or Verification UUID
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="e.g. CERT-AF72K9 or 0x8f2a99c4d2..."
                      value={searchCode}
                      onChange={(e) => setSearchCode(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearchCode()}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px] font-mono focus:outline-none focus:border-[var(--color-primary)] bg-[var(--color-background)]"
                    />
                  </div>
                  <Button
                    onClick={() => handleSearchCode()}
                    disabled={searching || !searchCode.trim()}
                    className="h-11 px-6 font-semibold"
                  >
                    {searching ? "Verifying..." : "Verify Credential"}
                  </Button>
                </div>
              </div>

              {/* Quick Sample Chips (demo env only) */}
              {demoEnabled && (
                <div className="space-y-2 pt-2 border-t border-[var(--color-border)]">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
                    Sample Certificate IDs:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_DEMO_PRESETS.map((p) => (
                      <button
                        key={p.code}
                        onClick={() => {
                          setSearchCode(p.code);
                          handleSearchCode(p.code);
                        }}
                        className="text-[12px] font-mono bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded-lg border border-indigo-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{p.code}</span>
                        <span className="text-gray-400">·</span>
                        <span className="font-sans font-medium text-gray-700">{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Search Result */}
              {searchResult && (
                <div
                  className={`p-6 rounded-2xl border transition-all ${
                    searchResult.valid
                      ? "bg-emerald-50/60 border-emerald-200"
                      : "bg-red-50/60 border-red-200"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                          searchResult.valid
                            ? "bg-emerald-600 text-white"
                            : "bg-red-600 text-white"
                        }`}
                      >
                        {searchResult.valid ? (
                          <CheckCircle2 className="w-6 h-6" />
                        ) : (
                          <AlertTriangle className="w-6 h-6" />
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-[17px] font-bold text-gray-900">
                            {searchResult.valid
                              ? "Authentic & Verified Credential"
                              : "Verification Unsuccessful"}
                          </h3>
                          <Badge
                            variant={searchResult.valid ? "success" : "danger"}
                            className="text-[10px] font-mono"
                          >
                            {searchResult.valid ? "VALID" : "NOT FOUND"}
                          </Badge>
                        </div>

                        {searchResult.valid ? (
                          <>
                            <p className="text-[14px] font-bold text-gray-900">
                              Recipient: {searchResult.recipient}
                            </p>
                            <p className="text-[13px] text-gray-700">
                              Program / Course: {searchResult.course}
                            </p>
                            <p className="text-[12px] text-gray-500">
                              Issued by {searchResult.issuer} on {searchResult.date}
                            </p>
                            <p className="text-[11px] font-mono text-gray-400 pt-1">
                              SHA-256 Ledger: {searchResult.sha256}
                            </p>
                          </>
                        ) : (
                          <p className="text-[13px] text-red-700">
                            {searchResult.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {searchResult.valid && (
                      <Button size="sm" asChild className="shrink-0 gap-1.5">
                        <Link href={`/verify/${searchResult.code}`}>
                          <span>View Full Proof</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PDF CHECKSUM VERIFICATION */}
          {activeTab === "file" && (
            <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 sm:p-8 shadow-2xs space-y-6">
              <div className="border-2 border-dashed border-[var(--color-border)] hover:border-[var(--color-primary)] rounded-2xl p-8 text-center space-y-4 relative transition-colors bg-[var(--color-background)]">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                />
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-[var(--color-primary)] flex items-center justify-center mx-auto pointer-events-none">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="pointer-events-none">
                  <p className="text-[16px] font-bold text-gray-900">
                    Drag and drop your issued PDF certificate here
                  </p>
                  <p className="text-[13px] text-gray-500 mt-1">
                    CertiFlow computes the cryptographic SHA-256 digest in your browser to verify against the issuance ledger.
                  </p>
                </div>
                {fileVerifying && (
                  <p className="text-[12px] text-indigo-600 font-semibold animate-pulse">
                    Computing SHA-256 hash and verifying ledger integrity...
                  </p>
                )}
              </div>

              {fileResult && (
                <div
                  className={`p-5 rounded-2xl border ${
                    fileResult.valid
                      ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  {fileResult.valid ? (
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-[13px]">
                        <p className="font-bold text-[15px]">
                          Cryptographic Hash Matched (Tamper-Proof)
                        </p>
                        <p>Recipient: {fileResult.certificate?.recipient_name || "Verified Holder"}</p>
                        <p>Program: {fileResult.certificate?.program_name || "Issued Certificate"}</p>
                        {fileResult.file_sha256 && (
                          <p className="font-mono text-[11px] text-gray-600 break-all">
                            Digest: {fileResult.file_sha256}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-[13px]">
                        <p className="font-bold text-[15px]">
                          PDF Verification Failed
                        </p>
                        <p>
                          {fileResult.message ||
                            "This file does not match an active cryptographic certificate in the ledger."}
                        </p>
                        {fileResult.file_sha256 && (
                          <p className="font-mono text-[11px] text-red-700 break-all">
                            Digest: {fileResult.file_sha256}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: W3C VC JSON-LD VALIDATOR */}
          {activeTab === "crypto" && (
            <div className="bg-white rounded-2xl border border-[var(--color-border)] p-6 sm:p-8 shadow-2xs space-y-4">
              <div>
                <label className="block text-[13px] font-bold text-gray-800 mb-1">
                  Paste W3C Verifiable Credential JSON-LD
                </label>
                <textarea
                  rows={6}
                  placeholder='{ "@context": ["https://www.w3.org/ns/credentials/v2"], "type": ["VerifiableCredential"] ... }'
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[var(--color-border)] font-mono text-[12px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)]"
                />
              </div>

              <div className="flex justify-between items-center">
                <button
                  onClick={() =>
                    setJsonInput(
                      JSON.stringify(
                        {
                          "@context": ["https://www.w3.org/ns/credentials/v2"],
                          id: "urn:uuid:f81d4fae-7dec-11d0-a765-00a0c91e6bf6",
                          type: ["VerifiableCredential", "CertificateCredential"],
                          issuer: "did:web:certiflow.io:issuers:org_01",
                          validFrom: "2026-09-28T00:00:00Z",
                          credentialSubject: {
                            id: "did:key:z6MkhaXgBZDvotDkL5257faiz4898XnpGnxC65482390",
                            name: "Atul Kumar",
                            achievement: "Advanced Deep Learning & AI Systems",
                          },
                        },
                        null,
                        2
                      )
                    )
                  }
                  className="text-[12px] text-[var(--color-primary)] hover:underline font-medium cursor-pointer"
                >
                  Load Sample W3C JSON-LD
                </button>

                <Button onClick={handleVerifyPayload} disabled={jsonVerifying || !jsonInput.trim()}>
                  {jsonVerifying ? "Verifying..." : "Validate Proof"}
                </Button>
              </div>

              {jsonResult && (
                <div
                  className={`p-4 rounded-xl border text-[13px] ${
                    jsonResult.valid
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  <p className="font-bold">
                    {jsonResult.valid ? "Cryptographic Signature Validated" : "Verification Failed"}
                  </p>
                  <p className="text-[12px] mt-0.5">{jsonResult.message || "Ed25519 signature proof verified against issuer public key."}</p>
                </div>
              )}
            </div>
          )}

          {/* Trust Guarantees */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
            <div className="p-4 rounded-xl bg-white border border-[var(--color-border)] shadow-2xs space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[var(--color-primary)] flex items-center justify-center font-bold">
                <Lock className="w-4 h-4" />
              </div>
              <h3 className="text-[14px] font-bold text-gray-900">SHA-256 Tamper Sealing</h3>
              <p className="text-[12px] text-gray-500">
                Every issued PDF embeds a unique cryptographic hash sealed onto the platform ledger.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[var(--color-border)] shadow-2xs space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Award className="w-4 h-4" />
              </div>
              <h3 className="text-[14px] font-bold text-gray-900">W3C Standard & Open Badges</h3>
              <p className="text-[12px] text-gray-500">
                Verifiable Credentials comply with W3C VC v2.0 and 1EdTech Open Badges 3.0 specification.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[var(--color-border)] shadow-2xs space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
                <Clock className="w-4 h-4" />
              </div>
              <h3 className="text-[14px] font-bold text-gray-900">Instant Verification</h3>
              <p className="text-[12px] text-gray-500">
                Independent 1-click verification available 24/7 without requiring account login or paywalls.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
