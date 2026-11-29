"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Code2,
  Plus,
  RefreshCw,
  Copy,
  Eye,
  EyeOff,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Zap,
  Globe,
  Activity,
  MoreHorizontal,
  RotateCcw,
  Webhook,
  Key,
  ChevronRight,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, API_BASE_URL, tokenStorage } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/date";
import type { ApiKey, Webhook as WebhookType, WebhookLog } from "@/types";

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-gray-100 rounded-lg ${className}`} />;
}

// ─── Demo data ────────────────────────────────────────────────────────────────
const DEMO_KEYS: ApiKey[] = [
  { id: "key-1", name: "Production API Key", key_prefix: "cf_live_", last_four: "7j2k", scopes: ["certificates:read", "certificates:write", "templates:read"], status: "active", created_at: "2026-07-31T10:00:00.000Z", last_used_at: "2026-09-29T15:55:00.000Z" },
  { id: "key-2", name: "CI/CD Automation", key_prefix: "cf_live_", last_four: "mn9p", scopes: ["certificates:write", "imports:write"], status: "active", created_at: "2026-09-15T10:00:00.000Z", last_used_at: "2026-09-28T10:00:00.000Z" },
  { id: "key-3", name: "Test / Staging Key", key_prefix: "cf_test_", last_four: "xq4r", scopes: ["certificates:read", "templates:read"], status: "revoked", created_at: "2026-08-30T10:00:00.000Z" },
];

const DEMO_WEBHOOKS: WebhookType[] = [
  { id: "wh-1", name: "Slack Notifications", url: "https://hooks.slack.com/services/T00/B00/XXXXXXXX", events: ["certificate.issued", "job.completed", "job.failed"], status: "active", secret_prefix: "wh_", created_at: "2026-08-30T10:00:00.000Z", last_triggered_at: "2026-09-29T16:55:00.000Z", success_rate: 98.7 },
  { id: "wh-2", name: "Internal LMS Webhook", url: "https://lms.corp.io/webhooks/certiflow", events: ["certificate.issued"], status: "active", secret_prefix: "wh_", created_at: "2026-09-15T10:00:00.000Z", last_triggered_at: "2026-09-27T10:00:00.000Z", success_rate: 100 },
  { id: "wh-3", name: "Analytics Ingest", url: "https://analytics.example.com/ingest/v1", events: ["certificate.issued", "certificate.verified", "certificate.revoked"], status: "inactive", secret_prefix: "wh_", created_at: "2026-09-24T10:00:00.000Z", success_rate: 0 },
];

const WEBHOOK_EVENTS = [
  "certificate.issued", "certificate.verified", "certificate.revoked",
  "job.started", "job.completed", "job.failed",
  "import.confirmed", "credential.issued",
];

const SCOPES = [
  { id: "certificates:read", label: "Certificates: Read" },
  { id: "certificates:create", label: "Certificates: Create" },
  { id: "certificates:revoke", label: "Certificates: Revoke" },
  { id: "templates:read", label: "Templates: Read" },
  { id: "templates:manage", label: "Templates: Manage" },
  { id: "imports:read", label: "Imports: Read" },
  { id: "imports:create", label: "Imports: Create" },
  { id: "issuance:read", label: "Issuance: Read" },
  { id: "issuance:create", label: "Issuance: Create" },
  { id: "credentials:read", label: "Credentials: Read" },
  { id: "credentials:create", label: "Credentials: Create" },
  { id: "webhooks:read", label: "Webhooks: Read" },
  { id: "webhooks:manage", label: "Webhooks: Manage" },
  { id: "email:read", label: "Email: Read" },
  { id: "email:send", label: "Email: Send" },
];

// ─── Copy button ──────────────────────────────────────────────────────────────
function CopyButton({ value, className = "", label = "Copy to clipboard" }: { value: string; className?: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button onClick={copy} aria-label={label} title={label} className={`p-1.5 rounded-lg text-gray-400 hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)] transition-colors ${className}`}>
      {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

// ─── API Key card ──────────────────────────────────────────────────────────────
function ApiKeyCard({ apiKey, onRevoke, onDelete }: { apiKey: ApiKey; onRevoke: (id: string) => void; onDelete: (id: string) => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const relTime = formatRelativeTime;

  const displayKey = `${apiKey.key_prefix}${"•".repeat(20)}${apiKey.last_four}`;
  const isRevoked = apiKey.status === "revoked";

  return (
    <div className={`bg-white rounded-2xl border shadow-xs p-5 transition-all ${isRevoked ? "border-gray-200 opacity-75" : "border-[var(--color-border)] hover:shadow-sm"}`}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[14px] font-bold text-[var(--color-text)]">{apiKey.name}</h3>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${isRevoked ? "bg-red-50 text-red-600 border-red-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
              {isRevoked ? "REVOKED" : "ACTIVE"}
            </span>
          </div>
          <p className="text-[11px] text-[var(--color-text-tertiary)] mt-0.5" suppressHydrationWarning>Created {relTime(apiKey.created_at)}{apiKey.last_used_at ? ` · Last used ${relTime(apiKey.last_used_at)}` : " · Never used"}</p>
        </div>
        <div className="relative">
          <button
            onClick={() => setMenuOpen(o => !o)}
            aria-label={`Actions for ${apiKey.name}`}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-full mt-1 z-20 w-40 bg-white border border-[var(--color-border)] rounded-xl shadow-lg py-1.5">
                {!isRevoked ? (
                  <button onClick={() => { setMenuOpen(false); onRevoke(apiKey.id); }} className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-amber-700 hover:bg-amber-50">
                    <Trash2 className="w-3.5 h-3.5" />Revoke Key
                  </button>
                ) : null}
                <button onClick={() => { setMenuOpen(false); onDelete(apiKey.id); }} className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-red-600 hover:bg-red-50">
                  <Trash2 className="w-3.5 h-3.5" />Delete Key
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Key display */}
      <div className="flex items-center gap-2 p-3 bg-gray-900 rounded-xl mb-3" title="Plaintext API keys are only shown once when created">
        <code className="flex-1 text-[12px] font-mono text-emerald-400 truncate">
          {displayKey}
        </code>
        <CopyButton value={displayKey} label={`Copy key prefix for ${apiKey.name}`} className="!text-gray-500 !hover:text-gray-300" />
      </div>

      {/* Scopes */}
      <div className="flex flex-wrap gap-1">
        {apiKey.scopes.map(s => (
          <span key={s} className="text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-100 px-1.5 py-0.5 rounded">{s}</span>
        ))}
      </div>
    </div>
  );
}

// ─── Webhook card ──────────────────────────────────────────────────────────────
function WebhookCard({ wh, onDelete, onToggle, onTest, onRotateSecret }: {
  wh: WebhookType;
  onDelete: (id: string) => void;
  onToggle: (id: string) => void;
  onTest: (id: string) => void;
  onRotateSecret: (id: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const relTime = formatRelativeTime;

  return (
    <div className={`bg-white rounded-2xl border shadow-xs p-5 hover:shadow-sm transition-all ${wh.status === "inactive" ? "opacity-70" : ""}`}
      style={{ borderColor: "var(--color-border)" }}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${wh.status === "active" ? "bg-blue-50" : "bg-gray-50"}`}>
            <Webhook className={`w-4 h-4 ${wh.status === "active" ? "text-blue-600" : "text-gray-400"}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[13px] font-bold text-[var(--color-text)]">{wh.name}</h3>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${wh.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-gray-50 text-gray-500 border-gray-200"}`}>
                {wh.status === "active" ? "ACTIVE" : "PAUSED"}
              </span>
            </div>
            <p className="text-[11px] text-[var(--color-text-tertiary)] truncate max-w-[220px]">{wh.url}</p>
          </div>
        </div>
        <div className="relative">
          <button onClick={() => setMenuOpen(o => !o)} aria-label={`Actions for webhook ${wh.name}`} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-full mt-1 z-20 w-40 bg-white border border-[var(--color-border)] rounded-xl shadow-lg py-1.5">
                <button onClick={() => { setMenuOpen(false); onTest(wh.id); }} className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-[var(--color-text)] hover:bg-gray-50">
                  <Zap className="w-3.5 h-3.5 text-gray-400" />Test
                </button>
                <button onClick={() => { setMenuOpen(false); onToggle(wh.id); }} className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-[var(--color-text)] hover:bg-gray-50">
                  <RotateCcw className="w-3.5 h-3.5 text-gray-400" />{wh.status === "active" ? "Pause" : "Enable"}
                </button>
                <button onClick={() => { setMenuOpen(false); onRotateSecret(wh.id); }} className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-[var(--color-text)] hover:bg-gray-50">
                  <Key className="w-3.5 h-3.5 text-gray-400" />Rotate Secret
                </button>
                <div className="border-t border-[var(--color-border)] my-1" />
                <button onClick={() => { setMenuOpen(false); onDelete(wh.id); }} className="flex items-center gap-2 w-full px-3.5 py-2 text-[13px] text-red-600 hover:bg-red-50">
                  <Trash2 className="w-3.5 h-3.5" />Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Events */}
      <div className="flex flex-wrap gap-1 mb-3">
        {wh.events.map(e => (
          <span key={e} className="text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded">{e}</span>
        ))}
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between text-[11px] text-[var(--color-text-tertiary)] pt-3 border-t border-[var(--color-border)]">
        <span suppressHydrationWarning>{wh.last_triggered_at ? `Last fired ${relTime(wh.last_triggered_at)}` : "Never triggered"}</span>
        <span className={`font-bold ${wh.success_rate >= 95 ? "text-emerald-600" : wh.success_rate >= 80 ? "text-amber-600" : wh.last_triggered_at ? "text-red-500" : "text-gray-400"}`}>
          {wh.last_triggered_at ? `${wh.success_rate}% success` : "No deliveries yet"}
        </span>
      </div>
    </div>
  );
}

