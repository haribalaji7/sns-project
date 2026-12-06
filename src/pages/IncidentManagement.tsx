import React, { useState } from 'react';
import { Bot, CheckCircle2, Clock, ShieldAlert, Sparkles } from 'lucide-react';
import { OPS_AGENT_BASE, useSentinel } from '../context/sentinelHooks';
import { SeverityBadge } from '../components/StatusBadge';
import { StructuredRCACard, TelemetryTestModal, type StructuredAnalysis } from '../components/StructuredRCACard';
import type { IncidentStatus } from '../types/sentinel';

const LIFECYCLE_STATES: IncidentStatus[] = [
  'Detected',
  'Acknowledged',
  'Investigating',
  'Diagnosed',
  'Awaiting approval',
  'Remediating',
  'Verifying',
  'Resolved',
  'Escalated',
  'Reopened',
  'Cancelled',
];

export const IncidentManagement: React.FC<{ mode?: 'problems' | 'incidents' }> = ({ mode = 'incidents' }) => {
  const {
    activeEnvironment,
    incidents,
    selectedIncidentId,
    setSelectedIncidentId,
    transitionIncident,
    setActivePage,
    logs,
    liveShopData,
    registerAiDiagnosis,
  } = useSentinel();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [structuredAnalysis, setStructuredAnalysis] = useState<StructuredAnalysis | null>(null);
  const [showTestModal, setShowTestModal] = useState(false);

  const runStructuredAnalyze = async (inc: NonNullable<typeof selected>) => {
    setAnalyzingAi(true);
    setAiError(null);
    try {
      const relevantLogs = logs
        .filter((l) => l.incidentId === inc.id || inc.affectedServices.includes(l.service))
        .slice(0, 8)
        .map((l) => `${l.timestamp} [${l.severity}] ${l.service}: ${l.message}`);
      const res = await fetch(`${OPS_AGENT_BASE}/api/ai/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incidentId: inc.id,
          serviceName: inc.affectedServices.join(', '),
          environment: inc.environmentId,
          description: `${inc.title} — ${inc.businessImpact}`,
          metrics: {
            CPU_LOAD: liveShopData?.cpuPct ? `${liveShopData.cpuPct}%` : '76%',
            MEMORY_LOAD: liveShopData?.memoryPct ? `${liveShopData.memoryPct}%` : '82%',
            DELAY: liveShopData?.latencyMs ? `${liveShopData.latencyMs}ms` : '410ms',
            errorRatePct: liveShopData?.errorRatePct ? `${liveShopData.errorRatePct}%` : '1.42%',
          },
          logs: relevantLogs.length > 0 ? relevantLogs : inc.hypotheses.flatMap((h) => h.evidence),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAiError(data.error || `HTTP ${res.status}`);
      } else {
        registerAiDiagnosis({ analysis: data.analysis, environmentId: inc.environmentId });
        setStructuredAnalysis(data.analysis);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to reach Sentinel AI backend (:4100)');
    } finally {
      setAnalyzingAi(false);
    }
  };

  const envIncidents = incidents.filter(
    (i) => i.environmentId === activeEnvironment && (statusFilter === 'all' || i.status === statusFilter)
  );
  const selected = envIncidents.find((i) => i.id === selectedIncidentId) ?? envIncidents[0] ?? null;

  const handleTransition = (next: IncidentStatus) => {
    if (!selected) return;
    const res = transitionIncident(selected.id, next);
    if (!res.ok) {
      setTransitionError(res.error ?? 'Transition blocked');
    } else {
      setTransitionError(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">
            {mode === 'problems' ? 'Detected Problems' : 'Incident Management'}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === 'problems'
              ? 'Active operational problems, severity classification, and root-cause drill-down.'
              : 'Structured incident lifecycle, responder accountability, and verification-gated resolution.'}
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded border border-[#242C3A] bg-[#131822] px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="all">All Statuses ({envIncidents.length})</option>
          {LIFECYCLE_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Incident Table */}
      <div className="sentinel-panel overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
            <tr>
              <th className="px-4 py-2.5">ID</th>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Severity</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Commander</th>
              <th className="px-4 py-2.5">Assignee</th>
              <th className="px-4 py-2.5">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2430]">
            {envIncidents.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No incidents in this environment.
                </td>
              </tr>
            ) : (
              envIncidents.map((inc) => (
                <tr
                  key={inc.id}
                  onClick={() => {
                    setSelectedIncidentId(inc.id);
                    setTransitionError(null);
                    setStructuredAnalysis(null);
                    setAiError(null);
                  }}
                  className={`cursor-pointer transition-colors ${
                    selected?.id === inc.id ? 'bg-indigo-500/10' : 'hover:bg-[#131822]'
                  }`}
                >
                  <td className="px-4 py-2.5 font-mono font-semibold text-indigo-300">{inc.id}</td>
                  <td className="px-4 py-2.5 text-slate-200 font-medium">{inc.title}</td>
                  <td className="px-4 py-2.5">
                    <SeverityBadge severity={inc.severity} />
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded border border-[#242C3A] bg-[#131822] px-2 py-0.5 text-[11px] text-slate-200">
                      {inc.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">{inc.incidentCommander}</td>
                  <td className="px-4 py-2.5 text-slate-300">{inc.assignee}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-400">{inc.duration}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 3-Part Incident Detail Workspace */}
      {selected && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Summary & Responders */}
          <div className="sentinel-panel p-4 lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-2">
              <span className="font-mono text-xs font-semibold text-indigo-300">{selected.id}</span>
              <SeverityBadge severity={selected.severity} />
            </div>
            <h2 className="text-sm font-semibold text-white">{selected.title}</h2>
            <p className="text-xs text-slate-300">{selected.businessImpact}</p>

            <div className="space-y-1.5 pt-2 border-t border-[#1E2430] text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Incident Commander:</span>
                <span className="text-slate-200">{selected.incidentCommander}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Technical Responder:</span>
                <span className="text-slate-200">{selected.assignee}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Verification:</span>
                <span
                  className={`font-mono uppercase ${
                    selected.verificationStatus === 'passed' ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {selected.verificationStatus}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#1E2430] space-y-2">
              <div className="text-[11px] font-semibold uppercase text-slate-400">Transition Status</div>
              <div className="flex flex-wrap gap-1.5">
                {(['Acknowledged', 'Investigating', 'Escalated', 'Resolved'] as IncidentStatus[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => handleTransition(st)}
                    className="rounded border border-[#242C3A] bg-[#131822] px-2 py-1 text-[11px] text-slate-200 hover:border-indigo-500/40"
                  >
                    {st}
                  </button>
                ))}
              </div>
              {transitionError && (
                <div className="rounded border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-300 flex items-start gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{transitionError}</span>
                </div>
              )}
            </div>
          </div>

          {/* Center: Chronological Timeline */}
          <div className="sentinel-panel p-4 lg:col-span-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#1E2430] pb-2">
              <Clock className="h-4 w-4 text-slate-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Incident Timeline</h3>
            </div>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {selected.timeline.map((ev) => (
                <div key={ev.id} className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5 text-xs">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>
                      {ev.actor} ({ev.role})
                    </span>
                    <span>{ev.timestamp}</span>
                  </div>
                  <div className="mt-1 text-slate-200">{ev.action}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: AI Investigation & Actions */}
          <div className="sentinel-panel p-4 lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-2">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-indigo-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">AI Root-Cause Summary</h3>
              </div>
              <button
                onClick={() => setShowTestModal(true)}
                className="text-[11px] font-mono text-[#60A5FA] hover:underline"
              >
                Test Telemetry
              </button>
            </div>
            <div className="rounded border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-slate-200">
              <div className="flex items-center justify-between font-mono text-[11px] text-indigo-300 mb-1">
                <span>Probable Root Cause</span>
                <span>Confidence: {selected.aiConfidencePct}%</span>
              </div>
              <p>{selected.probableRootCause}</p>
            </div>

            <button
              disabled={analyzingAi}
              onClick={() => runStructuredAnalyze(selected)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded bg-[#246BFD] py-2 text-xs font-medium text-white hover:bg-[#1D5AE0] disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analyzingAi ? 'Analyzing with Sentinel AI (Adaption)...' : 'Analyze with Sentinel AI (Adaption)'}
            </button>

            {aiError && (
              <div className="rounded border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-300">
                {aiError}
              </div>
            )}

            {structuredAnalysis && (
              <StructuredRCACard
                analysis={structuredAnalysis}
                onApproved={(updated) => setStructuredAnalysis(updated)}
              />
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setActivePage('ai-investigation')}
                className="flex-1 rounded border border-[#242C3A] bg-[#131822] py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/40"
              >
                Full AI RCA
              </button>
              <button
                onClick={() => setActivePage('recovery')}
                className="flex-1 rounded bg-indigo-600 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 flex items-center justify-center gap-1"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Recovery Center
              </button>
            </div>
          </div>
        </div>
      )}

      <TelemetryTestModal
        open={showTestModal}
        onClose={() => setShowTestModal(false)}
        onAnalyzed={(a) => setStructuredAnalysis(a)}
      />
    </div>
  );
};
