import React, { useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  Bot,
  Box,
  CheckCircle2,
  Cpu,
  FlaskConical,
  HardDrive,
  Network,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_MONOLITH_CONFIG, useSentinel } from '../context/sentinelHooks';
import { ENVIRONMENTS } from '../data/mockData';
import { HealthBadge, SeverityBadge } from '../components/StatusBadge';
import { AnomalyDetectionPanel } from '../components/AnomalyDetectionPanel';
import { useAdaption } from '../context/adaptionHooks';

export const CommandCenter: React.FC = () => {
  const {
    activeEnvironment,
    hosts,
    containers,
    applications,
    incidents,
    recoveryActions,
    liveEvents,
    setActivePage,
    setSelectedIncidentId,
    canRunSimulation,
    shopUrl,
    shopApiKey,
    shopStatus,
    liveShopData,
  } = useSentinel();

  const [timeRange, setTimeRange] = useState<'15m' | '1h' | '6h' | '24h'>('1h');
  const { runLiveInference, modelRegistry } = useAdaption();
  const approvedAnomalyModel = modelRegistry.find((m) => m.purpose === 'anomaly' && m.approvalStatus === 'Approved');
  const [anomalyScanResult, setAnomalyScanResult] = useState<string | null>(null);
  const [scanningAnomaly, setScanningAnomaly] = useState(false);

  const envInfo = ENVIRONMENTS.find((e) => e.id === activeEnvironment)!;
  const envHosts = hosts.filter((h) => h.environmentId === activeEnvironment);
  const envContainers = containers.filter((c) => c.environmentId === activeEnvironment);
  const envApps = applications.filter((a) => a.environmentId === activeEnvironment);
  const envIncidents = incidents.filter((i) => i.environmentId === activeEnvironment);
  const envEvents = liveEvents.filter((e) => e.environmentId === activeEnvironment);

  const activeIncidents = envIncidents.filter((i) => i.status !== 'Resolved' && i.status !== 'Cancelled');
  const criticalIncidents = activeIncidents.filter((i) => i.severity === 'critical');
  const degradedServices = envContainers.filter((c) => c.status === 'degraded' || c.status === 'critical').length;

  const avgCpu = envHosts.length
    ? Math.round(envHosts.reduce((acc, h) => acc + h.cpu, 0) / envHosts.length)
    : 0;
  const avgMem = envHosts.length
    ? Math.round(envHosts.reduce((acc, h) => acc + h.memory, 0) / envHosts.length)
    : 0;

  const overallHealth =
    criticalIncidents.length > 0 ? 'critical' : degradedServices > 0 ? 'degraded' : 'healthy';

  const kpis = [
    {
      label: 'Overall System Health',
      value: overallHealth === 'healthy' ? 'Nominal' : overallHealth === 'degraded' ? 'Degraded' : 'Critical',
      sub: `${envApps.length} apps monitored`,
      icon: ShieldCheck,
      onClick: () => setActivePage('topology'),
      accent: overallHealth === 'healthy' ? 'text-emerald-400' : overallHealth === 'degraded' ? 'text-amber-400' : 'text-rose-400',
    },
    {
      label: 'Connected Hosts',
      value: `${envHosts.filter((h) => h.connectionStatus === 'connected').length}/${envHosts.length}`,
      sub: 'All agents reporting',
      icon: Server,
      onClick: () => setActivePage('infrastructure'),
      accent: 'text-slate-100',
    },
    {
      label: 'Running Containers',
      value: `${envContainers.length}`,
      sub: `${degradedServices} degraded`,
      icon: Box,
      onClick: () => setActivePage('infrastructure'),
      accent: degradedServices > 0 ? 'text-amber-400' : 'text-emerald-400',
    },
    {
      label: 'Active Incidents',
      value: `${activeIncidents.length}`,
      sub: `${criticalIncidents.length} critical`,
      icon: AlertOctagon,
      onClick: () => setActivePage('incidents'),
      accent: activeIncidents.length > 0 ? 'text-amber-400' : 'text-emerald-400',
    },
    {
      label: 'Recovery Success Rate',
      value: '98.4%',
      sub: 'Verified post-action',
      icon: CheckCircle2,
      onClick: () => setActivePage('recovery'),
      accent: 'text-emerald-400',
    },
    {
      label: 'Infra Utilization',
      value: `${avgCpu}% CPU`,
      sub: `${avgMem}% Memory avg`,
      icon: Cpu,
      onClick: () => setActivePage('observability'),
      accent: avgCpu > 75 ? 'text-amber-400' : 'text-sky-400',
    },
  ];

  const insights = [
    {
      type: 'Detected Anomaly' as const,
      text:
        activeEnvironment === 'prod-us-east'
          ? 'Checkout API p95 latency (410ms) has increased 4.3x compared with its 95ms baseline.'
          : 'Simulated environment baseline nominal. Trigger a scenario in Simulation Lab to observe live AI correlation.',
      target: 'INC-2048',
      page: 'ai-investigation' as const,
    },
    {
      type: 'Confirmed Fact' as const,
      text:
        activeEnvironment === 'prod-us-east'
          ? 'postgres-orders-primary active connections are at 164/200 (82% of configured pool).'
          : `${envContainers.length} containers reporting active health checks in ${envInfo.shortName}.`,
      target: 'postgres-orders-primary',
      page: 'infrastructure' as const,
    },
    {
      type: 'AI Hypothesis' as const,
      text:
        activeEnvironment === 'prod-us-east'
          ? 'Recent v4.12.0 deployment may be holding unclosed DB transactions (86% confidence).'
          : 'No active anomalies detected in current environment.',
      target: 'REC-901',
      page: 'recovery' as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Area */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-white">
              Good afternoon, Operations Command
            </h1>
            <HealthBadge status={overallHealth} size="md" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Environment: <span className="font-mono text-slate-200">{envInfo.name}</span> · Last telemetry sync:{' '}
            <span className="font-mono text-slate-200">Just now</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setActivePage('simulation-lab')}
            disabled={!canRunSimulation}
            className="inline-flex items-center gap-2 rounded-md border border-violet-500/40 bg-violet-600/20 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-600/30 disabled:opacity-40"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Simulate Incident
          </button>
        </div>
      </div>

      {/* Live Shopping Website Telemetry Banner */}
      {liveShopData && (
        <div
          className={`sentinel-panel p-3.5 flex flex-wrap items-center justify-between gap-3 ${
            shopStatus === 'Connected' && liveShopData.status === 'healthy'
              ? 'border-emerald-500/40 bg-emerald-950/15'
              : 'border-rose-500/50 bg-rose-950/20'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                shopStatus === 'Connected'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              LIVE HTTP TELEMETRY (5s POLL)
            </span>
            <span className="text-xs font-semibold text-white font-mono">
              {liveShopData.service} <span className="text-slate-400">v{liveShopData.version}</span>
            </span>
            <HealthBadge status={shopStatus === 'Connected' && liveShopData.status === 'healthy' ? 'healthy' : 'critical'} />
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-slate-300">
            <span>Latency: <strong className="text-white">{liveShopData.latencyMs} ms</strong></span>
            <span>Errors: <strong className="text-white">{liveShopData.errorRatePct}%</strong></span>
            {liveShopData.rps !== undefined && <span>RPS: <strong className="text-white">{liveShopData.rps}</strong></span>}
            {liveShopData.cpuPct !== undefined && <span>CPU: <strong className="text-white">{liveShopData.cpuPct}%</strong></span>}
            {liveShopData.memoryPct !== undefined && <span>Mem: <strong className="text-white">{liveShopData.memoryPct}%</strong></span>}
            {liveShopData.cartCount !== undefined && <span>Carts: <strong className="text-white">{liveShopData.cartCount}</strong></span>}
            {liveShopData.ordersCount !== undefined && <span>Orders: <strong className="text-white">{liveShopData.ordersCount}</strong></span>}
            {liveShopData.dbStatus && <span>DB: <strong className="text-white">{liveShopData.dbStatus}</strong></span>}
            {liveShopData.replicas !== undefined && (
              <span>
                Replicas: <strong className="text-[#2DD4BF]">{liveShopData.replicas}/{liveShopData.maxReplicas ?? 5}</strong>
              </span>
            )}
            <span className="text-indigo-300">{shopUrl}</span>
            <span className="text-amber-300">Key: {shopApiKey || DEFAULT_MONOLITH_CONFIG.sentinelKey}</span>
            <span className="text-slate-400">Last polled: {liveShopData.lastPolledAt}</span>
          </div>
        </div>
      )}

      {/* Primary Health KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              onClick={kpi.onClick}
              className="sentinel-panel group p-4 text-left transition-colors hover:border-indigo-500/40 hover:bg-[#131822]"
            >
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[11px] font-medium">{kpi.label}</span>
                <Icon className="h-4 w-4 text-slate-500 group-hover:text-indigo-400" />
              </div>
              <div className={`mt-2 text-2xl font-bold tracking-tight ${kpi.accent}`}>{kpi.value}</div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                <span>{kpi.sub}</span>
                <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100 text-indigo-400" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Sentinel Intelligence Panel */}
        <div className="sentinel-panel p-4 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">Sentinel Intelligence</h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                disabled={scanningAnomaly}
                onClick={async () => {
                  setScanningAnomaly(true);
                  const telemetry = liveShopData
                    ? `Live Shopping API ${liveShopData.service}: status=${liveShopData.status}, latencyMs=${liveShopData.latencyMs}, errorRatePct=${liveShopData.errorRatePct}, cpuPct=${liveShopData.cpuPct ?? 'n/a'}, memoryPct=${liveShopData.memoryPct ?? 'n/a'}`
                    : `Environment ${envInfo.name}: avgCpu=${avgCpu}%, avgMem=${avgMem}%, activeIncidents=${activeIncidents.length}`;
                  const res = await runLiveInference(
                    'anomaly',
                    `Analyze this telemetry snapshot for operational anomalies in 2 concise sentences: ${telemetry}`
                  );
                  setAnomalyScanResult(res.ok ? `[${res.modelUsed}] ${res.text}` : `Anomaly Model Notice: ${res.error}`);
                  setScanningAnomaly(false);
                }}
                className="rounded border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
              >
                {scanningAnomaly ? 'Scanning...' : approvedAnomalyModel ? 'Run Adaption Anomaly Scan' : 'Anomaly Scan (Needs Approval)'}
              </button>
              <button
                onClick={() => setActivePage('ai-investigation')}
                className="text-xs text-indigo-400 hover:text-indigo-300"
              >
                Open Investigation Workspace →
              </button>
            </div>
          </div>
          {anomalyScanResult && (
            <div className="mt-3 rounded border border-violet-500/30 bg-violet-950/20 p-2.5 text-xs font-mono text-violet-100">
              {anomalyScanResult}
            </div>
          )}
          <div className="mt-3 space-y-2.5">
            {insights.map((ins, i) => (
              <div
                key={i}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-[#1E2430] bg-[#0B0E14] p-3"
              >
                <div className="space-y-1">
                  <span
                    className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      ins.type === 'Confirmed Fact'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : ins.type === 'Detected Anomaly'
                        ? 'bg-amber-500/10 text-amber-400'
                        : 'bg-indigo-500/15 text-indigo-300'
                    }`}
                  >
                    {ins.type}
                  </span>
                  <p className="text-xs text-slate-200">{ins.text}</p>
                </div>
                <button
                  onClick={() => setActivePage(ins.page)}
                  className="shrink-0 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-indigo-500/40 hover:text-white"
                >
                  Inspect {ins.target}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Incident Overview */}
        <div className="sentinel-panel p-4">
          <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
            <h2 className="text-sm font-semibold text-white">Incident Overview</h2>
            <button
              onClick={() => setActivePage('incidents')}
              className="text-xs text-indigo-400 hover:text-indigo-300"
            >
              View All
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {envIncidents.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No incidents recorded in {envInfo.shortName}.
              </div>
            ) : (
              envIncidents.slice(0, 4).map((inc) => (
                <button
                  key={inc.id}
                  onClick={() => {
                    setSelectedIncidentId(inc.id);
                    setActivePage('incidents');
                  }}
                  className="w-full rounded-md border border-[#1E2430] bg-[#0B0E14] p-2.5 text-left hover:border-indigo-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-indigo-300">{inc.id}</span>
                    <SeverityBadge severity={inc.severity} />
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-200 truncate">{inc.title}</div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                    <span>Status: {inc.status}</span>
                    <span>{inc.duration}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Infrastructure Health & Live Operational Activity */}
      {/* Intelligent AI Anomaly Detection & Live Alerts */}
      <AnomalyDetectionPanel />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Infrastructure Health */}
        <div className="sentinel-panel p-4">
          <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
            <h2 className="text-sm font-semibold text-white">Infrastructure Health</h2>
            <div className="flex gap-1">
              {(['15m', '1h', '6h', '24h'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setTimeRange(r)}
                  className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                    timeRange === r ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {[
              { label: 'CPU Utilization', pct: avgCpu, icon: Cpu },
              { label: 'Memory Utilization', pct: avgMem, icon: Activity },
              { label: 'Disk Utilization', pct: envHosts[0]?.disk ?? 40, icon: HardDrive },
              { label: 'Network Throughput', pct: 48, icon: Network, valueText: `${envHosts[0]?.networkMbps ?? 120} Mbps` },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <Icon className="h-3.5 w-3.5 text-slate-400" />
                      {m.label}
                    </span>
                    <span className="font-mono text-slate-200">{m.valueText ?? `${m.pct}%`}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A202C]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        m.pct > 80 ? 'bg-rose-500' : m.pct > 65 ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(m.pct, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Operational Activity */}
        <div className="sentinel-panel p-4">
          <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
            <h2 className="text-sm font-semibold text-white">Recommended & Executed Recoveries</h2>
            <button
              onClick={() => setActivePage('recovery')}
              className="text-xs text-indigo-400 hover:text-indigo-300"
            >
              Open Recovery Center →
            </button>
          </div>
          <div className="mt-3 max-h-60 overflow-y-auto space-y-2">
            {recoveryActions
              .filter((r) => r.environmentId === activeEnvironment)
              .slice(0, 5)
              .map((rec) => (
                <button
                  key={rec.id}
                  onClick={() => setActivePage('recovery')}
                  className="flex w-full items-start justify-between gap-3 rounded-md border border-[#1E2430] bg-[#0B0E14] p-2.5 text-left hover:border-indigo-500/40"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <span className="text-indigo-300">{rec.id}</span>
                      <span className="text-slate-400">• {rec.targetResource}</span>
                    </div>
                    <p className="text-xs font-medium text-slate-200 truncate">{rec.name}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[10px]">
                    <div
                      className={
                        rec.verificationStatus === 'passed'
                          ? 'text-emerald-400'
                          : rec.verificationStatus === 'failed'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }
                    >
                      {rec.executionStatus === 'completed'
                        ? `VERIFIED: ${rec.verificationStatus.toUpperCase()}`
                        : rec.approvalStatus.toUpperCase()}
                    </div>
                  </div>
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Full Incident Timelines & Operational Activity Footer */}
      <div className="sentinel-panel p-4">
        <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
          <h2 className="text-sm font-semibold text-white">Live Operational Activity</h2>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActivePage('change-history')}
              className="text-xs text-[#2DD4BF] hover:underline"
            >
              Incident Timelines & Recovery Reports →
            </button>
            <span className="font-mono text-[10px] text-slate-400">{envEvents.length} events</span>
          </div>
        </div>
        <div className="mt-3 max-h-48 overflow-y-auto space-y-2">
          {envEvents.slice(0, 6).map((ev) => (
            <button
              key={ev.id}
              onClick={() => setActivePage(ev.targetPage)}
              className="flex w-full items-start justify-between gap-3 rounded-md border border-[#1E2430] bg-[#0B0E14] p-2.5 text-left hover:border-indigo-500/40"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={ev.severity} />
                  <span className="font-mono text-[11px] text-slate-300">{ev.service}</span>
                </div>
                <p className="text-xs text-slate-200">{ev.description}</p>
              </div>
              <span className="shrink-0 font-mono text-[10px] text-slate-500">{ev.timestamp}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
