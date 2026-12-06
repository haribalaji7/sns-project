import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, Sparkles, X } from 'lucide-react';
import { OPS_AGENT_BASE, useSentinel } from '../context/sentinelHooks';
import type { StructuredAnalysis } from '../types/sentinel';

export type { StructuredAnalysis };

export const StructuredRCACard: React.FC<{
  analysis: StructuredAnalysis;
  onApproved: (updated: StructuredAnalysis) => void;
}> = ({ analysis, onApproved }) => {
  const { currentUserRole, addAuditEntry, activeEnvironment, recoveryActions, approveRecovery, executeRecovery } = useSentinel();
  const [approving, setApproving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const confBadge =
    analysis.confidence_level === 'high'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
      : analysis.confidence_level === 'medium'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
      : 'bg-rose-500/15 text-rose-400 border-rose-500/30';

  const handleApprove = async () => {
    setApproving(true);
    setErrMsg(null);
    try {
      const res = await fetch(`${OPS_AGENT_BASE}/api/ai/remediate/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sentinel-Role': currentUserRole,
        },
        body: JSON.stringify({
          analysisId: analysis.analysis_id,
          incidentId: analysis.incident_id,
          action: analysis.recommended_recovery_action,
          approverName: 'Marcus Vance',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrMsg(data.error || `HTTP ${res.status}`);
      } else {
        const linked = recoveryActions.find(
          (r) => r.incidentId === analysis.incident_id && r.approvalStatus === 'pending'
        );
        if (linked) {
          approveRecovery(linked.id, 'approved', 'Approved from AI Investigation RCA');
          executeRecovery(linked.id);
        }
        onApproved({
          ...analysis,
          approval_status: 'approved',
          approved_by: data.analysis?.approved_by || currentUserRole,
          approved_at: data.analysis?.approved_at || new Date().toISOString(),
        });
        addAuditEntry({
          actor: currentUserRole,
          role: currentUserRole,
          action: 'APPROVE_AI_REMEDIATION',
          target: `${analysis.incident_id} (${analysis.analysis_id})`,
          environmentId: activeEnvironment,
          reason: analysis.recommended_recovery_action,
          result: 'success',
        });
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Approval request failed');
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="rounded-md border border-[#246BFD]/40 bg-[#0D1119] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2430] pb-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#60A5FA]" />
          <span className="font-semibold text-white">Adaption AI Structured RCA</span>
          <span className="font-mono text-[10px] text-slate-400">({analysis.model_used})</span>
        </div>
        <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${confBadge}`}>
          Confidence: {analysis.confidence_level}
        </span>
      </div>

      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Probable Root Cause</div>
        <p className="mt-1 text-slate-100 leading-relaxed">{analysis.probable_root_cause}</p>
      </div>

      {analysis.supporting_evidence.length > 0 && (
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Supporting Evidence</div>
          <ul className="mt-1 space-y-1 font-mono text-[11px] text-slate-300">
            {analysis.supporting_evidence.map((ev, idx) => (
              <li key={idx}>• {ev}</li>
            ))}
          </ul>
        </div>
      )}

      {analysis.alternative_causes.length > 0 && (
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Alternative Causes</div>
          <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">
            {analysis.alternative_causes.map((alt, idx) => (
              <li key={idx}>- {alt}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded border border-[#1E2430] bg-[#090B10] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            Recommended Safe Action
          </span>
          <span className="font-mono text-[10px] text-slate-400">Approval: {analysis.required_approval_level}</span>
        </div>
        <p className="text-slate-100 font-medium">{analysis.recommended_recovery_action}</p>
        <div className="flex items-start gap-1.5 text-[11px] text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>Risks: {analysis.potential_risks}</span>
        </div>
        {analysis.verification_steps.length > 0 && (
          <div className="pt-1 border-t border-[#1E2430] space-y-0.5 text-[11px] text-slate-400">
            <div className="font-semibold text-slate-300">Verification Steps:</div>
            {analysis.verification_steps.map((vs, idx) => (
              <div key={idx}>✓ {vs}</div>
            ))}
          </div>
        )}
      </div>

      {errMsg && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-300 flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-1">
        {analysis.approval_status === 'approved' ? (
          <div className="flex items-center gap-1.5 text-emerald-400 font-mono text-[11px]">
            <CheckCircle2 className="h-4 w-4" />
            <span>Approved by {analysis.approved_by}</span>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">Human approval required before any execution</span>
        )}

        {analysis.approval_status !== 'approved' && (
          <button
            disabled={approving}
            onClick={handleApprove}
            className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {approving ? 'Approving...' : 'Approve Remediation'}
          </button>
        )}
      </div>
    </div>
  );
};

export const TelemetryTestModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onAnalyzed: (analysis: StructuredAnalysis) => void;
}> = ({ open, onClose, onAnalyzed }) => {
  const [serviceName, setServiceName] = useState('checkout-api-pod-7f9d');
  const [cpuLoad, setCpuLoad] = useState('94%');
  const [memoryLoad, setMemoryLoad] = useState('89%');
  const [delayMs, setDelayMs] = useState('680ms');
  const [errorRate, setErrorRate] = useState('14.2% (HTTP 503)');
  const [logsText, setLogsText] = useState(
    'WARN Readiness probe failed: HTTP 503\nERROR ConnectionPoolTimeoutException: Waited 500ms for postgres connection\nWARN kubelet OOMWarning memory usage 89%'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${OPS_AGENT_BASE}/api/ai/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceName,
          metrics: {
            CPU_LOAD: cpuLoad,
            MEMORY_LOAD: memoryLoad,
            DELAY: delayMs,
            errorRatePct: errorRate,
          },
          logs: logsText,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || `HTTP ${res.status}`);
      } else {
        onAnalyzed(data.analysis);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach Sentinel AI backend');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-xl rounded-lg border border-[#242C3A] bg-[#10131B] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E2430] pb-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-[#60A5FA]" />
            Test Adaption Model with Sample Metrics & Logs
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleRun} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Service / Pod Name</label>
            <input
              type="text"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              className="w-full rounded border border-[#242C3A] bg-[#090B10] px-3 py-1.5 font-mono text-slate-200"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div>
              <label className="block text-slate-400 mb-1">CPU_LOAD</label>
              <input
                type="text"
                value={cpuLoad}
                onChange={(e) => setCpuLoad(e.target.value)}
                className="w-full rounded border border-[#242C3A] bg-[#090B10] px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">MEMORY_LOAD</label>
              <input
                type="text"
                value={memoryLoad}
                onChange={(e) => setMemoryLoad(e.target.value)}
                className="w-full rounded border border-[#242C3A] bg-[#090B10] px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">DELAY</label>
              <input
                type="text"
                value={delayMs}
                onChange={(e) => setDelayMs(e.target.value)}
                className="w-full rounded border border-[#242C3A] bg-[#090B10] px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Error Rate</label>
              <input
                type="text"
                value={errorRate}
                onChange={(e) => setErrorRate(e.target.value)}
                className="w-full rounded border border-[#242C3A] bg-[#090B10] px-2.5 py-1.5 font-mono text-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Pod / Application Logs</label>
            <textarea
              rows={4}
              value={logsText}
              onChange={(e) => setLogsText(e.target.value)}
              className="w-full rounded border border-[#242C3A] bg-[#090B10] p-2.5 font-mono text-slate-200"
            />
          </div>

          {error && (
            <div className="rounded border border-rose-500/40 bg-rose-500/10 p-2 text-rose-300">{error}</div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded px-3 py-1.5 text-slate-400 hover:text-white">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded bg-[#246BFD] px-4 py-1.5 font-medium text-white hover:bg-[#1D5AE0] disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? 'Analyzing with Adaption...' : 'Run /api/ai/analyze'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
