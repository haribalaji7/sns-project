import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  Cpu,
  Flame,
  Radar,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import type { AnomalyCategory } from '../types/sentinel';
import { SeverityBadge } from './StatusBadge';

const CATEGORY_META: Record<
  AnomalyCategory,
  { label: string; colorClass: string; Icon: React.ElementType }
> = {
  unusual_traffic: {
    label: 'Unusual Traffic',
    colorClass: 'border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]',
    Icon: TrendingUp,
  },
  latency_increase: {
    label: 'Latency Increase',
    colorClass: 'border-[#3B82F6]/40 bg-[#3B82F6]/10 text-[#93C5FD]',
    Icon: Clock,
  },
  system_failure: {
    label: 'System Failure',
    colorClass: 'border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FDA4AF]',
    Icon: Flame,
  },
  abnormal_behavior: {
    label: 'Abnormal AI Behavior',
    colorClass: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/10 text-[#C4B5FD]',
    Icon: Sparkles,
  },
};

export const AnomalyDetectionPanel: React.FC = () => {
  const {
    anomalyAlerts,
    anomalyBaseline,
    anomalyScanning,
    runAiAnomalyScan,
    ingestTelemetrySample,
    acknowledgeAnomalyAlert,
    resolveAnomalyAlert,
    escalateAnomalyAlert,
    setActivePage,
  } = useSentinel();

  const [serviceInput, setServiceInput] = useState('monolith-commerce-api');
  const [trafficInput, setTrafficInput] = useState('195');
  const [latencyInput, setLatencyInput] = useState('460');
  const [cpuInput, setCpuInput] = useState('84');
  const [errorInput, setErrorInput] = useState('12');
  const [logsInput, setLogsInput] = useState('WARN upstream timeout & burst request queue overflow');
  const [ingestFeedback, setIngestFeedback] = useState<string | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);

  const activeAlerts = anomalyAlerts.filter((a) => a.status === 'active');

  const triggerPresetStream = async (preset: AnomalyCategory) => {
    setIngestFeedback(null);
    const payloads: Record<AnomalyCategory, Parameters<typeof ingestTelemetrySample>[0]> = {
      unusual_traffic: {
        service: 'api-gateway-edge',
        source: 'incoming-traffic-stream',
        trafficRps: 310,
        latencyMs: 112,
        cpuPct: 68,
        memoryPct: 74,
        errorRatePct: 1.8,
        logs: ['WARN Rate-limiter burst threshold exceeded: 310 req/s from unfamiliar CIDR'],
      },
      latency_increase: {
        service: 'checkout-payment-svc',
        source: 'incoming-trace-stream',
        trafficRps: 54,
        latencyMs: 680,
        cpuPct: 49,
        memoryPct: 78,
        errorRatePct: 2.4,
        logs: ['WARN P99 query latency 680ms on postgres replica connection pool'],
      },
      system_failure: {
        service: 'vertexrecord-backend',
        source: 'container-health-stream',
        trafficRps: 0,
        latencyMs: 1200,
        cpuPct: 93,
        memoryPct: 96,
        errorRatePct: 100,
        serviceHealthy: false,
        restartingContainers: ['vertexrecord-backend'],
        logs: ['CRITICAL Process exited (137) OOMKilled — restarting container loop'],
      },
      abnormal_behavior: {
        service: 'auth-session-worker',
        source: 'behavioral-telemetry-stream',
        trafficRps: 66,
        latencyMs: 165,
        cpuPct: 86,
        memoryPct: 94,
        errorRatePct: 4.5,
        logs: ['ALERT Abnormal heap allocation pattern + repeated token validation timeout'],
      },
    };

    const res = await ingestTelemetrySample(payloads[preset]);
    if (!res.ok) {
      setIngestFeedback(res.error || 'Failed to analyze incoming telemetry');
    } else if (res.alertsCreated && res.alertsCreated.length > 0) {
      setIngestFeedback(
        `AI detected ${res.alertsCreated[0].category.replace('_', ' ')} alert (${res.alertsCreated[0].id})`
      );
    } else {
      setIngestFeedback('Sample analyzed within rolling baseline (or deduplicated).');
    }
  };

  const handleAnalyzeCustomStream = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngestFeedback(null);
    const errRate = Number(errorInput) || 0;
    const res = await ingestTelemetrySample({
      service: serviceInput.trim() || 'monolith-commerce-api',
      source: 'custom-incoming-stream',
      trafficRps: Number(trafficInput) || 40,
      latencyMs: Number(latencyInput) || 40,
      cpuPct: Number(cpuInput) || 20,
      memoryPct: 78,
      errorRatePct: errRate,
      serviceHealthy: errRate < 50,
      logs: logsInput.trim() ? [logsInput.trim()] : [],
    });
    if (!res.ok) {
      setIngestFeedback(res.error || 'Analysis failed');
    } else if (res.alertsCreated && res.alertsCreated.length > 0) {
      setIngestFeedback(`Generated alert ${res.alertsCreated[0].id} via AI analysis`);
    } else {
      setIngestFeedback('Incoming data matches normal baseline — no alert raised.');
    }
  };

  return (
    <div className="sentinel-panel p-4 space-y-4">
      {/* Header & Baseline Summary */}
      <div className="flex flex-col gap-3 border-b border-[#1E2430] pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Radar className="h-4 w-4 text-[#2DD4BF]" />
            <h2 className="text-sm font-semibold text-white">
              Intelligent AI Anomaly Detection & Live Alerts
            </h2>
            <span className="rounded border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2DD4BF]">
              {activeAlerts.length} ACTIVE ALERTS
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Detects <span className="text-slate-200">unusual traffic</span>,{' '}
            <span className="text-slate-200">latency spikes</span>,{' '}
            <span className="text-slate-200">system failures</span>, and{' '}
            <span className="text-slate-200">abnormal behavior</span> on incoming streams using Adaption AI + rolling Z-score baselines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="rounded border border-[#2A3342] bg-[#131822] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/40"
          >
            {showCustomForm ? 'Hide Custom Stream' : 'Custom Incoming Data'}
          </button>
          <button
            type="button"
            disabled={anomalyScanning}
            onClick={() => void runAiAnomalyScan()}
            className="inline-flex items-center gap-1.5 rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {anomalyScanning ? 'Analyzing with AI...' : 'Scan Live Telemetry'}
          </button>
        </div>
      </div>

      {/* Rolling Baseline Stats & Quick Incoming Stream Analyzers */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-md border border-[#1E2430] bg-[#0B0E14] p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>ROLLING BASELINE ({anomalyBaseline?.sampleCount ?? 0} samples)</span>
            <span className="text-[#2DD4BF]">Z-threshold ≥ 2.5σ</span>
          </div>
          <div className="grid grid-cols-4 gap-2 pt-1 font-mono text-xs">
            <div>
              <div className="text-[10px] text-slate-500">Traffic</div>
              <div className="text-white font-semibold">{anomalyBaseline?.avgTrafficRps ?? 42} rps</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Latency</div>
              <div className="text-white font-semibold">{anomalyBaseline?.avgLatencyMs ?? 38}ms</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">CPU Avg</div>
              <div className="text-white font-semibold">{anomalyBaseline?.avgCpuPct ?? 20}%</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Mem Avg</div>
              <div className="text-white font-semibold">{anomalyBaseline?.avgMemoryPct ?? 68}%</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-md border border-[#1E2430] bg-[#0B0E14] p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>TEST INCOMING DATA STREAM → AI ALERT GENERATION</span>
            {ingestFeedback && <span className="text-[#93C5FD]">{ingestFeedback}</span>}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              ['unusual_traffic', 'latency_increase', 'system_failure', 'abnormal_behavior'] as AnomalyCategory[]
            ).map((cat) => {
              const meta = CATEGORY_META[cat];
              const Icon = meta.Icon;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={anomalyScanning}
                  onClick={() => void triggerPresetStream(cat)}
                  className="inline-flex items-center justify-center gap-1.5 rounded border border-[#242C3A] bg-[#131822] px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:border-indigo-500/50 hover:text-white disabled:opacity-50"
                >
                  <Icon className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Custom Incoming Stream Form */}
      {showCustomForm && (
        <form
          onSubmit={handleAnalyzeCustomStream}
          className="rounded-md border border-indigo-500/30 bg-[#0B0E14] p-3 space-y-2.5"
        >
          <div className="text-xs font-semibold text-white">Ingest & Analyze Custom Telemetry Payload</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div>
              <label className="text-[10px] text-slate-400">Service</label>
              <input
                type="text"
                value={serviceInput}
                onChange={(e) => setServiceInput(e.target.value)}
                className="mt-0.5 w-full rounded border border-[#242C3A] bg-[#131822] px-2 py-1 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Traffic (RPS)</label>
              <input
                type="number"
                value={trafficInput}
                onChange={(e) => setTrafficInput(e.target.value)}
                className="mt-0.5 w-full rounded border border-[#242C3A] bg-[#131822] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Latency (ms)</label>
              <input
                type="number"
                value={latencyInput}
                onChange={(e) => setLatencyInput(e.target.value)}
                className="mt-0.5 w-full rounded border border-[#242C3A] bg-[#131822] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">CPU (%)</label>
              <input
                type="number"
                value={cpuInput}
                onChange={(e) => setCpuInput(e.target.value)}
                className="mt-0.5 w-full rounded border border-[#242C3A] bg-[#131822] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Error Rate (%)</label>
              <input
                type="number"
                value={errorInput}
                onChange={(e) => setErrorInput(e.target.value)}
                className="mt-0.5 w-full rounded border border-[#242C3A] bg-[#131822] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={logsInput}
              onChange={(e) => setLogsInput(e.target.value)}
              placeholder="Incoming log message..."
              className="flex-1 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 text-xs text-slate-200"
            />
            <button
              type="submit"
              disabled={anomalyScanning}
              className="inline-flex items-center justify-center gap-1.5 rounded bg-[#2DD4BF] px-3 py-1.5 text-xs font-semibold text-[#0B0E14] hover:bg-[#14B8A6] disabled:opacity-50"
            >
              <Activity className="h-3.5 w-3.5" />
              Analyze Incoming Data
            </button>
          </div>
        </form>
      )}

      {/* Active & Historical AI Alerts List */}
      <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
        {anomalyAlerts.length === 0 ? (
          <div className="rounded border border-dashed border-[#242C3A] bg-[#0B0E14] p-4 text-center text-xs text-slate-400">
            No anomaly alerts recorded yet. Click <span className="text-white">Scan Live Telemetry</span> or test an incoming anomaly stream above.
          </div>
        ) : (
          anomalyAlerts.slice(0, 8).map((alert) => {
            const meta = CATEGORY_META[alert.category] || CATEGORY_META.abnormal_behavior;
            const CatIcon = meta.Icon;
            return (
              <div
                key={alert.id}
                className={`rounded-md border p-3 space-y-2 ${
                  alert.status === 'resolved'
                    ? 'border-[#1E2430] bg-[#0B0E14]/60 opacity-65'
                    : alert.severity === 'critical'
                    ? 'border-rose-500/40 bg-rose-950/15'
                    : 'border-[#242C3A] bg-[#0B0E14]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={alert.severity} />
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${meta.colorClass}`}
                    >
                      <CatIcon className="h-3 w-3" />
                      {meta.label}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-white">{alert.service}</span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Score {alert.anomalyScore}/100 ({alert.zScore}σ)
                    </span>
                    {alert.aiAnalyzed && (
                      <span className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                        <Cpu className="h-3 w-3" />
                        {alert.model}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span className="text-slate-400">{alert.timestamp}</span>
                    <span
                      className={`uppercase ${
                        alert.status === 'active'
                          ? 'text-rose-400'
                          : alert.status === 'acknowledged'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {alert.status}
                    </span>
                  </div>
                </div>

                <div className="text-xs font-semibold text-white">{alert.title}</div>
                <div className="grid grid-cols-1 gap-2 text-[11px] text-slate-300 md:grid-cols-2">
                  <div>
                    <span className="text-slate-500">Observed vs Baseline: </span>
                    <span className="font-mono text-rose-300">{alert.observedValue}</span>{' '}
                    <span className="text-slate-500">vs</span>{' '}
                    <span className="font-mono text-slate-300">{alert.baselineValue}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Recommended Action: </span>
                    <span className="text-[#2DD4BF]">{alert.recommendedAction}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-300">
                  <strong className="text-slate-200">AI Diagnosis:</strong> {alert.probableRootCause}
                </p>

                {alert.status !== 'resolved' && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {alert.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void acknowledgeAnomalyAlert(alert.id)}
                        className="inline-flex items-center gap-1 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 text-[11px] text-slate-200 hover:text-white"
                      >
                        <Check className="h-3 w-3 text-amber-400" />
                        Acknowledge
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void resolveAnomalyAlert(alert.id)}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      Resolve Alert
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        escalateAnomalyAlert(alert);
                        setActivePage('approvals');
                      }}
                      className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
                    >
                      <ShieldAlert className="h-3 w-3" />
                      Send to Manage → Approvals
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
