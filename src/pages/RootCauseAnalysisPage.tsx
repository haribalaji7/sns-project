import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  GitBranch,
  History,
  Layers,
  Network,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { OPS_AGENT_BASE, useSentinel } from '../context/sentinelHooks';
import type {
  AnomalyAlertRecord,
  RcaInvestigationReport,
  StructuredAnalysis,
} from '../types/sentinel';
import { SeverityBadge } from '../components/StatusBadge';

interface CorrelatedCluster {
  key: string;
  service: string;
  incidentId?: string;
  alerts: AnomalyAlertRecord[];
  logsCount: number;
  eventsCount: number;
  dependencies: string[];
  topSeverity: 'critical' | 'high' | 'medium' | 'low';
}

export const RootCauseAnalysisPage: React.FC = () => {
  const {
    activeEnvironment,
    incidents,
    anomalyAlerts,
    anomalyBaseline,
    logs,
    liveEvents,
    topologyNodes,
    topologyEdges,
    applications,
    containers,
    liveTelemetry,
    registerAiDiagnosis,
    setActivePage,
  } = useSentinel();

  const envIncidents = useMemo(
    () => incidents.filter((i) => i.environmentId === activeEnvironment),
    [incidents, activeEnvironment]
  );
  const envLogs = useMemo(
    () => logs.filter((l) => l.environmentId === activeEnvironment),
    [logs, activeEnvironment]
  );
  const envEvents = useMemo(
    () => liveEvents.filter((e) => e.environmentId === activeEnvironment),
    [liveEvents, activeEnvironment]
  );
  const envNodes = useMemo(
    () => topologyNodes.filter((n) => n.environmentId === activeEnvironment),
    [topologyNodes, activeEnvironment]
  );

  // Correlate multiple alerts, logs, events, and service dependencies into unified incident clusters
  const clusters: CorrelatedCluster[] = useMemo(() => {
    const map = new Map<string, CorrelatedCluster>();

    const findDependencies = (svc: string): string[] => {
      const lower = svc.toLowerCase();
      const matchedNode = envNodes.find(
        (n) => n.label.toLowerCase().includes(lower) || n.id.toLowerCase().includes(lower)
      );
      const depSet = new Set<string>();
      if (matchedNode) {
        topologyEdges.forEach((edge) => {
          if (edge.source === matchedNode.id) {
            const target = envNodes.find((n) => n.id === edge.target);
            if (target) depSet.add(target.label);
          }
          if (edge.target === matchedNode.id) {
            const source = envNodes.find((n) => n.id === edge.source);
            if (source) depSet.add(source.label);
          }
        });
      }
      const appMatch = applications.find(
        (a) =>
          a.environmentId === activeEnvironment &&
          (a.name.toLowerCase().includes(lower) ||
            a.dependencies.some((d) => d.toLowerCase().includes(lower)))
      );
      appMatch?.dependencies.forEach((d) => depSet.add(d));
      if (depSet.size === 0) {
        depSet.add('commerce-postgres-db');
        depSet.add('api-gateway-edge');
      }
      return Array.from(depSet);
    };

    // Seed clusters from active anomaly alerts
    anomalyAlerts.forEach((alert) => {
      const svc = alert.service || 'monolith-commerce-api';
      const existing = map.get(svc) ?? {
        key: svc,
        service: svc,
        alerts: [],
        logsCount: 0,
        eventsCount: 0,
        dependencies: findDependencies(svc),
        topSeverity: 'low' as const,
      };
      existing.alerts.push(alert);
      if (
        alert.severity === 'critical' ||
        (alert.severity === 'high' && existing.topSeverity !== 'critical')
      ) {
        existing.topSeverity = alert.severity;
      } else if (existing.topSeverity === 'low') {
        existing.topSeverity = alert.severity === 'info' ? 'low' : alert.severity;
      }
      map.set(svc, existing);
    });

    // Attach open incidents sharing services
    envIncidents
      .filter((i) => i.status !== 'Resolved' && i.status !== 'Cancelled')
      .forEach((inc) => {
        const svc = inc.affectedServices[0] || 'checkout-api';
        const existing = map.get(svc) ?? {
          key: svc,
          service: svc,
          alerts: [],
          logsCount: 0,
          eventsCount: 0,
          dependencies: findDependencies(svc),
          topSeverity: inc.severity === 'info' ? 'low' : inc.severity,
        };
        existing.incidentId = inc.id;
        map.set(svc, existing);
      });

    // Fallback default cluster if none exist yet
    if (map.size === 0) {
      map.set('monolith-commerce-api', {
        key: 'monolith-commerce-api',
        service: 'monolith-commerce-api',
        alerts: [],
        logsCount: envLogs.length,
        eventsCount: envEvents.length,
        dependencies: findDependencies('monolith-commerce-api'),
        topSeverity: 'medium',
      });
    }

    // Count matching logs & operational events per cluster
    return Array.from(map.values()).map((c) => {
      const lower = c.service.toLowerCase();
      return {
        ...c,
        logsCount: envLogs.filter(
          (l) =>
            l.service.toLowerCase().includes(lower) ||
            l.message.toLowerCase().includes(lower)
        ).length,
        eventsCount: envEvents.filter(
          (e) =>
            e.service.toLowerCase().includes(lower) ||
            e.description.toLowerCase().includes(lower)
        ).length,
      };
    });
  }, [activeEnvironment, anomalyAlerts, applications, envEvents, envIncidents, envLogs, envNodes, topologyEdges]);

  const [selectedServiceKey, setSelectedServiceKey] = useState<string>('');
  const [investigating, setInvestigating] = useState<boolean>(false);
  const [rcaError, setRcaError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<RcaInvestigationReport | null>(null);
  const [rcaHistory, setRcaHistory] = useState<RcaInvestigationReport[]>([]);
  const [approvalSentId, setApprovalSentId] = useState<string | null>(null);

  const selectedCluster =
    clusters.find((c) => c.key === selectedServiceKey) ?? clusters[0];

  // Fetch existing RCA reports once on mount
  useEffect(() => {
    let active = true;
    fetch(`${OPS_AGENT_BASE}/api/rca/history`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.reports)) return;
        setRcaHistory(data.reports);
        if (data.reports.length > 0) {
          setActiveReport((curr) => curr ?? data.reports[0]);
        }
      })
      .catch(() => {
        // Ops agent offline fallback
      });
    return () => {
      active = false;
    };
  }, []);

  // Build visual dependency graph (Upstream -> Impacted Service -> Downstream Dependencies)
  const dependencyGraph = useMemo(() => {
    const svc = selectedCluster?.service ?? 'monolith-commerce-api';
    const lower = svc.toLowerCase();
    const matchedNode = envNodes.find(
      (n) => n.label.toLowerCase().includes(lower) || n.id.toLowerCase().includes(lower)
    );

    const upstream: Array<{ name: string; protocol: string; status: string }> = [];
    const downstream: Array<{ name: string; protocol: string; status: string }> = [];

    if (matchedNode) {
      topologyEdges.forEach((edge) => {
        if (edge.target === matchedNode.id) {
          const src = envNodes.find((n) => n.id === edge.source);
          if (src) upstream.push({ name: src.label, protocol: edge.protocol, status: src.status });
        }
        if (edge.source === matchedNode.id) {
          const dst = envNodes.find((n) => n.id === edge.target);
          if (dst) downstream.push({ name: dst.label, protocol: edge.protocol, status: dst.status });
        }
      });
    }

    if (upstream.length === 0) {
      upstream.push({ name: 'Ingress / API Gateway', protocol: 'HTTP', status: 'healthy' });
    }
    if (downstream.length === 0) {
      downstream.push({
        name: selectedCluster?.dependencies[0] || 'commerce-postgres-db',
        protocol: 'TCP',
        status: selectedCluster?.alerts.some((a) => a.category === 'latency_increase')
          ? 'degraded'
          : 'healthy',
      });
    }

    const impactedHealthy =
      !selectedCluster?.alerts.some((a) => a.status === 'active') &&
      !containers.some((c) => c.name === svc && c.status === 'critical');

    return {
      upstream,
      impacted: {
        name: svc,
        status: impactedHealthy ? 'healthy' : 'critical',
        correlatedCount: selectedCluster?.alerts.length ?? 0,
      },
      downstream,
    };
  }, [containers, envNodes, selectedCluster, topologyEdges]);

  const handleRunRca = async (clusterToAnalyze: CorrelatedCluster = selectedCluster) => {
    if (!clusterToAnalyze) return;
    setInvestigating(true);
    setRcaError(null);
    setApprovalSentId(null);

    const lower = clusterToAnalyze.service.toLowerCase();
    const relevantLogs = envLogs
      .filter(
        (l) =>
          l.service.toLowerCase().includes(lower) ||
          l.message.toLowerCase().includes(lower) ||
          l.severity === 'critical' ||
          l.severity === 'high'
      )
      .slice(0, 10)
      .map((l) => `[${l.timestamp}] [${l.severity.toUpperCase()}] ${l.service}: ${l.message}`);

    const relevantEvents = envEvents
      .filter(
        (e) =>
          e.service.toLowerCase().includes(lower) ||
          e.description.toLowerCase().includes(lower) ||
          e.severity === 'critical' ||
          e.severity === 'high'
      )
      .slice(0, 8)
      .map((e) => `[${e.timestamp}] ${e.service}: ${e.description}`);

    const inc = envIncidents.find((i) => i.id === clusterToAnalyze.incidentId);
    inc?.timeline.forEach((t) => {
      relevantEvents.push(`[${t.timestamp}] ${t.actor}: ${t.action}`);
    });

    const containerMatch = containers.find((c) => c.name.toLowerCase().includes(lower));

    try {
      const res = await fetch(`${OPS_AGENT_BASE}/api/rca/investigate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incidentId: clusterToAnalyze.incidentId || `RCA-INC-${clusterToAnalyze.service}`,
          serviceName: clusterToAnalyze.service,
          dependencies: clusterToAnalyze.dependencies,
          correlatedAlerts: clusterToAnalyze.alerts,
          logs: relevantLogs,
          events: relevantEvents,
          metrics: {
            cpuPct: containerMatch?.cpu ?? liveTelemetry?.host.cpuPct ?? 24,
            memoryPct: liveTelemetry?.host.memoryPct ?? anomalyBaseline?.avgMemoryPct ?? 68,
            latencyMs: liveTelemetry?.shop.latencyMs ?? anomalyBaseline?.avgLatencyMs ?? 45,
            trafficRps: anomalyBaseline?.avgTrafficRps ?? 48,
            errorRatePct:
              clusterToAnalyze.alerts.some((a) => a.category === 'system_failure') ? 100 : 2.5,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.report) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setActiveReport(data.report);
      setRcaHistory((prev) => [data.report, ...prev.filter((r) => r.rca_id !== data.report.rca_id)].slice(0, 20));
    } catch (err) {
      setRcaError(err instanceof Error ? err.message : 'RCA investigation failed');
    } finally {
      setInvestigating(false);
    }
  };

  const handleSendToApprovals = () => {
    if (!activeReport) return;
    const analysisPayload: StructuredAnalysis = {
      analysis_id: activeReport.rca_id,
      incident_id: activeReport.incident_id,
      service_name: activeReport.service_name,
      model_used: activeReport.model_used,
      created_at: activeReport.created_at,
      approval_status: 'pending',
      probable_root_cause: activeReport.primary_root_cause,
      confidence_level:
        activeReport.confidence_pct >= 80
          ? 'high'
          : activeReport.confidence_pct >= 55
          ? 'medium'
          : 'low',
      supporting_evidence: [
        ...activeReport.evidence_breakdown.logs.slice(0, 2),
        ...activeReport.evidence_breakdown.metrics.slice(0, 2),
      ],
      alternative_causes: activeReport.potential_causes.slice(1).map((c) => c.title),
      recommended_recovery_action: activeReport.recommended_recovery_action,
      potential_risks: activeReport.dependency_impact_summary,
      required_approval_level: 'Incident Commander | Approver',
      verification_steps: activeReport.verification_steps,
    };

    const recId = registerAiDiagnosis({
      analysis: analysisPayload,
      environmentId: activeEnvironment,
    });
    setApprovalSentId(recId);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <BrainCircuit className="h-5 w-5 text-[#2DD4BF]" />
            <h1 className="text-lg font-semibold text-white">Intelligent Root Cause Analysis</h1>
            <span className="rounded border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2DD4BF]">
              MULTI-SIGNAL CORRELATION
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Analyze logs, metrics, and operational events, correlate related alerts into unified incidents, trace service dependencies, and generate evidence-backed root causes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCluster?.key ?? ''}
            onChange={(e) => setSelectedServiceKey(e.target.value)}
            className="rounded border border-[#242C3A] bg-[#0B0E14] px-3 py-1.5 text-xs text-white focus:border-[#60A5FA] focus:outline-none"
          >
            {clusters.map((c) => (
              <option key={c.key} value={c.key}>
                {c.service} ({c.alerts.length} alerts • {c.logsCount} logs)
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={investigating || !selectedCluster}
            onClick={() => void handleRunRca(selectedCluster)}
            className="inline-flex items-center gap-1.5 rounded bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {investigating ? 'Correlating & Analyzing...' : 'Run Intelligent RCA'}
          </button>
        </div>
      </div>

      {rcaError && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {rcaError}
        </div>
      )}

      {/* Section 1: Correlated Alert Clusters */}
      <div className="sentinel-panel p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-[#1E2430] pb-2.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">
              Correlated Alert & Failure Clusters
            </h2>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            {clusters.length} correlated service groups
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {clusters.map((cluster) => {
            const isSelected = selectedCluster?.key === cluster.key;
            return (
              <button
                key={cluster.key}
                type="button"
                onClick={() => setSelectedServiceKey(cluster.key)}
                className={`rounded-md border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#60A5FA] bg-[#161B26]'
                    : 'border-[#1E2430] bg-[#0B0E14] hover:border-[#2E384B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-white truncate">
                    {cluster.service}
                  </span>
                  <SeverityBadge severity={cluster.topSeverity} />
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px]">
                  <span className="rounded border border-[#242C3A] bg-[#131822] px-1.5 py-0.5 text-[#2DD4BF]">
                    {cluster.alerts.length} correlated alerts
                  </span>
                  <span className="rounded border border-[#242C3A] bg-[#131822] px-1.5 py-0.5 text-slate-300">
                    {cluster.logsCount} logs
                  </span>
                  <span className="rounded border border-[#242C3A] bg-[#131822] px-1.5 py-0.5 text-slate-300">
                    {cluster.eventsCount} events
                  </span>
                </div>

                {cluster.alerts.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {cluster.alerts.slice(0, 2).map((a) => (
                      <div key={a.id} className="truncate text-[11px] text-slate-400">
                        • [{a.category.replace('_', ' ')}] {a.title}
                      </div>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Service & Dependency Blast-Radius Relationship Graph */}
      <div className="sentinel-panel p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-[#1E2430] pb-2.5">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-[#2DD4BF]" />
            <h2 className="text-sm font-semibold text-white">
              Service Relationships & Failure Propagation Path
            </h2>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Upstream → Impacted Service → Downstream Dependencies
          </span>
        </div>

        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-5">
          {/* Upstream callers */}
          <div className="space-y-2 md:col-span-1">
            <div className="text-[10px] font-mono uppercase text-slate-400">Upstream Callers</div>
            {dependencyGraph.upstream.map((node) => (
              <div
                key={node.name}
                className="rounded border border-[#242C3A] bg-[#0B0E14] p-2.5 text-xs"
              >
                <div className="font-medium text-white truncate">{node.name}</div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  {node.protocol} • {node.status}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:flex items-center justify-center text-slate-500">
            <ArrowRight className="h-5 w-5 text-[#60A5FA]" />
          </div>

          {/* Primary Affected Service */}
          <div className="md:col-span-1">
            <div className="text-[10px] font-mono uppercase text-[#93C5FD] mb-2">
              Affected Service
            </div>
            <div
              className={`rounded-md border p-3 ${
                dependencyGraph.impacted.status === 'critical'
                  ? 'border-rose-500/50 bg-rose-950/20'
                  : 'border-[#60A5FA]/50 bg-[#161B26]'
              }`}
            >
              <div className="font-mono text-xs font-bold text-white truncate">
                {dependencyGraph.impacted.name}
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px]">
                <span
                  className={
                    dependencyGraph.impacted.status === 'critical'
                      ? 'text-rose-300'
                      : 'text-[#2DD4BF]'
                  }
                >
                  {dependencyGraph.impacted.status.toUpperCase()}
                </span>
                <span className="text-slate-300">
                  {dependencyGraph.impacted.correlatedCount} alerts
                </span>
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center justify-center text-slate-500">
            <ArrowRight className="h-5 w-5 text-[#2DD4BF]" />
          </div>

          {/* Downstream Dependencies */}
          <div className="space-y-2 md:col-span-1">
            <div className="text-[10px] font-mono uppercase text-slate-400">
              Downstream Dependencies
            </div>
            {dependencyGraph.downstream.map((node) => (
              <div
                key={node.name}
                className={`rounded border p-2.5 text-xs ${
                  node.status === 'degraded'
                    ? 'border-amber-500/40 bg-amber-950/15'
                    : 'border-[#242C3A] bg-[#0B0E14]'
                }`}
              >
                <div className="font-medium text-white truncate">{node.name}</div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  {node.protocol} • {node.status}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 3: Active RCA Findings, Potential Causes & Operational Evidence */}
      {activeReport ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-8 space-y-4">
            {/* Primary Root Cause & Causal Explanation */}
            <div className="sentinel-panel border-[#60A5FA]/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2430] pb-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#2DD4BF]" />
                  <h2 className="text-sm font-semibold text-white">
                    Root Cause Finding — {activeReport.service_name}
                  </h2>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    {activeReport.confidence_pct}% CONFIDENCE
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                  <Cpu className="h-3 w-3 text-indigo-400" />
                  <span>{activeReport.model_used}</span>
                  <span>• {activeReport.time_label}</span>
                </div>
              </div>

              <div className="rounded-md border border-[#242C3A] bg-[#0B0E14] p-3">
                <div className="text-[10px] font-mono uppercase text-[#2DD4BF]">
                  Probable Root Cause
                </div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {activeReport.primary_root_cause}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {activeReport.explanation_narrative}
                </p>
                <div className="mt-2 text-[11px] text-slate-400">
                  <strong className="text-slate-200">Dependency Impact:</strong>{' '}
                  {activeReport.dependency_impact_summary}
                </div>
              </div>

              {/* Ranked Potential Causes */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  Ranked Potential Causes of Incident
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {activeReport.potential_causes.map((cause, idx) => (
                    <div
                      key={`${cause.title}-${idx}`}
                      className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase text-indigo-300">
                          #{idx + 1} • {cause.category.replace('_', ' ')}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#2DD4BF]">
                          {cause.probability_pct}%
                        </span>
                      </div>
                      <div className="text-xs font-medium text-white">{cause.title}</div>
                      <p className="text-[11px] text-slate-400">{cause.rationale}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Safe Remediation & Human-in-the-Loop Gate */}
              <div className="flex flex-col gap-3 rounded-md border border-[#242C3A] bg-[#131822] p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-[10px] font-mono uppercase text-amber-300">
                    Recommended Recovery Action
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-white">
                    {activeReport.recommended_recovery_action}
                  </div>
                </div>
                {approvalSentId ? (
                  <button
                    type="button"
                    onClick={() => setActivePage('approvals')}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Queued ({approvalSentId}) → Open Approvals
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendToApprovals}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Send to Manage → Approvals
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Operational Evidence Tri-Pane (Logs, Metrics, Events) */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="sentinel-panel p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <FileText className="h-3.5 w-3.5 text-rose-400" />
                  <span>Log Evidence</span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {activeReport.evidence_breakdown.logs.length > 0 ? (
                    activeReport.evidence_breakdown.logs.map((line, i) => (
                      <div
                        key={i}
                        className="rounded border border-[#1E2430] bg-[#0B0E14] p-2 font-mono text-[10px] text-slate-300 break-words"
                      >
                        {line}
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-slate-500">No error logs matched.</div>
                  )}
                </div>
              </div>

              <div className="sentinel-panel p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Activity className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>Metric Evidence</span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {activeReport.evidence_breakdown.metrics.map((m, i) => (
                    <div
                      key={i}
                      className="rounded border border-[#1E2430] bg-[#0B0E14] p-2 font-mono text-[10px] text-[#2DD4BF]"
                    >
                      {m}
                    </div>
                  ))}
                </div>
              </div>

              <div className="sentinel-panel p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                  <span>Operational Events</span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {activeReport.evidence_breakdown.events.length > 0 ? (
                    activeReport.evidence_breakdown.events.map((ev, i) => (
                      <div
                        key={i}
                        className="rounded border border-[#1E2430] bg-[#0B0E14] p-2 font-mono text-[10px] text-slate-300"
                      >
                        {ev}
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-slate-500">No operational events attached.</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar: RCA History */}
          <div className="xl:col-span-4 sentinel-panel p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-2.5">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-slate-400" />
                <h2 className="text-sm font-semibold text-white">RCA Investigation History</h2>
              </div>
              <span className="font-mono text-[10px] text-slate-400">{rcaHistory.length} saved</span>
            </div>

            <div className="space-y-2 max-h-[460px] overflow-y-auto">
              {rcaHistory.map((rep) => {
                const isActive = activeReport?.rca_id === rep.rca_id;
                return (
                  <button
                    key={rep.rca_id}
                    type="button"
                    onClick={() => setActiveReport(rep)}
                    className={`w-full rounded border p-2.5 text-left transition-colors ${
                      isActive
                        ? 'border-[#60A5FA] bg-[#161B26]'
                        : 'border-[#1E2430] bg-[#0B0E14] hover:border-[#2E384B]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-[#2DD4BF]">{rep.service_name}</span>
                      <span className="text-slate-400">{rep.time_label}</span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-white line-clamp-2">
                      {rep.primary_root_cause}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>{rep.confidence_pct}% confidence</span>
                      <span>{rep.correlated_alert_ids.length} correlated alerts</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="sentinel-panel p-6 text-center space-y-2">
          <GitBranch className="mx-auto h-6 w-6 text-[#2DD4BF]" />
          <div className="text-sm font-medium text-white">
            Select a service or correlated alert cluster and click Run Intelligent RCA
          </div>
          <p className="text-xs text-slate-400">
            Sentinel AI will correlate logs, metrics, operational events, and dependency paths to diagnose failures with verifiable evidence.
          </p>
        </div>
      )}
    </div>
  );
};
