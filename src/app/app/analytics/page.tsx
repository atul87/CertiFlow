"use client";

import { useState, useEffect, useCallback } from "react";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Award,
  CheckCircle2,
  Mail,
  ShieldCheck,
  RefreshCw,
  Calendar,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, tokenStorage } from "@/lib/api-client";

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-gray-100 rounded-lg ${className}`} />;
}

// ─── Inline bar chart (no deps) ───────────────────────────────────────────────
function BarChartInline({
  data,
  color = "var(--color-primary)",
  height = 120,
  showValues = false,
}: {
  data: { label: string; value: number }[];
  color?: string;
  height?: number;
  showValues?: boolean;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-1.5 w-full" style={{ height }}>
      {data.map((d, i) => {
        const pct = (d.value / max) * 100;
        return (
          <div key={i} className="flex flex-col items-center gap-1 flex-1 group">
            {showValues && (
              <span className="text-[10px] font-bold text-[var(--color-text-tertiary)] opacity-0 group-hover:opacity-100 transition-opacity">
                {d.value.toLocaleString()}
              </span>
            )}
            <div
              title={`${d.label}: ${d.value.toLocaleString()}`}
              className="w-full rounded-t-sm transition-all duration-500 hover:opacity-80 cursor-default"
              style={{ height: `${Math.max(pct, 2)}%`, backgroundColor: color }}
            />
            <span className="text-[9px] text-[var(--color-text-tertiary)] truncate w-full text-center">
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Sparkline (SVG) ──────────────────────────────────────────────────────────
function Sparkline({
  values,
  color = "#635BFF",
  width = 80,
  height = 30,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (!values.length) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - ((v - min) / range) * height;
    return `${x},${y}`;
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ─── KPI Card with sparkline ──────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  change,
  changeUp,
  sub,
  icon: Icon,
  iconColor,
  sparklineValues,
  sparklineColor,
  loading,
}: {
  label: string;
  value: string | number;
  change?: string;
  changeUp?: boolean;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  sparklineValues?: number[];
  sparklineColor?: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="bg-white p-5 rounded-2xl border border-[var(--color-border)] shadow-xs">
        <Skeleton className="h-3 w-24 mb-4" />
        <Skeleton className="h-8 w-20 mb-2" />
        <Skeleton className="h-3 w-16" />
      </div>
    );
  }
  return (
    <div className="bg-white p-5 rounded-2xl border border-[var(--color-border)] shadow-xs hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">{label}</span>
        </div>
        <div className="flex items-center gap-3">
          {sparklineValues && (
            <Sparkline values={sparklineValues} color={sparklineColor} />
          )}
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconColor}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[28px] font-bold text-[var(--color-text)] leading-none">
          {typeof value === "number" ? value.toLocaleString() : value}
        </span>
        {change && (
          <span className={`text-[11px] font-semibold flex items-center gap-0.5 px-1.5 py-0.5 rounded ${changeUp ? "text-emerald-700 bg-emerald-50" : "text-red-700 bg-red-50"}`}>
            {changeUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {change}
          </span>
        )}
      </div>
      {sub && <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1">{sub}</p>}
    </div>
  );
}

// ─── Donut chart (CSS) ────────────────────────────────────────────────────────
function DonutChart({ segments, size = 100 }: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let cumulative = 0;
  const strokeWidth = size * 0.18;
  const r = (size - strokeWidth) / 2;
  const cx = size / 2;
  const circ = 2 * Math.PI * r;

  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={cx} cy={cx} r={r} fill="none" stroke="#f3f4f6" strokeWidth={strokeWidth} />
        {segments.map((s, i) => {
          const pct = s.value / total;
          const dash = pct * circ;
          const offset = cumulative * circ;
          cumulative += pct;
          return (
            <circle key={i} cx={cx} cy={cx} r={r} fill="none"
              stroke={s.color} strokeWidth={strokeWidth}
              strokeDasharray={`${dash} ${circ}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
            />
          );
        })}
      </svg>
      <div className="space-y-2">
        {segments.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="text-[12px] text-[var(--color-text-secondary)]">{s.label}</span>
            <span className="text-[12px] font-bold text-[var(--color-text)] ml-auto">{Math.round((s.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Period selector ──────────────────────────────────────────────────────────
type Period = "7d" | "30d" | "90d" | "12m";

// ─── Generate fake time-series ────────────────────────────────────────────────
function fakeSeries(points: number, base: number, variance: number) {
  return Array.from({ length: points }, (_, i) =>
    Math.max(0, Math.round(base + Math.sin(i * 0.5) * variance + Math.random() * variance * 0.5))
  );
}

function makeChartData(period: Period, base: number, variance: number) {
  if (period === "7d") {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return days.map((label, i) => ({ label, value: Math.max(0, Math.round(base + Math.sin(i) * variance + Math.random() * 20)) }));
  }
  if (period === "30d") {
    return Array.from({ length: 30 }, (_, i) => ({
      label: i % 5 === 0 ? `Day ${i + 1}` : "",
      value: Math.max(0, Math.round(base + Math.sin(i * 0.3) * variance + Math.random() * 15)),
    }));
  }
  if (period === "90d") {
    const weeks = Array.from({ length: 13 }, (_, i) => ({ label: `W${i + 1}`, value: Math.max(0, Math.round(base * 7 + Math.sin(i * 0.5) * variance * 4 + Math.random() * 50)) }));
    return weeks;
  }
  // 12m
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return months.map((label, i) => ({ label, value: Math.max(0, Math.round(base * 30 + Math.sin(i * 0.4) * variance * 20 + Math.random() * 100)) }));
}

const PERIOD_TO_PRESET: Record<Period, string> = {
  "7d": "last_7_days",
  "30d": "last_30_days",
  "90d": "last_90_days",
  "12m": "this_year",
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Analytics Page
// ─────────────────────────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>("30d");
  const [stats, setStats] = useState<any>({});
  const [certStats, setCertStats] = useState<any>(null);
  const [emailStats, setEmailStats] = useState<any>(null);
  const [verifStats, setVerifStats] = useState<any>(null);
  const [storageStats, setStorageStats] = useState<any>(null);
  const [certSeries, setCertSeries] = useState<{ label: string; value: number }[]>([]);
  const [emailSeries, setEmailSeries] = useState<{ label: string; value: number }[]>([]);
  const [verifSeries, setVerifSeries] = useState<{ label: string; value: number }[]>([]);

  const PERIODS: { id: Period; label: string }[] = [
    { id: "7d", label: "7 days" },
    { id: "30d", label: "30 days" },
    { id: "90d", label: "90 days" },
    { id: "12m", label: "12 months" },
  ];

  const extractSeries = (raw: any, fallbackLabel = "Period"): { label: string; value: number }[] => {
    const labels: string[] = raw?.labels || raw?.trend?.labels || [];
    const values: number[] = raw?.datasets?.[0]?.values || raw?.values || raw?.trend?.datasets?.[0]?.values || [];
    if (labels.length > 0 && values.length > 0) {
      return labels.map((label, i) => ({ label, value: Number(values[i] || 0) }));
    }
    if (Array.isArray(raw)) {
      return raw.map((item: any, i: number) => ({
        label: item.label || item.date || `${fallbackLabel} ${i + 1}`,
        value: Number(item.value ?? item.count ?? 0),
      }));
    }
    return [];
  };

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const demoMode = tokenStorage.isDemoMode();

    if (demoMode) {
      setStats({
        total_certificates: 3240,
        certificates_this_month: 1250,
        certificates_change_pct: 18.4,
        total_credentials: 840,
        verification_scans: 4890,
        verification_rate: 92.4,
        emails_sent: 3012,
        email_delivery_rate: 97.1,
        quota_used_pct: 42,
      });
      setCertSeries(makeChartData(period, 42, 15));
      setEmailSeries(makeChartData(period, 38, 12));
      setVerifSeries(makeChartData(period, 28, 20));
      setCertStats({ total: 3240, active: 3100, revoked: 140 });
      setEmailStats({ delivered: 2765, opened: 1847, bounced: 134, failed: 87, delivery_rate: 97.1 });
      setVerifStats({ total: 4890, valid: 4511, revoked: 248, not_found: 131, valid_rate: 92.4 });
      setStorageStats({ used_bytes: 130547712, limit_bytes: 26843545600, usage_percentage: 0.5 });
      setLoading(false);
      return;
    }

    const preset = PERIOD_TO_PRESET[period];
    try {
      const [dashRes, certRes, emailRes, verifRes, storRes] = await Promise.allSettled([
        api.analytics.getOverview(preset),
        api.analytics.getCertificateStats(preset),
        api.analytics.getEmailStats(preset),
        api.analytics.getVerificationStats(preset),
        api.analytics.getStorageStats(),
      ]);

      if (dashRes.status === "fulfilled") {
        const dash = dashRes.value;
        setStats(dash);
        setCertSeries(extractSeries(dash?.issuance_trend, "Day"));
      } else {
        setStats({});
        setCertSeries([]);
        setErrorMsg("Unable to load analytics metrics from the server.");
      }

      if (certRes.status === "fulfilled") {
        setCertStats(certRes.value);
      } else {
        setCertStats(null);
      }

      if (emailRes.status === "fulfilled") {
        setEmailStats(emailRes.value);
        setEmailSeries(extractSeries(emailRes.value?.daily_trend || emailRes.value?.trend || emailRes.value?.series, "Day"));
      } else {
        setEmailStats(null);
        setEmailSeries([]);
      }

      if (verifRes.status === "fulfilled") {
        setVerifStats(verifRes.value);
        const vTrend = verifRes.value?.daily_trend || verifRes.value?.trend || verifRes.value?.series;
        setVerifSeries(extractSeries(vTrend, "Day"));
      } else {
        setVerifStats(null);
        setVerifSeries([]);
      }

      if (storRes.status === "fulfilled") {
        setStorageStats(storRes.value);
      } else {
        setStorageStats(null);
      }
    } catch (err) {
      setStats({});
      setCertSeries([]);
      setEmailSeries([]);
      setVerifSeries([]);
      setErrorMsg(err instanceof Error ? err.message : "Failed to load analytics data.");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const demoMode = tokenStorage.isDemoMode();
  const sparkCerts = demoMode ? fakeSeries(12, 42, 10) : certSeries.slice(-12).map(d => d.value);
  const sparkVerif = demoMode ? fakeSeries(12, 28, 12) : verifSeries.slice(-12).map(d => d.value);
  const sparkEmail = demoMode ? fakeSeries(12, 38, 8) : emailSeries.slice(-12).map(d => d.value);
  const sparkCreds = demoMode ? fakeSeries(12, 18, 6) : certSeries.slice(-12).map(d => d.value);

  const certTotal = certSeries.reduce((s, d) => s + d.value, 0) || (stats.total_certificates ?? 0);
  const emailTotal = emailSeries.reduce((s, d) => s + d.value, 0) || (stats.emails_sent ?? 0);
  const verifTotal =
    verifStats?.total_attempts ??
    (verifSeries.reduce((s, d) => s + d.value, 0) || (stats.verification_scans ?? 0));

  const validVerifs = verifStats?.successful_valid ?? verifStats?.valid ?? verifStats?.successful ?? stats.verification_scans ?? 0;
  const revokedVerifs = verifStats?.revoked ?? 0;
  const notFoundVerifs = verifStats?.not_found_or_invalid ?? verifStats?.not_found ?? verifStats?.invalid ?? 0;
  const verifRatePct = verifStats?.verification_rate ?? verifStats?.valid_rate ?? stats.verification_rate ?? 0;

  const deliveredEmails = emailStats?.delivered ?? emailStats?.sent ?? stats.emails_sent ?? 0;
  const openedEmails = emailStats?.opened ?? 0;
  const bouncedEmails = emailStats?.bounced ?? 0;
  const failedEmails = emailStats?.failed ?? 0;
  const deliveryRatePct = emailStats?.delivery_rate ?? stats.email_delivery_rate ?? 0;

  const rawBytes = storageStats?.total_bytes ?? storageStats?.used_bytes ?? 0;
  const usedMb =
    storageStats?.total_mb ??
    storageStats?.used_mb ??
    Math.round((rawBytes / (1024 * 1024)) * 100) / 100;
  const storagePct = storageStats?.usage_percentage ?? 0;
  const changeVal = Number(stats.certificates_change_pct ?? 0);
  const changeLabel = `${changeVal >= 0 ? "+" : ""}${changeVal}%`;
  const initialLoading =
    loading &&
    !stats.total_certificates &&
    certSeries.length === 0 &&
    emailSeries.length === 0 &&
    verifSeries.length === 0 &&
    !verifStats &&
    !storageStats;

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-screen-2xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--color-text)] tracking-tight">Analytics</h1>
          <p className="text-[14px] text-[var(--color-text-secondary)] mt-0.5">Certificate issuance, verification, and email delivery metrics</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Period selector */}
          <div className="flex items-center bg-gray-100/70 rounded-xl p-1 gap-0.5">
            {PERIODS.map(p => (
              <button key={p.id} onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all ${period === p.id ? "bg-white text-[var(--color-text)] shadow-sm" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"}`}>
                {p.label}
              </button>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-[12px] font-semibold hover:underline">Dismiss</button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard label="Certificates" value={stats.total_certificates ?? 0} change={changeLabel} changeUp={changeVal >= 0} sub="Total generated" icon={Award} iconColor="bg-indigo-50 text-indigo-600" sparklineValues={sparkCerts.length >= 2 ? sparkCerts : undefined} sparklineColor="#635BFF" loading={initialLoading} />
        <KpiCard label="Verifications" value={verifStats?.total_attempts ?? stats.verification_scans ?? 0} change={`${verifRatePct}% valid`} changeUp sub="QR + SHA-256 scans" icon={CheckCircle2} iconColor="bg-emerald-50 text-emerald-600" sparklineValues={sparkVerif.length >= 2 ? sparkVerif : undefined} sparklineColor="#10B981" loading={initialLoading} />
        <KpiCard label="Emails Delivered" value={stats.emails_sent ?? 0} change={`${deliveryRatePct}% rate`} changeUp sub="Transactional delivery" icon={Mail} iconColor="bg-blue-50 text-blue-600" sparklineValues={sparkEmail.length >= 2 ? sparkEmail : undefined} sparklineColor="#3B82F6" loading={initialLoading} />
        <KpiCard label="Active Credentials" value={stats.total_credentials ?? 0} change={(certStats?.active ?? certStats?.active_count ?? stats?.kpis?.active_certificates?.value) !== undefined ? `${certStats?.active ?? certStats?.active_count ?? stats?.kpis?.active_certificates?.value} active` : "Verified"} changeUp sub="Certificates & credentials" icon={ShieldCheck} iconColor="bg-purple-50 text-purple-600" sparklineValues={sparkCreds.length >= 2 ? sparkCreds : undefined} sparklineColor="#8B5CF6" loading={initialLoading} />
      </div>

      {/* Main charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Certificate issuance chart */}
        <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-[15px] font-bold text-[var(--color-text)]">Certificate Issuance</h3>
              <p className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">{certTotal.toLocaleString()} total in period</p>
            </div>
            <span className="text-[12px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />{changeLabel}
            </span>
          </div>
          {initialLoading ? <Skeleton className="h-32 w-full" /> : certSeries.length > 0 ? (
            <BarChartInline data={certSeries} color="#635BFF" height={140} showValues />
          ) : (
            <div className="h-32 flex items-center justify-center text-[13px] text-[var(--color-text-tertiary)]">
              No issuance trend datapoints recorded for this period yet.
            </div>
          )}
        </div>

        {/* Email delivery chart */}
        <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-[15px] font-bold text-[var(--color-text)]">Email Deliveries</h3>
              <p className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">{emailTotal.toLocaleString()} sent in period</p>
            </div>
            <span className="text-[12px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />{deliveryRatePct}% delivered
            </span>
          </div>
          {initialLoading ? <Skeleton className="h-32 w-full" /> : emailSeries.length > 0 ? (
            <BarChartInline data={emailSeries} color="#3B82F6" height={140} showValues />
          ) : (
            <div className="h-32 flex items-center justify-center text-[13px] text-[var(--color-text-tertiary)]">
              No email delivery trend datapoints recorded for this period yet.
            </div>
          )}
        </div>

        {/* Verification chart */}
        <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-[15px] font-bold text-[var(--color-text)]">Public Verifications</h3>
              <p className="text-[12px] text-[var(--color-text-secondary)] mt-0.5">{verifTotal.toLocaleString()} {verifTotal === 1 ? "verification" : "verifications"} in period</p>
            </div>
            <span className="text-[12px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">{verifRatePct}% valid</span>
          </div>
          {initialLoading ? <Skeleton className="h-32 w-full" /> : verifSeries.length > 0 ? (
            <BarChartInline data={verifSeries} color="#10B981" height={140} showValues />
          ) : (
            <div className="h-32 flex items-center justify-center text-[13px] text-[var(--color-text-tertiary)]">
              No verification scan datapoints recorded for this period yet.
            </div>
          )}
        </div>

        {/* Breakdown donut charts */}
        <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-6">
          <h3 className="text-[15px] font-bold text-[var(--color-text)] mb-6">Distribution Breakdown</h3>
          <div className="space-y-6">
            <div>
              <p className="text-[12px] font-bold text-[var(--color-text-tertiary)] uppercase tracking-wide mb-3">Verification Status</p>
              <DonutChart size={80} segments={[
                { label: "Valid", value: validVerifs, color: "#10B981" },
                { label: "Revoked", value: revokedVerifs, color: "#F59E0B" },
                { label: "Not Found", value: notFoundVerifs, color: "#EF4444" },
              ]} />
            </div>
            <div className="border-t border-[var(--color-border)] pt-6">
              <p className="text-[12px] font-bold text-[var(--color-text-tertiary)] uppercase tracking-wide mb-3">Email Delivery Status</p>
              <DonutChart size={80} segments={[
                { label: "Delivered", value: deliveredEmails, color: "#3B82F6" },
                { label: "Opened", value: openedEmails, color: "#8B5CF6" },
                { label: "Bounced", value: bouncedEmails, color: "#EF4444" },
                { label: "Failed", value: failedEmails, color: "#F59E0B" },
              ]} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Active Certificates", value: String(certStats?.active ?? certStats?.active_count ?? stats?.kpis?.active_certificates?.value ?? stats.total_credentials ?? 0), sub: "Non-revoked issued credentials" },
          { label: "Revoked Certificates", value: String(certStats?.revoked ?? certStats?.revoked_count ?? stats?.kpis?.revoked_certificates?.value ?? 0), sub: "Cryptographically revoked records" },
          { label: "Total Storage Used", value: `${usedMb} MB`, sub: `${storagePct}% of plan storage quota` },
        ].map(({ label, value, sub }) => (
          <div key={label} className="bg-white rounded-2xl border border-[var(--color-border)] shadow-xs p-5">
            {initialLoading ? (
              <div className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-7 w-16" /><Skeleton className="h-2.5 w-32" /></div>
            ) : (
              <>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">{label}</p>
                <p className="text-[26px] font-bold text-[var(--color-text)] mt-2 leading-none">{value}</p>
                <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1">{sub}</p>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
