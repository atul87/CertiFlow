"use client";

import { useState, useEffect, useCallback } from "react";
import {
  User,
  Building2,
  Globe,
  Bell,
  Shield,
  Palette,
  Trash2,
  Save,
  RefreshCw,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Copy,
  AlertTriangle,
  Lock,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { api, tokenStorage } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/date";
import { useAuth } from "@/features/auth/auth-guard";
import { useOrganization } from "@/features/organization/organization-context";

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-gray-100 rounded-lg ${className}`} />;
}

type SettingsTab = "profile" | "organization" | "notifications" | "security" | "appearance" | "danger";

const TABS: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "organization", label: "Organization", icon: Building2 },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "danger", label: "Danger Zone", icon: AlertTriangle },
];

// ─── Save toast ───────────────────────────────────────────────────────────────
function SaveToast({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-gray-900 text-white text-[13px] font-semibold px-4 py-3 rounded-2xl shadow-xl"
    >
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      Settings saved successfully
    </div>
  );
}

// ─── Section wrapper ──────────────────────────────────────────────────────────
function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--color-border)]">
        <h3 className="text-[15px] font-bold text-[var(--color-text)]">{title}</h3>
        {description && <p className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">{description}</p>}
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  );
}

// ─── Text input ───────────────────────────────────────────────────────────────
function Field({ label, value, onChange, type = "text", placeholder = "", hint = "", disabled = false }: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; placeholder?: string; hint?: string; disabled?: boolean;
}) {
  return (
    <div>
      <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] focus:bg-white transition-colors disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
      />
      {hint && <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1.5">{hint}</p>}
    </div>
  );
}

// ─── Toggle ───────────────────────────────────────────────────────────────────
function Toggle({ label, description, checked, onChange }: {
  label: string; description?: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 border-b border-[var(--color-border)] last:border-0">
      <div>
        <p className="text-[13px] font-semibold text-[var(--color-text)]">{label}</p>
        {description && <p className="text-[12px] text-[var(--color-text-tertiary)] mt-0.5">{description}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        role="switch"
        aria-checked={checked}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 mt-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30 ${checked ? "bg-[var(--color-primary)]" : "bg-gray-200"}`}
      >
        <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`} />
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
interface SessionItem {
  id: string;
  device: string;
  ip: string;
  location: string;
  last_active: string;
  current: boolean;
}

export default function SettingsPage() {
  const { refreshUser } = useAuth();
  const { refreshOrganizations } = useOrganization();
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState<"profile" | "organization" | "password" | "notifications" | "appearance" | null>(null);
  const [showSaved, setShowSaved] = useState(false);
  const [copiedCname, setCopiedCname] = useState(false);
  const [showSslStatus, setShowSslStatus] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  // Profile state
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
    location: "",
    bio: "",
    avatar_url: "",
  });

  // Organization state
  const [org, setOrg] = useState({
    name: "",
    slug: "",
    website: "",
    description: "",
    contact_email: "",
    logo_url: "",
    domain: "",
  });

  // Notification prefs
  const [notifPrefs, setNotifPrefs] = useState({
    job_completed: true,
    job_failed: true,
    certificate_verified: false,
    email_bounced: true,
    quota_warning: true,
    team_joined: true,
    webhook_failed: true,
    new_invoice: false,
    product_updates: true,
    security_alerts: true,
  });

  // Security
  const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
  const [sessions, setSessions] = useState<SessionItem[]>([]);

  // Appearance
  const [appearance, setAppearance] = useState({
    theme: "light" as "light" | "dark" | "system",
    density: "normal" as "compact" | "normal" | "comfortable",
    date_format: "MMM D, YYYY",
    timezone: "Asia/Kolkata",
  });

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      setErrorMsg(null);
      if (tokenStorage.isDemoMode()) {
        if (!active) return;
        setProfile({
          name: "Demo Admin",
          email: "demo@certiflow.io",
          phone: "+91 98765 43210",
          location: "Bengaluru, India",
          bio: "Demo workspace administrator.",
          avatar_url: "",
        });
        setOrg({
          name: "Demo Workspace",
          slug: "demo-workspace",
          website: "https://certiflow.io",
          description: "Digital certificate and credential issuance platform.",
          contact_email: "hello@certiflow.io",
          logo_url: "",
          domain: "certiflow.io",
        });
        setSessions([
          { id: "s1", device: "Browser Session", ip: "127.0.0.1", location: "Local", last_active: new Date().toISOString(), current: true },
        ]);
        setLoading(false);
        return;
      }

      try {
        const [meRes, orgRes, sessRes] = await Promise.allSettled([
          api.auth.me(),
          api.organizations.getMe(),
          api.auth.listSessions(),
        ]);
        if (!active) return;

        if (meRes.status === "fulfilled" && meRes.value?.user) {
          const u: any = meRes.value.user;
          setProfile({
            name: u.name || "",
            email: u.email || "",
            phone: u.phone || "",
            location: u.location || "",
            bio: u.bio || "",
            avatar_url: u.avatar_url || "",
          });
        }
        if (orgRes.status === "fulfilled" && orgRes.value) {
          const o: any = orgRes.value;
          setOrg({
            name: o.name || "",
            slug: o.slug || "",
            website: o.website || "",
            description: o.description || "",
            contact_email: o.contact_email || "",
            logo_url: o.logo_url || "",
            domain: o.domain || "",
          });
        }
        if (sessRes.status === "fulfilled" && Array.isArray(sessRes.value)) {
          setSessions(
            sessRes.value.map((s, idx) => ({
              id: s.id,
              device: s.user_agent ? s.user_agent.slice(0, 48) : "Authenticated Session",
              ip: s.ip_address || "Unknown IP",
              location: "Active Session",
              last_active: s.created_at,
              current: idx === 0,
            }))
          );
        }
        try {
          const savedNotif = localStorage.getItem("certiflow_notif_prefs");
          if (savedNotif) setNotifPrefs(prev => ({ ...prev, ...JSON.parse(savedNotif) }));
          const savedApp = localStorage.getItem("certiflow_appearance");
          if (savedApp) setAppearance(prev => ({ ...prev, ...JSON.parse(savedApp) }));
        } catch {
          // ignore localStorage read failures
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load account settings.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSettings();
    return () => { active = false; };
  }, []);

  const flashSaved = () => {
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 3000);
  };

  const save = useCallback(async () => {
    const activeSection =
      tab === "profile" || tab === "organization" || tab === "notifications" || tab === "appearance"
        ? tab
        : "profile";
    setSavingSection(activeSection);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (!tokenStorage.isDemoMode()) {
        if (tab === "profile") {
          if (!profile.name.trim()) {
            throw new Error("Full Name is required.");
          }
          await api.auth.updateProfile({
            name: profile.name.trim(),
            phone: profile.phone.trim() || undefined,
            location: profile.location.trim() || undefined,
            bio: profile.bio.trim() || undefined,
            avatar_url: profile.avatar_url || undefined,
          });
          await refreshUser();
        } else if (tab === "organization") {
          if (!org.name.trim()) {
            throw new Error("Organization name is required.");
          }
          await api.organizations.update({
            name: org.name.trim(),
            website: org.website.trim() || undefined,
            description: org.description.trim() || undefined,
            contact_email: org.contact_email.trim() || undefined,
            domain: org.domain.trim() || undefined,
            logo_url: org.logo_url || undefined,
          });
          await refreshOrganizations();
        } else if (tab === "notifications") {
          localStorage.setItem("certiflow_notif_prefs", JSON.stringify(notifPrefs));
        } else if (tab === "appearance") {
          localStorage.setItem("certiflow_appearance", JSON.stringify(appearance));
        }
      }
      flashSaved();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSavingSection(null);
    }
  }, [tab, profile, org, notifPrefs, appearance, refreshUser, refreshOrganizations]);

  const handlePasswordUpdate = async () => {
    if (!passwords.current) {
      setErrorMsg("Please enter your current password.");
      return;
    }
    if (passwords.new.length < 8) {
      setErrorMsg("New password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Za-z]/.test(passwords.new) || !/\d/.test(passwords.new)) {
      setErrorMsg("New password must include both letters and numbers.");
      return;
    }
    if (passwords.new !== passwords.confirm) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }
    setSavingSection("password");
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (!tokenStorage.isDemoMode()) {
        await api.auth.changePassword({
          current_password: passwords.current,
          new_password: passwords.new,
        });
      }
      setPasswords({ current: "", new: "", confirm: "" });
      flashSaved();
      setStatusMsg("Password updated.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to change password.");
    } finally {
      setSavingSection(null);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setErrorMsg(null);
    try {
      if (!tokenStorage.isDemoMode()) {
        await api.auth.revokeSession(sessionId);
      }
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      setStatusMsg("Session revoked.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to revoke session.");
    }
  };

  const handleRevokeOtherSessions = async () => {
    setErrorMsg(null);
    try {
      if (!tokenStorage.isDemoMode()) {
        await api.auth.revokeOtherSessions();
      }
      setSessions(prev => prev.filter(s => s.current));
      setStatusMsg("All other sessions signed out.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to sign out other sessions.");
    }
  };

  const handleExportData = async () => {
    setErrorMsg(null);
    try {
      const [certsRes, tmplRes] = await Promise.all([
        api.certificates.list({ limit: 100 }).catch(() => ({ items: [] })),
        api.templates.list({ limit: 100 }).catch(() => ({ items: [] })),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        organization: org,
        templates: (tmplRes as any)?.items || [],
        certificates: (certsRes as any)?.items || [],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `certiflow-workspace-export-${org.slug || "data"}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMsg("Workspace data export downloaded.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to export organization data.");
    }
  };

  const relTime = formatRelativeTime;

  return (
    <div className="flex flex-col md:flex-row h-full">
      {/* ── Left nav ──────────────────────────────────────────────── */}
      <div className="w-52 shrink-0 border-r border-[var(--color-border)] bg-gray-50/50 p-4 hidden md:block">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)] mb-3 px-2">Settings</p>
        <nav className="space-y-0.5">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-[13px] font-semibold transition-all ${tab === t.id ? "bg-white text-[var(--color-text)] shadow-sm border border-[var(--color-border)]" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)] hover:bg-white"} ${t.id === "danger" ? "text-red-500 hover:text-red-600 mt-4" : ""}`}>
              <t.icon className={`w-4 h-4 shrink-0 ${t.id === "danger" ? "text-red-400" : ""}`} />
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Mobile tab bar */}
      <div className="md:hidden border-b border-[var(--color-border)] overflow-x-auto flex items-center gap-1 p-2 bg-gray-50/50 shrink-0">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold shrink-0 transition-all ${tab === t.id ? "bg-white text-[var(--color-text)] shadow-sm" : "text-[var(--color-text-secondary)]"}`}>
            <t.icon className="w-3.5 h-3.5" />{t.label}
          </button>
        ))}
      </div>

      {/* ── Content ───────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-5 max-w-2xl">
        {errorMsg && (
          <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700 flex items-center justify-between">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="text-[12px] font-semibold hover:underline">Dismiss</button>
          </div>
        )}
        {statusMsg && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-700 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg(null)} className="text-[12px] font-semibold hover:underline">Dismiss</button>
          </div>
        )}
        {loading && <Skeleton className="h-24 w-full" />}

        {/* ── Profile ── */}
        {tab === "profile" && (
          <>
            <Section title="Profile" description="Your personal details visible to teammates">
              <div className="space-y-4">
                {/* Avatar */}
                <div className="flex items-center gap-4 mb-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-2xl font-bold shrink-0 overflow-hidden">
                    {profile.avatar_url ? (
                      <img src={profile.avatar_url} alt={profile.name || "Profile avatar"} className="w-full h-full object-cover" />
                    ) : (
                      (profile.name || "U")[0].toUpperCase()
                    )}
                  </div>
                  <div>
                    <input
                      id="profile-avatar-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 500 * 1024) {
                          setErrorMsg("Avatar image must be 500 KB or smaller.");
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === "string") {
                            setProfile(p => ({ ...p, avatar_url: reader.result as string }));
                            setStatusMsg("Photo ready — click Save Profile to apply.");
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                    <label
                      htmlFor="profile-avatar-upload"
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-primary)] hover:underline cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />Upload photo
                    </label>
                    <p className="text-[11px] text-[var(--color-text-tertiary)] mt-0.5">JPG, PNG or WebP, max 500 KB</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Full Name" value={profile.name} onChange={v => setProfile(p => ({ ...p, name: v }))} />
                  <Field label="Email Address" value={profile.email} onChange={() => {}} type="email" disabled hint="Account login email cannot be changed directly." />
                  <Field label="Phone" value={profile.phone} onChange={v => setProfile(p => ({ ...p, phone: v }))} placeholder="+1 (555) 000-0000" />
                  <Field label="Location" value={profile.location} onChange={v => setProfile(p => ({ ...p, location: v }))} placeholder="City, Country" />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">Bio</label>
                  <textarea rows={3} value={profile.bio} onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] focus:bg-white transition-colors resize-none" />
                </div>
                <Button onClick={save} loading={savingSection === tab} className="w-full sm:w-auto justify-center">
                  <Save className="w-3.5 h-3.5 mr-1.5" />Save Profile
                </Button>
              </div>
            </Section>
          </>
        )}

        {/* ── Organization ── */}
        {tab === "organization" && (
          <>
            <Section title="Organization Details" description="Settings visible to your entire organization">
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Organization Name" value={org.name} onChange={v => setOrg(p => ({ ...p, name: v }))} />
                  <Field label="Slug" value={org.slug} onChange={v => setOrg(p => ({ ...p, slug: v }))} hint={`certiflow.io/org/${org.slug}`} />
                  <Field label="Website" value={org.website} onChange={v => setOrg(p => ({ ...p, website: v }))} type="url" />
                  <Field label="Contact Email" value={org.contact_email} onChange={v => setOrg(p => ({ ...p, contact_email: v }))} type="email" />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">Description</label>
                  <textarea rows={2} value={org.description} onChange={e => setOrg(p => ({ ...p, description: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] focus:bg-white transition-colors resize-none" />
                </div>
                <Button onClick={save} loading={savingSection === tab} className="w-full sm:w-auto justify-center">
                  <Save className="w-3.5 h-3.5 mr-1.5" />Save Organization
                </Button>
              </div>
            </Section>

            <Section title="Custom Domain" description="Serve public certificate pages on your own domain">
              <div className="space-y-3">
                <Field label="Domain" value={org.domain} onChange={v => setOrg(p => ({ ...p, domain: v }))} placeholder="certs.yourdomain.com" />
                <div className="bg-gray-50 rounded-xl border border-[var(--color-border)] p-3 text-[12px] space-y-1.5">
                  <p className="font-bold text-[var(--color-text)]">DNS Configuration</p>
                  <div className="flex items-center justify-between gap-4">
                    <code className="font-mono text-emerald-700 text-[11px] break-all">
                      CNAME {org.domain.trim() || "certs.yourdomain.com"} {"->"} verify.certiflow.io
                    </code>
                    <button
                      type="button"
                      aria-label="Copy CNAME record"
                      onClick={() => {
                        navigator.clipboard?.writeText(`CNAME ${org.domain.trim() || "certs.yourdomain.com"} verify.certiflow.io`);
                        setCopiedCname(true);
                        setTimeout(() => setCopiedCname(false), 1800);
                      }}
                      className="text-gray-500 hover:text-gray-800 shrink-0 text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedCname ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" size="sm" variant="outline" onClick={save} loading={savingSection === "organization"}>
                    <Globe className="w-3.5 h-3.5 mr-1.5" />Save Domain
                  </Button>
                  <button
                    type="button"
                    onClick={() => setShowSslStatus(v => !v)}
                    className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--color-primary)] hover:underline"
                  >
                    {showSslStatus ? "Hide SSL details" : "View SSL status"} <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
                {showSslStatus && (
                  <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-[12px] text-blue-900 space-y-1">
                    <p className="font-semibold">
                      Domain status: {org.domain.trim() ? `Pending DNS verification for ${org.domain.trim()}` : "No custom domain configured"}
                    </p>
                    <p className="text-[11px] text-blue-700">
                      Add the CNAME record shown above with your DNS provider, click Save Domain, and TLS certificates provision automatically once DNS propagates.
                    </p>
                  </div>
                )}
              </div>
            </Section>
          </>
        )}

        {/* ── Notifications ── */}
        {tab === "notifications" && (
          <>
            <Section title="Email Notifications" description="Choose which events send you an email">
              <div className="divide-y divide-[var(--color-border)]">
                {[
                  { key: "job_completed", label: "Job completed", desc: "When a bulk issuance job finishes" },
                  { key: "job_failed", label: "Job failed", desc: "When a job fails or has errors" },
                  { key: "certificate_verified", label: "Certificate verified", desc: "Each time someone verifies your certificate" },
                  { key: "email_bounced", label: "Email bounced", desc: "When a delivery bounces or fails" },
                  { key: "quota_warning", label: "Quota warning", desc: "When usage exceeds 80% of your plan limit" },
                  { key: "team_joined", label: "Team member joined", desc: "When an invitation is accepted" },
                  { key: "webhook_failed", label: "Webhook failure", desc: "When a webhook delivery fails multiple times" },
                  { key: "new_invoice", label: "New invoice", desc: "Monthly billing invoice ready" },
                ].map(({ key, label, desc }) => (
                  <Toggle key={key} label={label} description={desc}
                    checked={(notifPrefs as any)[key]}
                    onChange={v => setNotifPrefs(p => ({ ...p, [key]: v }))} />
                ))}
              </div>
            </Section>

            <Section title="Product & Security" description="Important platform announcements">
              <div>
                {[
                  { key: "product_updates", label: "Product updates", desc: "New features and improvements" },
                  { key: "security_alerts", label: "Security alerts", desc: "Suspicious login and API activity (recommended)" },
                ].map(({ key, label, desc }) => (
                  <Toggle key={key} label={label} description={desc}
                    checked={(notifPrefs as any)[key]}
                    onChange={v => setNotifPrefs(p => ({ ...p, [key]: v }))} />
                ))}
              </div>
            </Section>

            <Button onClick={save} loading={savingSection === tab} className="w-full sm:w-auto justify-center">
              <Save className="w-3.5 h-3.5 mr-1.5" />Save Preferences
            </Button>
          </>
        )}

        {/* ── Security ── */}
        {tab === "security" && (
          <>
            <Section title="Change Password" description="Use a strong, unique password">
              <div className="space-y-3">
                {[
                  { key: "current", label: "Current Password", show: showCurrentPw, toggle: () => setShowCurrentPw(o => !o) },
                  { key: "new", label: "New Password", show: showNewPw, toggle: () => setShowNewPw(o => !o) },
                  { key: "confirm", label: "Confirm New Password", show: showNewPw, toggle: () => setShowNewPw(o => !o) },
                ].map(({ key, label, show, toggle }) => (
                  <div key={key}>
                    <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">{label}</label>
                    <div className="relative">
                      <input type={show ? "text" : "password"} value={(passwords as any)[key]}
                        onChange={e => setPasswords(p => ({ ...p, [key]: e.target.value }))}
                        className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] focus:bg-white transition-colors"
                        placeholder="••••••••" />
                      <button type="button" onClick={toggle} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ))}
                <div className="pt-1">
                  <Button type="button" onClick={handlePasswordUpdate} loading={savingSection === "password"} className="w-full sm:w-auto justify-center">
                    <Lock className="w-3.5 h-3.5 mr-1.5" />Update Password
                  </Button>
                </div>
              </div>
            </Section>

            <Section title="Two-Factor Authentication" description="Add an extra layer of security to your account">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--color-text)]">Authenticator App</p>
                  <p className="text-[12px] text-[var(--color-text-tertiary)] mt-0.5">Use Google Authenticator or 1Password to generate codes</p>
                </div>
                <span className="text-[12px] font-semibold text-[var(--color-text-tertiary)] bg-gray-100 px-3 py-1.5 rounded-lg">
                  Coming soon
                </span>
              </div>
            </Section>

            <Section title="Active Sessions" description="Manage devices where you're logged in">
              <div className="space-y-3">
                {sessions.length === 0 ? (
                  <p className="text-[13px] text-[var(--color-text-secondary)]">No active sessions recorded.</p>
                ) : (
                  sessions.map(s => (
                    <div key={s.id} className="flex items-center justify-between gap-4 p-3 rounded-xl border border-[var(--color-border)] hover:bg-gray-50/50">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-[13px] font-semibold text-[var(--color-text)]">{s.device}</p>
                          {s.current && <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">CURRENT</span>}
                        </div>
                        <p className="text-[11px] text-[var(--color-text-tertiary)] mt-0.5" suppressHydrationWarning>{s.ip} · {s.location} · {relTime(s.last_active)}</p>
                      </div>
                      {!s.current && (
                        <button type="button" onClick={() => handleRevokeSession(s.id)} className="text-[12px] font-semibold text-red-600 hover:underline shrink-0">Revoke</button>
                      )}
                    </div>
                  ))
                )}
                {sessions.some(s => !s.current) && (
                  <button type="button" onClick={handleRevokeOtherSessions} className="text-[13px] font-semibold text-red-600 hover:underline">Sign out all other sessions</button>
                )}
              </div>
            </Section>
          </>
        )}

        {/* ── Appearance ── */}
        {tab === "appearance" && (
          <>
            <Section title="Theme">
              <div className="grid grid-cols-3 gap-3">
                {(["light", "dark", "system"] as const).map(t => (
                  <button key={t} onClick={() => setAppearance(p => ({ ...p, theme: t }))}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${appearance.theme === t ? "border-[var(--color-primary)] bg-[var(--color-primary-subtle)]" : "border-[var(--color-border)] hover:border-[var(--color-border-hover)]"}`}>
                    <div className={`w-10 h-7 rounded-lg border border-gray-200 ${t === "dark" ? "bg-gray-900" : t === "system" ? "bg-gradient-to-r from-white to-gray-900" : "bg-white"}`} />
                    <span className="text-[12px] font-semibold capitalize text-[var(--color-text)]">{t}</span>
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Density" description="Control how compact the interface feels">
              <div className="grid grid-cols-3 gap-3">
                {(["compact", "normal", "comfortable"] as const).map(d => (
                  <button key={d} onClick={() => setAppearance(p => ({ ...p, density: d }))}
                    className={`px-4 py-3 rounded-xl border-2 text-[12px] font-semibold capitalize transition-all ${appearance.density === d ? "border-[var(--color-primary)] bg-[var(--color-primary-subtle)] text-[var(--color-primary)]" : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]"}`}>
                    {d}
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Date Format & Timezone">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">Date Format</label>
                  <select value={appearance.date_format} onChange={e => setAppearance(p => ({ ...p, date_format: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] transition-colors appearance-none">
                    {["MMM D, YYYY", "DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[var(--color-text)] mb-1.5">Timezone</label>
                  <select value={appearance.timezone} onChange={e => setAppearance(p => ({ ...p, timezone: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] text-[14px] bg-[var(--color-background)] focus:outline-none focus:border-[var(--color-primary)] transition-colors appearance-none">
                    {["Asia/Kolkata", "America/New_York", "America/Los_Angeles", "Europe/London", "UTC"].map(tz => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                </div>
              </div>
            </Section>

            <Button onClick={save} loading={savingSection === tab} className="w-full sm:w-auto justify-center">
              <Save className="w-3.5 h-3.5 mr-1.5" />Save Appearance
            </Button>
          </>
        )}

        {/* ── Danger Zone ── */}
        {tab === "danger" && (
          <div className="space-y-4">
            <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-6">
              <div className="flex items-start gap-3 mb-4">
                <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-[15px] font-bold text-red-800">Danger Zone</h3>
                  <p className="text-[13px] text-red-600 mt-0.5">Actions in this section are permanent and cannot be undone.</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4">
                  <div>
                    <p className="text-[13px] font-bold text-red-800">Export Data</p>
                    <p className="text-[12px] text-red-600 mt-0.5 max-w-sm">Download a JSON export of your organization templates and certificate records.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportData}
                    className="shrink-0 px-4 py-2 rounded-xl text-[13px] font-bold border bg-white text-red-600 border-red-300 hover:bg-red-50 transition-all"
                  >
                    Export All Data
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-t border-red-200">
                  <div>
                    <p className="text-[13px] font-bold text-red-800">Transfer Ownership</p>
                    <p className="text-[12px] text-red-600 mt-0.5 max-w-sm">Transfer organization ownership to another member from Team Management.</p>
                  </div>
                  <Link
                    href="/app/team"
                    className="shrink-0 px-4 py-2 rounded-xl text-[13px] font-bold border bg-white text-red-600 border-red-300 hover:bg-red-50 transition-all text-center"
                  >
                    Manage Ownership
                  </Link>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-t border-red-200">
                  <div>
                    <p className="text-[13px] font-bold text-red-800">Delete Organization</p>
                    <p className="text-[12px] text-red-600 mt-0.5 max-w-sm">Permanent workspace deletion requires support verification to protect issued public verification records.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusMsg("To delete an organization permanently, contact support@certiflow.io from the owner email address.")}
                    className="shrink-0 px-4 py-2 rounded-xl text-[13px] font-bold border bg-red-600 text-white border-red-600 hover:bg-red-700 transition-all"
                  >
                    Request Deletion
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <SaveToast show={showSaved} />
    </div>
  );
}
