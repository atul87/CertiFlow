"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { Navbar } from "@/components/navigation/navbar";
import { Footer } from "@/components/marketing/footer";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";

interface ResourceArticle {
  category: string;
  title: string;
  description: string;
  readTime: string;
  date: string;
  sections: { heading: string; body: string }[];
  codeSnippet?: string;
}

const ARTICLES: ResourceArticle[] = [
  {
    category: "Guide",
    title: "How to Structure Your CSV for 100% Error-Free Bulk Generation",
    description:
      "Learn standard column formatting, Unicode name encoding, and date parsing tricks to prevent formatting bugs during automated PDF issuance.",
    readTime: "5 min read",
    date: "Sep 2026",
    sections: [
      {
        heading: "Required & Recommended Headers",
        body: "Use clear header names on row 1: recipient_name, email, program_name, and issue_date. CertiFlow normalizes common aliases such as name, recipient_email, and course automatically during CSV mapping.",
      },
      {
        heading: "UTF-8 Encoding for International Names",
        body: "Always export spreadsheets as CSV UTF-8 (.csv) rather than legacy ISO-8859-1 so accented characters and non-Latin names render accurately in every PDF certificate.",
      },
      {
        heading: "Consistent Date Formatting",
        body: "Prefer ISO-8601 dates like 2026-11-28 or unambiguous month names. Blank dates automatically default to your batch issuance date.",
      },
    ],
    codeSnippet: "recipient_name,email,program_name,issue_date\nAria Sharma,aria@example.com,Cloud Architecture,2026-11-28",
  },
  {
    category: "Security",
    title: "Understanding SHA-256 HMAC Signatures in Credential Verification",
    description:
      "A technical deep dive into how CertiFlow generates unforgeable tamper-proof QR codes and prevents Photoshop fraud.",
    readTime: "8 min read",
    date: "Sep 2026",
    sections: [
      {
        heading: "Dual-Layer Tamper Evidence",
        body: "Every generated PDF combines an opaque verification code embedded in the QR link with a server-computed SHA-256 checksum stored against the issuance record.",
      },
      {
        heading: "Byte-Level PDF Integrity Check",
        body: "When an employer uploads a PDF on the public /verify portal, CertiFlow hashes the raw PDF bytes and compares them against the stored digest—catching even a single modified character.",
      },
      {
        heading: "W3C Ed25519 Proofs",
        body: "For portable digital credentials, each issuer signs a deterministic RFC 8785 canonical JSON-LD payload with its Ed25519 private key so third parties can validate credentials offline.",
      },
    ],
  },
  {
    category: "Design",
    title: "Typography Hierarchy for Print-Ready A4 Landscape Certificates",
    description:
      "Best practices for choosing serif titles, body lead-ins, calligraphic signatures, and setting auto-shrink boundaries.",
    readTime: "6 min read",
    date: "Aug 2026",
    sections: [
      {
        heading: "Maintain Print-Safe Margins",
        body: "Keep primary titles, borders, and QR verification badges at least 8–10% inside the 3508 × 2480 px A4 canvas so printers never clip corner ornaments.",
      },
      {
        heading: "Variable Placeholder Widths",
        body: "Give {{recipient_name}} and {{program_name}} generous horizontal width in the visual editor so long names wrap or scale gracefully without colliding with seals.",
      },
    ],
  },
  {
    category: "API & Dev",
    title: "Integrating CertiFlow REST Webhooks into Your LMS or Custom Backend",
    description:
      "Step-by-step tutorial on triggering automated certificate compilation on course completion events using Node.js and Python.",
    readTime: "7 min read",
    date: "Aug 2026",
    sections: [
      {
        heading: "Issuing Single Credentials Programmatically",
        body: "Call POST /api/v1/certificates/generate with your ck_live_* API key, your published template_version_id, and the recipient metadata object.",
      },
      {
        heading: "Verifying Webhook Signatures",
        body: "Subscribe to certificate.generated and certificate.revoked events in Developer Portal, then verify HMAC-SHA256 webhook headers before updating LMS records.",
      },
    ],
    codeSnippet: `curl -X POST https://certiflow-api.onrender.com/api/v1/certificates/generate \\\n  -H "Authorization: Bearer ck_live_your_key" \\\n  -H "Content-Type: application/json" \\\n  -d '{"template_version_id":"VER_ID","data":{"recipient_name":"Aria Sharma","email":"aria@example.com"}}'`,
  },
];