// ─── Create Key Modal ─────────────────────────────────────────────────────────
function CreateKeyModal({ onClose, onCreated }: { onClose: () => void; onCreated: (k: ApiKey & { key?: string; full_key?: string }) => void }) {
  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>(["certificates:read", "certificates:create"]);
  const [loading, setLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [created, setCreated] = useState<(ApiKey & { key?: string; full_key?: string }) | null>(null);

  const toggleScope = (s: string) => setSelectedScopes(p => p.includes(s) ? p.filter(x => x !== s) : [...p, s]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setModalError(null);
    try {
      if (tokenStorage.isDemoMode()) {
        const mock: ApiKey & { full_key?: string } = {
          id: `key-${Date.now()}`, name, key_prefix: "cf_live_", last_four: Math.random().toString(36).substring(2, 6),
          scopes: selectedScopes, status: "active", created_at: new Date().toISOString(),
          full_key: `cf_demo_${Array.from({ length: 24 }, () => Math.random().toString(36)[2]).join("")}`,
        };
        setCreated(mock);
      } else {
        const res = await api.developer.createApiKey({ name, scopes: selectedScopes });
        setCreated(res);
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to create API key.");
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    const plaintextKey = created.key || created.full_key || "";
    return (
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-[var(--color-border)] p-6">
          <div className="text-center mb-5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            </div>
            <h2 className="text-[17px] font-bold text-[var(--color-text)]">API Key Created</h2>
            <p className="text-[13px] text-[var(--color-text-secondary)] mt-1">Copy this key now — you won&apos;t be able to see it again.</p>
          </div>
          <div className="flex items-center gap-2 p-3 bg-gray-900 rounded-xl mb-4">
            <code className="flex-1 text-[11px] font-mono text-emerald-400 break-all">{plaintextKey}</code>
            <CopyButton value={plaintextKey} className="!text-gray-500" />
          </div>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[12px] text-amber-700 flex items-start gap-2 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
            <span>This key will not be shown again. Store it securely in your environment variables.</span>
          </div>
          <Button className="w-full justify-center" onClick={() => { onCreated(created); onClose(); }}>Done</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-[var(--color-border)]">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--color-border)]">
          <div><h2 className="text-[17px] font-bold text-[var(--color-text)]">Create API Key</h2><p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">Scoped live API credential</p></div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 text-[20px] leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {modalError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12px] text-red-700">
              {modalError}
            </div>
          )}
          <div>
            <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">Key Name <span className="text-red-500">*</span></label>
            <input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Production API Key"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] focus:bg-white transition-colors" />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[var(--color-text)] mb-2">Scopes</label>
            <div className="grid grid-cols-2 gap-1.5">
              {SCOPES.map(s => (
                <label key={s.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-all ${selectedScopes.includes(s.id) ? "border-[var(--color-primary)] bg-[var(--color-primary-subtle)]" : "border-[var(--color-border)] hover:bg-gray-50"}`}>
                  <input type="checkbox" checked={selectedScopes.includes(s.id)} onChange={() => toggleScope(s.id)} className="rounded text-[var(--color-primary)]" />
                  <span className="text-[11px] font-mono text-[var(--color-text)]">{s.id}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-[var(--color-border)] text-[13px] font-semibold text-[var(--color-text-secondary)] hover:bg-gray-50">Cancel</button>
            <Button type="submit" loading={loading} disabled={!name || selectedScopes.length === 0} className="flex-1 justify-center"><Key className="w-3.5 h-3.5 mr-1.5" />Create Key</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Create Webhook Modal ──────────────────────────────────────────────────────
function CreateWebhookModal({ onClose, onCreated }: { onClose: () => void; onCreated: (w: WebhookType & { secret?: string }) => void }) {
  const [form, setForm] = useState({ name: "", url: "" });
  const [selectedEvents, setSelectedEvents] = useState<string[]>(["certificate.issued"]);
  const [loading, setLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [createdWh, setCreatedWh] = useState<(WebhookType & { secret?: string }) | null>(null);

  const toggleEvent = (e: string) => setSelectedEvents(p => p.includes(e) ? p.filter(x => x !== e) : [...p, e]);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setLoading(true);
    setModalError(null);
    try {
      if (tokenStorage.isDemoMode()) {
        const mock = { id: `wh-${Date.now()}`, name: form.name, url: form.url, events: selectedEvents, status: "active" as const, secret_prefix: "whsec_", created_at: new Date().toISOString(), success_rate: 0 };
        onCreated(mock);
        onClose();
      } else {
        const res = await api.developer.createWebhook({ name: form.name, url: form.url, events: selectedEvents });
        onCreated(res);
        if (res.secret) {
          setCreatedWh(res);
        } else {
          onClose();
        }
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to create webhook.");
    } finally {
      setLoading(false);
    }
  };

  if (createdWh?.secret) {
    return (
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-[var(--color-border)] p-6">
          <h2 className="text-[17px] font-bold text-[var(--color-text)] mb-1">Webhook Signing Secret</h2>
          <p className="text-[13px] text-[var(--color-text-secondary)] mb-4">Save this HMAC-SHA256 signing secret now — it will not be displayed again.</p>
          <div className="flex items-center gap-2 p-3 bg-gray-900 rounded-xl mb-4">
            <code className="flex-1 text-[11px] font-mono text-emerald-400 break-all">{createdWh.secret}</code>
            <CopyButton value={createdWh.secret} className="!text-gray-500" />
          </div>
          <Button className="w-full justify-center" onClick={onClose}>Done</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-[var(--color-border)]">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--color-border)]">
          <div><h2 className="text-[17px] font-bold text-[var(--color-text)]">Create Webhook</h2><p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">HMAC-SHA256 signed event endpoint</p></div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 text-[20px] leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {modalError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12px] text-red-700">
              {modalError}
            </div>
          )}
          {[
            { key: "name", label: "Webhook Name", placeholder: "e.g. Slack Notifications" },
            { key: "url", label: "Endpoint URL", placeholder: "https://your-server.com/webhook" },
          ].map(({ key, label, placeholder }) => (
            <div key={key}>
              <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">{label} <span className="text-red-500">*</span></label>
              <input required value={(form as any)[key]} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} placeholder={placeholder}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] focus:bg-white transition-colors" />
            </div>
          ))}
          <div>
            <label className="block text-[12px] font-bold text-[var(--color-text)] mb-2">Events to subscribe</label>
            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
              {WEBHOOK_EVENTS.map(e => (
                <label key={e} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-all ${selectedEvents.includes(e) ? "border-[var(--color-primary)] bg-[var(--color-primary-subtle)]" : "border-[var(--color-border)] hover:bg-gray-50"}`}>
                  <input type="checkbox" checked={selectedEvents.includes(e)} onChange={() => toggleEvent(e)} className="rounded text-[var(--color-primary)]" />
                  <span className="text-[11px] font-mono text-[var(--color-text)]">{e}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-[var(--color-border)] text-[13px] font-semibold text-[var(--color-text-secondary)] hover:bg-gray-50">Cancel</button>
            <Button type="submit" loading={loading} disabled={!form.name || !form.url || selectedEvents.length === 0} className="flex-1 justify-center"><Webhook className="w-3.5 h-3.5 mr-1.5" />Create</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
type DevTab = "keys" | "webhooks" | "logs" | "docs";
const BASE_URL = `${API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "")}/api/v1`;

const CODE_SAMPLES: Record<string, string> = {
  curl: `curl -X POST ${BASE_URL}/certificates/generate \\
  -H "Authorization: Bearer ck_live_••••••••••••••••••••••••••••••••" \\
  -H "Content-Type: application/json" \\
  -d '{
    "template_version_id": "ver_abc123",
    "recipient": {
      "name": "Atul Kumar",
      "email": "atul@example.com"
    },
    "data": {
      "program_name": "ML Workshop",
      "issue_date": "2026-09-29"
    }
  }'`,
  python: `import requests

response = requests.post(
    "${BASE_URL}/certificates/generate",
    headers={"Authorization": "Bearer ck_live_••••••••••••••••••••••••••••••••"},
    json={
        "template_version_id": "ver_abc123",
        "recipient": {
            "name": "Atul Kumar",
            "email": "atul@example.com",
        },
        "data": {
            "program_name": "ML Workshop",
            "issue_date": "2026-09-29",
        },
    },
)

print(response.json()["data"]["verification_url"])`,
  node: `const res = await fetch("${BASE_URL}/certificates/generate", {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${process.env.CERTIFLOW_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    template_id: "tmpl_abc123",
    recipient: { name: "Atul Kumar", email: "atul@example.com" },
    data: { program_name: "ML Workshop", issue_date: "2026-09-29" },
  }),
});

const { data } = await res.json();
console.log(data.verification_url);`,
};

export default function DeveloperPage() {
  const [tab, setTab] = useState<DevTab>("keys");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [rotatedSecret, setRotatedSecret] = useState<string | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookType[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<WebhookLog[]>([]);
  const [usageSummary, setUsageSummary] = useState<{
    period: string;
    total_requests: number;
    successful_2xx: number;
    client_errors_4xx: number;
    server_errors_5xx: number;
    rate_limited_429: number;
    average_latency_ms: number;
    by_endpoint: Array<Record<string, any>>;
  } | null>(null);
  const [showCreateKey, setShowCreateKey] = useState(false);
  const [showCreateWh, setShowCreateWh] = useState(false);
  const [codeLang, setCodeLang] = useState<"curl" | "python" | "node">("curl");

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    if (tokenStorage.isDemoMode()) {
      setApiKeys(DEMO_KEYS);
      setWebhooks(DEMO_WEBHOOKS);
      setWebhookLogs([]);
      setUsageSummary(null);
      setLoading(false);
      return;
    }

    try {
      const [kRes, wRes, uRes] = await Promise.allSettled([
        api.developer.listApiKeys(),
        api.developer.listWebhooks(),
        api.developer.getApiUsage(),
      ]);

      const errParts: string[] = [];
      if (kRes.status === "fulfilled") {
        setApiKeys((kRes.value as any)?.items || (Array.isArray(kRes.value) ? kRes.value : []));
      } else {
        setApiKeys([]);
        errParts.push("API keys");
      }

      let whList: WebhookType[] = [];
      if (wRes.status === "fulfilled") {
        whList = (wRes.value as any)?.items || (Array.isArray(wRes.value) ? wRes.value : []);
        setWebhooks(whList);
      } else {
        setWebhooks([]);
        errParts.push("webhooks");
      }

      if (uRes.status === "fulfilled") {
        setUsageSummary(uRes.value);
      } else {
        setUsageSummary(null);
      }

      if (whList.length > 0) {
        const logRes = await Promise.allSettled(
          whList.slice(0, 5).map(w => api.developer.listWebhookLogs(w.id))
        );
        const merged = logRes
          .filter((r): r is PromiseFulfilledResult<WebhookLog[]> => r.status === "fulfilled")
          .flatMap(r => r.value)
          .sort((a, b) => new Date(b.delivered_at || 0).getTime() - new Date(a.delivered_at || 0).getTime());
        setWebhookLogs(merged);
      } else {
        setWebhookLogs([]);
      }

      if (errParts.length > 0) {
        setErrorMsg(`Failed to load ${errParts.join(" and ")} from the server.`);
      }
    } catch (err) {
      setApiKeys([]);
      setWebhooks([]);
      setWebhookLogs([]);
      setErrorMsg(err instanceof Error ? err.message : "Failed to load developer settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRevokeKey = async (id: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (!tokenStorage.isDemoMode()) {
        await api.developer.revokeApiKey(id);
      }
      setApiKeys(prev => prev.map(k => k.id === id ? { ...k, status: "revoked" as const } : k));
      setStatusMsg("API key revoked.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to revoke API key.");
    }
  };

  const handleDeleteKey = async (id: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (!tokenStorage.isDemoMode()) {
        await api.developer.deleteApiKey(id);
      }
      setApiKeys(prev => prev.filter(k => k.id !== id));
      setStatusMsg("API key deleted.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete API key.");
    }
  };

  const handleDeleteWh = async (id: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (!tokenStorage.isDemoMode()) {
        await api.developer.deleteWebhook(id);
      }
      setWebhooks(prev => prev.filter(w => w.id !== id));
      setStatusMsg("Webhook endpoint deleted.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete webhook.");
    }
  };

  const handleToggleWh = async (id: string) => {
    const wh = webhooks.find(w => w.id === id);
    if (!wh) return;
    setErrorMsg(null);
    const newStatus = wh.status === "active" ? "inactive" : "active";
    try {
      if (!tokenStorage.isDemoMode()) {
        await api.developer.updateWebhook(id, { status: newStatus });
      }
      setWebhooks(prev => prev.map(w => w.id === id ? { ...w, status: newStatus as "active" | "inactive" } : w));
      setStatusMsg(`Webhook ${newStatus === "active" ? "enabled" : "paused"}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update webhook status.");
    }
  };

  const handleTestWh = async (id: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (tokenStorage.isDemoMode()) {
        setStatusMsg("Simulated test webhook delivery completed.");
        return;
      }
      const res = await api.developer.testWebhook(id);
      setStatusMsg(res.message || `Test delivery finished${res.http_status ? ` (HTTP ${res.http_status})` : ""}.`);
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Test webhook delivery failed.");
    }
  };

  const handleRotateSecret = async (id: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (tokenStorage.isDemoMode()) return;
      const res = await api.developer.rotateWebhookSecret(id);
      if (res.secret) {
        setRotatedSecret(res.secret);
        setStatusMsg("Webhook signing secret rotated.");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to rotate webhook signing secret.");
    }
  };

  const TAB_DEFS: { id: DevTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "keys", label: "API Keys", icon: Key },
    { id: "webhooks", label: "Webhooks", icon: Webhook },
    { id: "logs", label: "Usage Logs", icon: Activity },
    { id: "docs", label: "Quick Start", icon: Terminal },
  ];

const BASE_DEV_LOG_TIME = new Date("2026-09-29T12:00:00.000Z").getTime();
const STATIC_DEMO_LOGS = Array.from({ length: 10 }, (_, i) => ({
  id: `log-${i}`,
  method: ["POST", "GET", "POST", "DELETE", "GET"][i % 5],
  path: ["/api/v1/certificates", "/api/v1/certificates/cert-123", "/api/v1/issuance-jobs", "/api/v1/certificates/cert-456", "/api/v1/templates"][i % 5],
  status: [201, 200, 202, 200, 200][i % 5],
  latency: [124, 88, 210, 95, 142, 115, 92, 180, 89, 134][i],
  key_prefix: "cf_live_••••7j2k",
  at: new Date(BASE_DEV_LOG_TIME - i * 900000).toISOString(),
}));

  const relTime = formatRelativeTime;

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-screen-2xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--color-text)] tracking-tight">Developer Portal</h1>
          <p className="text-[14px] text-[var(--color-text-secondary)] mt-0.5">API keys, webhooks, request logs, and integration guides</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />Refresh
          </Button>
          {tab === "keys" && <Button size="sm" onClick={() => setShowCreateKey(true)}><Plus className="w-4 h-4 mr-1.5" />New API Key</Button>}
          {tab === "webhooks" && <Button size="sm" onClick={() => setShowCreateWh(true)}><Plus className="w-4 h-4 mr-1.5" />New Webhook</Button>}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-[12px] font-semibold hover:underline">Dismiss</button>
        </div>
      )}
      {statusMsg && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-700">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="text-[12px] font-semibold hover:underline">Dismiss</button>
        </div>
      )}
      {rotatedSecret && (
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-[12px] text-amber-800 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold">New Webhook Signing Secret (save now — shown once)</span>
            <button onClick={() => setRotatedSecret(null)} className="font-semibold hover:underline">Hide</button>
          </div>
          <div className="flex items-center gap-2 bg-gray-900 rounded-lg px-3 py-2">
            <code className="flex-1 font-mono text-emerald-400 break-all">{rotatedSecret}</code>
            <CopyButton value={rotatedSecret} className="!text-gray-400" />
          </div>
        </div>
      )}

      {/* Base URL */}
      <div className="flex items-center gap-3 bg-gray-900 px-4 py-3 rounded-xl text-[12px]">
        <Globe className="w-4 h-4 text-gray-400 shrink-0" />
        <span className="text-gray-400 font-medium">Base URL:</span>
        <code className="text-emerald-400 font-mono flex-1">{BASE_URL}</code>
        <CopyButton value={BASE_URL} />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-0.5 bg-gray-100/70 rounded-xl p-1 w-fit flex-wrap">
        {TAB_DEFS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition-all ${tab === t.id ? "bg-white text-[var(--color-text)] shadow-sm" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"}`}>
            <t.icon className="w-3.5 h-3.5" />{t.label}
          </button>
        ))}
      </div>

      {/* ── API Keys tab ─────────────────────────────────────────────── */}
      {tab === "keys" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {loading ? [1, 2].map(i => <div key={i} className="bg-white rounded-2xl border border-[var(--color-border)] p-5"><Skeleton className="h-32" /></div>) :
            apiKeys.map(k => <ApiKeyCard key={k.id} apiKey={k} onRevoke={handleRevokeKey} onDelete={handleDeleteKey} />)}
          <button onClick={() => setShowCreateKey(true)}
            className="bg-white rounded-2xl border-2 border-dashed border-[var(--color-border)] hover:border-indigo-400 hover:bg-indigo-50/20 transition-all group flex flex-col items-center justify-center gap-3 py-12 min-h-[140px]">
            <div className="w-10 h-10 rounded-xl border-2 border-dashed border-gray-200 group-hover:border-indigo-400 flex items-center justify-center transition-colors">
              <Plus className="w-5 h-5 text-gray-400 group-hover:text-indigo-500" />
            </div>
            <p className="text-[13px] font-bold text-[var(--color-text-secondary)] group-hover:text-indigo-600">Create New API Key</p>
          </button>
        </div>
      )}

      {/* ── Webhooks tab ─────────────────────────────────────────────── */}
      {tab === "webhooks" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {loading ? [1, 2].map(i => <div key={i} className="bg-white rounded-2xl border border-[var(--color-border)] p-5"><Skeleton className="h-28" /></div>) :
            webhooks.map(w => <WebhookCard key={w.id} wh={w} onDelete={handleDeleteWh} onToggle={handleToggleWh} onTest={handleTestWh} onRotateSecret={handleRotateSecret} />)}
          <button onClick={() => setShowCreateWh(true)}
            className="bg-white rounded-2xl border-2 border-dashed border-[var(--color-border)] hover:border-blue-400 hover:bg-blue-50/20 transition-all group flex flex-col items-center justify-center gap-3 py-12 min-h-[140px]">
            <div className="w-10 h-10 rounded-xl border-2 border-dashed border-gray-200 group-hover:border-blue-400 flex items-center justify-center transition-colors">
              <Plus className="w-5 h-5 text-gray-400 group-hover:text-blue-500" />
            </div>
            <p className="text-[13px] font-bold text-[var(--color-text-secondary)] group-hover:text-blue-600">Create Webhook</p>
          </button>
        </div>
      )}

      {/* ── Logs tab ─────────────────────────────────────────────────── */}
      {tab === "logs" && (
        <div className="space-y-5">
          {tokenStorage.isDemoMode() ? (
            <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--color-border)] grid grid-cols-12 gap-3 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)] bg-gray-50">
                <span className="col-span-1">Method</span>
                <span className="col-span-4">Path</span>
                <span className="col-span-1 text-center">Status</span>
                <span className="col-span-2 text-right">Latency</span>
                <span className="col-span-2">Key</span>
                <span className="col-span-2 text-right">Time</span>
              </div>
              <div className="divide-y divide-[var(--color-border)]">
                {STATIC_DEMO_LOGS.map(log => (
                  <div key={log.id} className="px-5 py-3 grid grid-cols-12 gap-3 items-center hover:bg-gray-50/50 transition-colors font-mono text-[12px]">
                    <span className={`col-span-1 font-bold text-[11px] ${log.method === "POST" ? "text-blue-600" : log.method === "DELETE" ? "text-red-600" : "text-emerald-600"}`}>{log.method}</span>
                    <span className="col-span-4 text-[var(--color-text)] truncate">{log.path}</span>
                    <span className={`col-span-1 text-center font-bold ${log.status < 300 ? "text-emerald-600" : "text-red-600"}`}>{log.status}</span>
                    <span className="col-span-2 text-right text-[var(--color-text-secondary)]">{log.latency}ms</span>
                    <span className="col-span-2 text-[var(--color-text-tertiary)] text-[11px] truncate">{log.key_prefix}</span>
                    <span className="col-span-2 text-right text-[var(--color-text-tertiary)] text-[11px]" suppressHydrationWarning>{formatRelativeTime(log.at)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-[var(--color-border)] p-4">
                  <p className="text-[11px] font-bold uppercase text-[var(--color-text-tertiary)]">Total Requests</p>
                  <p className="text-[22px] font-bold text-[var(--color-text)] mt-1">{usageSummary?.total_requests ?? 0}</p>
                </div>
                <div className="bg-white rounded-2xl border border-[var(--color-border)] p-4">
                  <p className="text-[11px] font-bold uppercase text-[var(--color-text-tertiary)]">2xx Success</p>
                  <p className="text-[22px] font-bold text-emerald-600 mt-1">{usageSummary?.successful_2xx ?? 0}</p>
                </div>
                <div className="bg-white rounded-2xl border border-[var(--color-border)] p-4">
                  <p className="text-[11px] font-bold uppercase text-[var(--color-text-tertiary)]">4xx / 5xx Errors</p>
                  <p className="text-[22px] font-bold text-amber-600 mt-1">{(usageSummary?.client_errors_4xx ?? 0) + (usageSummary?.server_errors_5xx ?? 0)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-[var(--color-border)] p-4">
                  <p className="text-[11px] font-bold uppercase text-[var(--color-text-tertiary)]">Avg Latency</p>
                  <p className="text-[22px] font-bold text-[var(--color-text)] mt-1">{Math.round(usageSummary?.average_latency_ms ?? 0)} ms</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between bg-gray-50">
                  <span className="text-[12px] font-bold text-[var(--color-text)]">Recent Webhook Deliveries</span>
                  <span className="text-[11px] text-[var(--color-text-tertiary)]">{webhookLogs.length} events</span>
                </div>
                {webhookLogs.length === 0 ? (
                  <div className="px-5 py-12 text-center text-[13px] text-[var(--color-text-secondary)]">
                    No webhook deliveries recorded yet. Trigger a test event or emit certificates to view live delivery telemetry.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {webhookLogs.map(log => (
                      <div key={log.id} className="px-5 py-3 grid grid-cols-12 gap-3 items-center font-mono text-[12px]">
                        <span className="col-span-4 text-[var(--color-text)] truncate">{log.event}</span>
                        <span className={`col-span-2 font-bold ${log.success ? "text-emerald-600" : "text-red-600"}`}>
                          {log.status_code ?? (log.success ? "OK" : "ERR")}
                        </span>
                        <span className="col-span-2 text-right text-[var(--color-text-secondary)]">{log.duration_ms ? `${log.duration_ms}ms` : "—"}</span>
                        <span className="col-span-2 text-center text-[var(--color-text-tertiary)]">Attempt {log.attempts}</span>
                        <span className="col-span-2 text-right text-[var(--color-text-tertiary)] text-[11px]" suppressHydrationWarning>{log.delivered_at ? relTime(log.delivered_at) : "—"}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Docs / Quick Start tab ────────────────────────────────────── */}
      {tab === "docs" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-6">
              <h3 className="text-[15px] font-bold text-[var(--color-text)] mb-1">Issue a Certificate</h3>
              <p className="text-[13px] text-[var(--color-text-secondary)] mb-4">Make a single POST request to generate and deliver a certificate.</p>
              <div className="flex items-center gap-1 mb-3">
                {(["curl", "python", "node"] as const).map(l => (
                  <button key={l} onClick={() => setCodeLang(l)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all ${codeLang === l ? "bg-gray-900 text-white" : "text-[var(--color-text-secondary)] hover:bg-gray-100"}`}>
                    {l === "curl" ? "cURL" : l === "python" ? "Python" : "Node.js"}
                  </button>
                ))}
              </div>
              <div className="relative">
                <pre className="bg-gray-900 rounded-xl p-4 text-[11px] font-mono text-gray-300 overflow-x-auto leading-relaxed">{CODE_SAMPLES[codeLang]}</pre>
                <CopyButton value={CODE_SAMPLES[codeLang]} label="Copy code example" className="absolute top-3 right-3 !text-gray-400 hover:!text-white" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-6">
              <h3 className="text-[15px] font-bold text-[var(--color-text)] mb-4">Common Endpoints</h3>
              <div className="space-y-2">
                {[
                  { method: "GET", path: "/certificates", desc: "List all certificates" },
                  { method: "POST", path: "/certificates/generate", desc: "Generate a single certificate" },
                  { method: "GET", path: "/certificates/:id", desc: "Get certificate details" },
                  { method: "POST", path: "/certificates/:id/revoke", desc: "Revoke a certificate" },
                  { method: "POST", path: "/issuance-jobs", desc: "Start a bulk issuance job" },
                  { method: "GET", path: "/issuance-jobs/:id/progress", desc: "Poll job progress" },
                  { method: "GET", path: "/templates", desc: "List available templates" },
                  { method: "POST", path: "/imports", desc: "Upload a CSV import" },
                ].map(({ method, path, desc }) => (
                  <div key={path} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50 transition-colors">
                    <span className={`text-[10px] font-bold w-12 text-center px-1 py-0.5 rounded shrink-0 ${method === "GET" ? "bg-emerald-100 text-emerald-700" : method === "POST" ? "bg-blue-100 text-blue-700" : "bg-red-100 text-red-700"}`}>{method}</span>
                    <code className="text-[12px] font-mono text-[var(--color-text)]">{BASE_URL}{path}</code>
                    <span className="text-[12px] text-[var(--color-text-tertiary)] ml-auto hidden sm:block">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right sidebar */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-5">
              <h4 className="text-[14px] font-bold text-[var(--color-text)] mb-3">Authentication</h4>
              <p className="text-[12px] text-[var(--color-text-secondary)] mb-3">All API requests require a Bearer token in the Authorization header.</p>
              <div className="bg-gray-900 rounded-lg p-3">
                <code className="text-[11px] font-mono text-emerald-400">Authorization: Bearer {"<YOUR_API_KEY>"}</code>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-5">
              <h4 className="text-[14px] font-bold text-[var(--color-text)] mb-3">Webhook Signature</h4>
              <p className="text-[12px] text-[var(--color-text-secondary)] mb-3">Verify webhooks using HMAC-SHA256. Check the <code className="text-[11px] bg-gray-100 px-1 py-0.5 rounded">X-CertiFlow-Signature</code> header.</p>
              <div className="bg-gray-900 rounded-lg p-3">
                <code className="text-[11px] font-mono text-gray-300 leading-relaxed whitespace-pre-wrap">{`import hmac, hashlib

sig = hmac.new(
  secret.encode(),
  payload,
  hashlib.sha256
).hexdigest()`}</code>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-5">
              <h4 className="text-[14px] font-bold text-[var(--color-text)] mb-3">Rate Limits</h4>
              <div className="space-y-2">
                {[["Certificates", "500 / min"], ["Bulk Jobs", "10 / min"], ["Verifications", "2000 / min"]].map(([label, limit]) => (
                  <div key={label} className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--color-text-secondary)]">{label}</span>
                    <span className="font-bold text-[var(--color-text)] font-mono">{limit}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreateKey && <CreateKeyModal onClose={() => setShowCreateKey(false)} onCreated={k => { setApiKeys(prev => [{ ...k, full_key: undefined } as ApiKey, ...prev]); }} />}
      {showCreateWh && <CreateWebhookModal onClose={() => setShowCreateWh(false)} onCreated={w => setWebhooks(prev => [w, ...prev])} />}
    </div>
  );
}
