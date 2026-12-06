import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Database,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import { useAdaption } from '../context/adaptionHooks';
import { StructuredRCACard, TelemetryTestModal } from '../components/StructuredRCACard';
import { SeverityBadge } from '../components/StatusBadge';
import type { DemoProblemRecord, StructuredAnalysis } from '../types/sentinel';

type AdaptionTab = 'rectifier' | 'models' | 'logs';

export const AdaptionWorkspace: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    setActivePage,
    currentUserRole,
    demoProblems,
    injectDemoProblem,
    registerAiDiagnosis,
    resetDemoProblems,
    approveRecovery,
    executeRecovery,
  } = useSentinel();
  const {
    connectionState,
    connectionError,
    modelRegistry,
    integrationLogs,
    checkConnection,
    approveRegisteredModel,
    refreshLogs,
  } = useAdaption();

  const validTabs: AdaptionTab[] = ['rectifier', 'models', 'logs'];
  const tab: AdaptionTab = validTabs.includes(activeTab as AdaptionTab)
    ? (activeTab as AdaptionTab)
    : 'rectifier';
  const setTab = (t: AdaptionTab) => setActiveTab(t);

  const [selectedProblemId, setSelectedProblemId] = useState<string>(demoProblems[0]?.id || 'DEMO-PROB-101');
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [rectifyingId, setRectifyingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [showTestModal, setShowTestModal] = useState(false);
  const [savedAnalyses, setSavedAnalyses] = useState<StructuredAnalysis[]>([]);
  const [regError, setRegError] = useState<string | null>(null);

  const selectedProblem = demoProblems.find((p) => p.id === selectedProblemId) ?? demoProblems[0];

  const loadAnalysesHistory = async () => {
    try {
      const res = await fetch('http://localhost:4100/api/ai/analyses');
      if (res.ok) {
        const data = await res.json();
        setSavedAnalyses(data.analyses || []);
      }
    } catch {
      // backend offline
    }
  };

  useEffect(() => {
    let active = true;
    fetch('http://localhost:4100/api/ai/analyses')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.analyses) setSavedAnalyses(data.analyses);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab]);

  const handleInjectProblem = (id: string) => {
    setActionError(null);
    setActionBanner(null);
    setSelectedProblemId(id);
    injectDemoProblem(id);
  };

  const handleAnalyzeWithAdaption = async (prob: DemoProblemRecord) => {
    setAnalyzingId(prob.id);
    setActionError(null);
    setActionBanner(null);
    setSelectedProblemId(prob.id);
    try {
      const res = await fetch('http://localhost:4100/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incidentId: prob.id,
          serviceName: prob.serviceName,
          environment: prob.environment,
          description: prob.description,
          metrics: prob.metrics,
          logs: prob.logs,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setActionError(data.error || `Adaption API returned HTTP ${res.status}`);
      } else {
        const recId = registerAiDiagnosis({
          analysis: data.analysis,
          problemId: prob.id,
          environmentId: 'dev-sandbox',
        });
        setActionBanner(
          `Adaption AI diagnosed ${prob.id} (${data.analysis.confidence_level.toUpperCase()} confidence). Approval ${recId} is now queued in Manage → Approvals.`
        );
        loadAnalysesHistory();
        refreshLogs();
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Backend (:4100) unreachable. Run: npm run ops-agent');
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleRectifyProblem = async (prob: DemoProblemRecord) => {
    if (!prob.analysis) return;
    setRectifyingId(prob.id);
    setActionError(null);
    try {
      if (prob.linkedRecoveryId) {
        const appRes = approveRecovery(prob.linkedRecoveryId, 'approved', `Approved & rectified via Adaption AI (${prob.id})`);
        if (!appRes.ok) {
          setActionError(appRes.error || 'Approval denied');
          return;
        }
        executeRecovery(prob.linkedRecoveryId);
      } else {
        const res = await fetch('http://localhost:4100/api/ai/remediate/approve', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Sentinel-Role': currentUserRole,
          },
          body: JSON.stringify({
            analysisId: prob.analysis.analysis_id,
            incidentId: prob.id,
            action: prob.analysis.recommended_recovery_action,
            approverName: 'Marcus Vance',
            reason: `Approved Adaption AI rectification for ${prob.id}`,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setActionError(data.error || `HTTP ${res.status}`);
          return;
        }
      }

      setActionBanner(
        `Problem ${prob.id} approved, executed & verified across Manage → Approvals, Incidents, and Audit Logs!`
      );
      loadAnalysesHistory();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Rectification request failed');
    } finally {
      setRectifyingId(null);
    }
  };

  const handleResetAll = () => {
    resetDemoProblems();
    setSelectedProblemId('DEMO-PROB-101');
    setActionError(null);
    setActionBanner('All Demo Problems reset to baseline.');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#60A5FA]" />
            <h1 className="text-lg font-semibold text-white">Adaption AI — Incident Rectification Center</h1>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                connectionState === 'connected'
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {connectionState === 'connected' ? 'ADAPTION CONNECTED' : connectionState.replace('_', ' ')}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Diagnosing any problem automatically creates a pending approval in Manage → Approvals and syncs across Incidents, Recovery Center, and Audit Logs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActivePage('approvals')}
            className="rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
          >
            Open Manage → Approvals
          </button>
          <button
            onClick={() => setShowTestModal(true)}
            className="rounded border border-[#246BFD]/40 bg-[#246BFD]/15 px-3 py-1.5 text-xs font-medium text-[#60A5FA] hover:bg-[#246BFD]/25"
          >
            Test Custom Telemetry
          </button>
          <button
            onClick={checkConnection}
            className="inline-flex items-center gap-1.5 rounded border border-[#242C3A] bg-[#131822] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#246BFD]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Check API
          </button>
        </div>
      </div>

      {/* Focused 3-Tab Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#222530] bg-[#0B0E14] p-1">
        <div className="flex gap-1">
          {[
            { id: 'rectifier' as const, label: 'Demo Problems & AI Rectifier' },
            { id: 'models' as const, label: 'Model Registry & Status' },
            { id: 'logs' as const, label: 'Analysis History & API Logs' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id ? 'bg-[#246BFD] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'rectifier' && (
          <button
            onClick={handleResetAll}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" /> Reset Demo Problems
          </button>
        )}
      </div>

      {connectionError && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{connectionError}</span>
        </div>
      )}

      {actionError && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionBanner && (
        <div className="rounded border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs font-mono text-emerald-300 flex flex-wrap items-center justify-between gap-2">
          <span>{actionBanner}</span>
          <button
            onClick={() => setActivePage('approvals')}
            className="rounded bg-emerald-600/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-600/50"
          >
            View in Manage → Approvals
          </button>
        </div>
      )}

      {/* TAB 1: DEMO PROBLEMS & AI RECTIFIER */}
      {tab === 'rectifier' && selectedProblem && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Demo Problems Queue */}
          <div className="lg:col-span-5 space-y-2.5">
            {demoProblems.map((prob) => {
              const isSelected = selectedProblem.id === prob.id;
              return (
                <div
                  key={prob.id}
                  onClick={() => setSelectedProblemId(prob.id)}
                  className={`sentinel-panel p-3.5 cursor-pointer transition-colors space-y-2.5 ${
                    isSelected ? 'border-[#246BFD] bg-[#131824]' : 'hover:border-[#2C3446]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#60A5FA]">{prob.id}</span>
                      <SeverityBadge severity={prob.severity} />
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                        prob.status === 'rectified'
                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                          : prob.status === 'analyzed'
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                          : prob.status === 'injected'
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          : 'border-slate-700 bg-slate-800/40 text-slate-400'
                      }`}
                    >
                      {prob.status === 'rectified'
                        ? 'RECTIFIED'
                        : prob.status === 'analyzed'
                        ? 'AWAITING APPROVAL'
                        : prob.status === 'injected'
                        ? 'ACTIVE FAULT'
                        : 'DEMO READY'}
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-semibold text-white">{prob.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {prob.serviceName} · CPU {prob.metrics.CPU_LOAD} · Mem {prob.metrics.MEMORY_LOAD} · Delay {prob.metrics.DELAY} · Err {prob.metrics.errorRatePct}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {prob.status === 'idle' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleInjectProblem(prob.id);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/25"
                      >
                        <AlertOctagon className="h-3 w-3" />
                        1. Inject Demo Problem
                      </button>
                    )}

                    {(prob.status === 'idle' || prob.status === 'injected') && (
                      <button
                        disabled={analyzingId === prob.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAnalyzeWithAdaption(prob);
                        }}
                        className="inline-flex items-center gap-1 rounded bg-[#246BFD] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1D5AE0] disabled:opacity-40"
                      >
                        <Sparkles className="h-3 w-3" />
                        {analyzingId === prob.id ? 'Analyzing...' : '2. Diagnose with Adaption AI'}
                      </button>
                    )}

                    {prob.status === 'analyzed' && prob.analysis && (
                      <button
                        disabled={rectifyingId === prob.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRectifyProblem(prob);
                        }}
                        className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
                      >
                        <Wrench className="h-3 w-3" />
                        {rectifyingId === prob.id ? 'Rectifying...' : '3. Approve & Rectify'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Telemetry Evidence & Live Adaption AI Rectification Panel */}
          <div className="lg:col-span-7 space-y-4">
            <div className="sentinel-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#1E2430] pb-2.5">
                <div>
                  <span className="font-mono text-xs text-[#60A5FA]">{selectedProblem.id}</span>
                  <h2 className="text-sm font-semibold text-white">{selectedProblem.title}</h2>
                </div>
                <div className="flex gap-2">
                  {selectedProblem.status !== 'rectified' && (
                    <button
                      disabled={analyzingId === selectedProblem.id}
                      onClick={() => handleAnalyzeWithAdaption(selectedProblem)}
                      className="inline-flex items-center gap-1.5 rounded bg-[#246BFD] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D5AE0] disabled:opacity-40"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {analyzingId === selectedProblem.id ? 'Running Adaption AI...' : 'Run Adaption AI Analysis'}
                    </button>
                  )}
                  {selectedProblem.status === 'analyzed' && selectedProblem.analysis && (
                    <button
                      disabled={rectifyingId === selectedProblem.id}
                      onClick={() => handleRectifyProblem(selectedProblem)}
                      className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Approve & Rectify
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                  <div className="text-[10px] text-slate-400">CPU_LOAD</div>
                  <div className="font-mono font-semibold text-white mt-0.5">{selectedProblem.metrics.CPU_LOAD}</div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                  <div className="text-[10px] text-slate-400">MEMORY_LOAD</div>
                  <div className="font-mono font-semibold text-white mt-0.5">{selectedProblem.metrics.MEMORY_LOAD}</div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                  <div className="text-[10px] text-slate-400">DELAY</div>
                  <div className="font-mono font-semibold text-white mt-0.5">{selectedProblem.metrics.DELAY}</div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                  <div className="text-[10px] text-slate-400">ERROR RATE</div>
                  <div className="font-mono font-semibold text-white mt-0.5">{selectedProblem.metrics.errorRatePct}</div>
                </div>
              </div>

              <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 space-y-1 font-mono text-[11px] text-slate-300">
                <div className="text-[10px] uppercase text-slate-500 mb-1">Captured Logs</div>
                {selectedProblem.logs.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </div>
            </div>

            {selectedProblem.analysis ? (
              <StructuredRCACard
                analysis={selectedProblem.analysis}
                onApproved={() => {
                  setActionBanner(
                    `Problem ${selectedProblem.id} approved & rectified across Manage → Approvals, Incidents, and Audit Logs!`
                  );
                }}
              />
            ) : (
              <div className="sentinel-panel p-6 text-center text-xs text-slate-400">
                Click <strong className="text-white">Run Adaption AI Analysis</strong> to diagnose this problem and automatically queue an approval item in <strong className="text-amber-300">Manage → Approvals</strong>.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MODEL REGISTRY & STATUS */}
      {tab === 'models' && (
        <div className="space-y-3">
          {regError && (
            <div className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {regError}
            </div>
          )}
          <div className="sentinel-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#222530] bg-[#0B0D12] text-[11px] text-slate-400">
                <tr>
                  <th className="px-3 py-2">Model Name</th>
                  <th className="px-3 py-2">Purpose</th>
                  <th className="px-3 py-2">Model ID</th>
                  <th className="px-3 py-2">Deployment</th>
                  <th className="px-3 py-2">Approval</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1F2A]">
                {modelRegistry.map((m) => (
                  <tr key={m.id} className="hover:bg-[#14171F]">
                    <td className="px-3 py-2.5 font-semibold text-white font-mono">{m.modelName}</td>
                    <td className="px-3 py-2.5 font-mono uppercase text-[#60A5FA]">{m.purpose}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-300">{m.baseModel}</td>
                    <td className="px-3 py-2.5 text-slate-300">{m.deploymentStatus}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                          m.approvalStatus === 'Approved'
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                            : m.approvalStatus === 'Rejected'
                            ? 'border-rose-500/30 bg-rose-500/15 text-rose-400'
                            : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {m.approvalStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 flex gap-1.5">
                      <button
                        onClick={() => {
                          const r = approveRegisteredModel(m.id, 'Approved');
                          setRegError(r.ok ? null : r.error || 'Denied');
                        }}
                        className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                      >
                        <ShieldCheck className="h-3 w-3" /> Approve
                      </button>
                      <button
                        onClick={() => {
                          const r = approveRegisteredModel(m.id, 'Rejected');
                          setRegError(r.ok ? null : r.error || 'Denied');
                        }}
                        className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ANALYSIS HISTORY & API LOGS */}
      {tab === 'logs' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="sentinel-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Persisted AI Analyses ({savedAnalyses.length})</span>
              <button onClick={loadAnalysesHistory} className="text-xs text-[#60A5FA] hover:underline">
                Refresh
              </button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {savedAnalyses.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">No AI analyses recorded yet.</div>
              ) : (
                savedAnalyses.map((a) => (
                  <div key={a.analysis_id} className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-[#60A5FA]">{a.incident_id} · {a.service_name}</span>
                      <span className={a.approval_status === 'approved' ? 'text-emerald-400' : 'text-amber-300'}>
                        {a.approval_status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-slate-200">{a.probable_root_cause}</p>
                    {a.approved_by && <div className="text-[10px] text-emerald-400 font-mono">Approved by: {a.approved_by}</div>}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="sentinel-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Database className="h-4 w-4 text-[#60A5FA]" />
                Adaption API Logs (Secrets Redacted)
              </div>
              <button onClick={refreshLogs} className="text-xs text-[#60A5FA] hover:underline">
                Refresh
              </button>
            </div>
            <div className="divide-y divide-[#1C1F2A] max-h-96 overflow-y-auto">
              {integrationLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">No Adaption API calls logged yet.</div>
              ) : (
                integrationLogs.map((l) => (
                  <div key={l.id} className="py-2 flex items-center justify-between gap-2 text-xs font-mono">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-slate-500">{l.timestamp}</span>
                      <span className={l.status < 300 ? 'text-emerald-400' : 'text-rose-400'}>{l.status}</span>
                      <span className="text-[#60A5FA] truncate">{l.method} {l.endpoint}</span>
                      <span className="text-slate-300 truncate">{l.detail}</span>
                    </div>
                    <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${l.status < 300 ? 'text-emerald-400' : 'text-rose-400'}`} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <TelemetryTestModal
        open={showTestModal}
        onClose={() => setShowTestModal(false)}
        onAnalyzed={(a) => {
          const recId = registerAiDiagnosis({ analysis: a });
          setActionBanner(`Custom telemetry analyzed (${a.analysis_id}) -> Approval ${recId} queued in Manage → Approvals.`);
          loadAnalysesHistory();
        }}
      />
    </div>
  );
};