export default function ResourcesPage() {
  const [selectedArticle, setSelectedArticle] = useState<ResourceArticle | null>(null);

  return (
    <div className="min-h-screen bg-[var(--color-background)] flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Header */}
        <section className="py-20 border-b border-[var(--color-border)] bg-white text-center">
          <div className="container-marketing max-w-3xl space-y-4">
            <Badge variant="primary" className="text-[12px] px-3 py-1">
              Documentation & Guides
            </Badge>
            <h1 className="text-[36px] sm:text-[48px] font-bold text-[var(--color-text)] tracking-tight">
              CertiFlow Knowledge Hub
            </h1>
            <p className="text-[16px] text-[var(--color-text-secondary)] leading-relaxed">
              In-depth articles, tutorials, and technical guides to help your organization automate high-volume credentials with confidence.
            </p>
          </div>
        </section>

        {/* Resources Grid */}
        <section className="py-16 container-marketing">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {ARTICLES.map((art) => (
              <button
                key={art.title}
                type="button"
                onClick={() => setSelectedArticle(art)}
                className="text-left bg-white rounded-2xl border border-[var(--color-border)] p-8 shadow-2xs hover:border-[var(--color-border-hover)] hover:shadow-md transition-all flex flex-col justify-between space-y-6 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--color-primary)] bg-indigo-50 px-2.5 py-0.5 rounded">
                      {art.category}
                    </span>
                    <span className="text-[11px] text-gray-500 font-mono">
                      {art.readTime} ({art.date})
                    </span>
                  </div>

                  <h3 className="text-[20px] font-bold text-gray-900 group-hover:text-[var(--color-primary)] transition-colors leading-snug">
                    {art.title}
                  </h3>

                  <p className="text-[14px] text-gray-600 leading-relaxed">
                    {art.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-[var(--color-border)] w-full flex items-center justify-between text-[13px] font-semibold text-[var(--color-primary)]">
                  <span>Read full guide</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      <Modal
        isOpen={Boolean(selectedArticle)}
        onClose={() => setSelectedArticle(null)}
        title={selectedArticle?.title || "Guide"}
        description={selectedArticle ? `${selectedArticle.category} guide (${selectedArticle.readTime})` : undefined}
        maxWidth="lg"
      >
        {selectedArticle && (
          <div className="space-y-5">
            <p className="text-[14px] text-[var(--color-text-secondary)] leading-relaxed">
              {selectedArticle.description}
            </p>
            <div className="space-y-4">
              {selectedArticle.sections.map((section) => (
                <div key={section.heading} className="rounded-xl border border-[var(--color-border)] bg-gray-50/60 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--color-text)]">
                    <CheckCircle2 className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
                    <span>{section.heading}</span>
                  </div>
                  <p className="text-[13px] text-[var(--color-text-secondary)] leading-relaxed pl-6">
                    {section.body}
                  </p>
                </div>
              ))}
            </div>
            {selectedArticle.codeSnippet && (
              <pre className="rounded-xl bg-[#0D0F14] text-emerald-300 p-4 text-[12px] font-mono overflow-x-auto leading-relaxed">
                {selectedArticle.codeSnippet}
              </pre>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Link
                href="/signup"
                className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-[var(--color-primary)] text-white hover:opacity-95"
              >
                Try in CertiFlow Free
              </Link>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="px-4 py-2 rounded-lg text-[13px] font-medium border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Footer />
    </div>
  );
}
