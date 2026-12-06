import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { DEFAULT_MONOLITH_CONFIG, useSentinel } from '../context/sentinelHooks';
import { useAdaption } from '../context/adaptionHooks';

export const RecoveryCenter: React.FC<{ mode?: 'recovery' | 'approvals' }> = ({ mode = 'recovery' }) => {
  const {
    activeEnvironment,
    recoveryActions,
    approveRecovery,
    executeRecovery,
    verifyRecoveryAction,
    requestAlternativeStrategies,
    queueAlternativeRecovery,
    canApprove,
    canExecuteRecovery,
    currentUserRole,
    opsAgentStatus,
    proposeContainerRestart,
    recoveryFeedback,
    incidents,
    liveTelemetry,
    liveShopData,
    shopUrl,
    shopApiKey,
    shopStatus,
    autoMonolithRecovery,
    setAutoMonolithRecovery,
    triggerMonolithRecovery,
    testShoppingConnection,
  } = useSentinel();
  const { runLiveInference, modelRegistry } = useAdaption();
  const approvedRemModel = modelRegistry.find((m) => m.purpose === 'remediation' && m.approvalStatus === 'Approved');
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);
  const [loadingAltFor, setLoadingAltFor] = useState<string | null>(null);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);
  const [monolithBusy, setMonolithBusy] = useState<'scale_up' | 'rollback_version' | null>(null);

  const [approvalError, setApprovalError] = useState<string | null>(null);
  const envActions = recoveryActions
    .filter((r) => (mode === 'approvals' ? r.requiresApproval : r.environmentId === activeEnvironment))
    .sort((a, b) => (a.approvalStatus === 'pending' ? -1 : b.approvalStatus === 'pending' ? 1 : 0));

  const unsuccessfulCount = envActions.filter(
    (a) => a.verificationStatus === 'failed' || a.executionStatus === 'failed'
  ).length;
  const verifiedPassedCount = envActions.filter((a) => a.verificationStatus === 'passed').length;

  const handleApprove = (id: string, decision: 'approved' | 'rejected' | 'changes_requested') => {
    const res = approveRecovery(id, decision);
    if (!res.ok) {
      setApprovalError(res.error ?? 'Not authorized');
    } else {
      setApprovalError(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">
            {mode === 'approvals' ? 'Pending Approvals' : 'Recovery Center & Post-Action Verification'}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === 'approvals'
              ? 'Human-in-the-loop approval queue for high-risk or disruptive recovery actions.'
              : 'Allowlisted recovery operations with post-remediation health monitoring, failure detection, and AI alternative strategies.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded border px-2.5 py-1 font-mono text-[11px] ${
              opsAgentStatus === 'connected'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            Ops Agent: {opsAgentStatus === 'connected' ? 'CONNECTED (:4100)' : 'OFFLINE (run npm run ops-agent)'}
          </span>
          <button
            disabled={loadingAdvice}
            onClick={async () => {
              setLoadingAdvice(true);
              const activeInc = incidents.find((i) => i.environmentId === activeEnvironment && i.status !== 'Resolved');
              const prompt = activeInc
                ? `Recommend a safe, approval-gated remediation step for ${activeInc.id}: ${activeInc.title} (${activeInc.probableRootCause}). Do not output raw shell commands.`
                : 'Summarize best-practice safe container restart and verification checks for monolith-api.';
              const res = await runLiveInference('remediation', prompt);
              setAiAdvice(res.ok ? `[${res.modelUsed}]\n${res.text}` : `Remediation AI notice: ${res.error}`);
              setLoadingAdvice(false);
            }}
            className="inline-flex items-center gap-1.5 rounded border border-violet-500/40 bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loadingAdvice ? 'Generating...' : approvedRemModel ? 'AI Recovery Recommendation' : 'AI Recovery Recommendation (Needs Approval)'}
          </button>
          {activeEnvironment === 'prod-us-east' && canExecuteRecovery && (
            <button
              onClick={() => proposeContainerRestart('monolith-api')}
              className="inline-flex items-center gap-1.5 rounded border border-[#246BFD]/40 bg-[#246BFD]/15 px-3 py-1 text-xs font-medium text-[#60A5FA] hover:bg-[#246BFD]/25"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Propose Restart: monolith-api
            </button>
          )}
        </div>
      </div>

      {/* Post-Remediation Service Health Monitor Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="sentinel-panel p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-slate-400">
            <Activity className="h-3 w-3 text-[#2DD4BF]" />
            <span>Post-Remediation API</span>
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-white">
            {liveTelemetry?.shop.healthy !== false ? `200 OK (${liveTelemetry?.shop.latencyMs ?? 12}ms)` : 'DEGRADED / DOWN'}
          </div>
        </div>
        <div className="sentinel-panel p-3">
          <div className="text-[10px] font-mono uppercase text-slate-400">Host CPU / Memory</div>
          <div className="mt-1 font-mono text-sm font-semibold text-white">
            {liveTelemetry?.host.cpuPct ?? 18}% / {liveTelemetry?.host.memoryPct ?? 72}%
          </div>
        </div>
        <div className="sentinel-panel p-3">
          <div className="text-[10px] font-mono uppercase text-slate-400">K8s Workload Readiness</div>
          <div className="mt-1 font-mono text-sm font-semibold text-[#2DD4BF]">
            {liveTelemetry?.k8s.readyPods ?? 9} / {liveTelemetry?.k8s.totalPods ?? 9} Ready
          </div>
        </div>
        <div className="sentinel-panel p-3">
          <div className="text-[10px] font-mono uppercase text-slate-400">Verified Successful</div>
          <div className="mt-1 font-mono text-sm font-semibold text-emerald-400">
            {verifiedPassedCount} actions
          </div>
        </div>
        <div
          className={`sentinel-panel p-3 ${
            unsuccessfulCount > 0 ? 'border-rose-500/40 bg-rose-950/15' : ''
          }`}
        >
          <div className="text-[10px] font-mono uppercase text-slate-400">Unsuccessful Attempts</div>
          <div
            className={`mt-1 font-mono text-sm font-semibold ${
              unsuccessfulCount > 0 ? 'text-rose-400' : 'text-slate-300'
            }`}
          >
            {unsuccessfulCount} flagged
          </div>
        </div>
      </div>

      {/* MONOLITH Live Recovery & Auto-Remediation Bar */}
      <div className="sentinel-panel border-[#246BFD]/35 p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-white">MONOLITH Live Recovery (localhost:4000)</span>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                shopStatus === 'Connected'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {shopStatus}
            </span>
            {liveShopData?.trafficSpike && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                TRAFFIC SPIKE DETECTED
              </span>
            )}
            {liveShopData?.chaosActive?.degradedVersion && (
              <span className="rounded bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                BAD DEPLOYMENT DETECTED
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-300">
            <span>status={liveShopData?.status ?? '-'}</span>
            <span>version=v{liveShopData?.version ?? '-'}</span>
            <span>latency={liveShopData?.latencyMs ?? '-'}ms</span>
            <span>err={liveShopData?.errorRatePct ?? 0}%</span>
            <span>rps={liveShopData?.rps ?? '-'}</span>
            <span>cpu={liveShopData?.cpuPct ?? '-'}%</span>
            <span>mem={liveShopData?.memoryPct ?? '-'}%</span>
            <span className="text-[#2DD4BF]">
              replicas={liveShopData?.replicas ?? '-'}/{liveShopData?.maxReplicas ?? '-'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[10px] text-slate-400">
            <span>Target: {shopUrl}</span>
            <span>·</span>
            <span>Metrics: /api/ops/metrics</span>
            <span>·</span>
            <span>Logs: /api/ops/logs</span>
            <span>·</span>
            <span>Recover: /api/ops/recover</span>
            <span>·</span>
            <span className="text-indigo-300">
              X-Sentinel-Key: {shopApiKey || DEFAULT_MONOLITH_CONFIG.sentinelKey}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded border border-[#242C3A] bg-[#0B0E14] px-2.5 py-1.5 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoMonolithRecovery}
              onChange={(e) => setAutoMonolithRecovery(e.target.checked)}
              className="accent-[#246BFD]"
            />
            <span>Auto-Recover (CPU&gt;80 / spike / bad deploy)</span>
          </label>
          <button
            type="button"
            disabled={monolithBusy !== null}
            onClick={async () => {
              setMonolithBusy('scale_up');
              await triggerMonolithRecovery('scale_up', 'Manual scale_up from Recovery Center');
              setMonolithBusy(null);
            }}
            className="inline-flex items-center gap-1.5 rounded bg-[#246BFD] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D5AE0] disabled:opacity-40"
          >
            <ArrowUpCircle className="h-3.5 w-3.5" />
            {monolithBusy === 'scale_up' ? 'Scaling...' : 'Scale Up (scale_up)'}
          </button>
          <button
            type="button"
            disabled={monolithBusy !== null}
            onClick={async () => {
              setMonolithBusy('rollback_version');
              await triggerMonolithRecovery('rollback_version', 'Manual rollback_version from Recovery Center');
              setMonolithBusy(null);
            }}
            className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {monolithBusy === 'rollback_version' ? 'Rolling back...' : 'Rollback Version'}
          </button>
          <button
            type="button"
            onClick={() => void testShoppingConnection()}
            className="inline-flex items-center gap-1 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
            title="Poll /api/health, /api/ops/metrics, and /api/ops/logs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {aiAdvice && (
        <div className="rounded-md border border-violet-500/40 bg-violet-950/20 p-3 text-xs font-mono text-violet-100 whitespace-pre-wrap">
          {aiAdvice}
        </div>
      )}

      {queuedNotice && (
        <div className="rounded-md border border-[#2DD4BF]/40 bg-[#2DD4BF]/10 p-3 text-xs font-mono text-[#2DD4BF]">
          {queuedNotice}
        </div>
      )}

      {recoveryFeedback && (
        <div
          className={`rounded-md border p-3 text-xs font-mono ${
            recoveryFeedback.startsWith('Recovery failed') || recoveryFeedback.startsWith('Unsuccessful recovery')
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {recoveryFeedback}
        </div>
      )}

      {approvalError && (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{approvalError}</span>
        </div>
      )}

      {envActions.length === 0 ? (
        <div className="sentinel-panel p-8 text-center text-xs text-slate-500">
          No pending or recent recovery actions in this environment.
        </div>
      ) : (
        <div className="space-y-4">
          {envActions.map((act) => {
            const readyToExecute =
              (!act.requiresApproval || act.approvalStatus === 'approved') &&
              act.executionStatus !== 'completed';
            const isUnsuccessful =
              act.verificationStatus === 'failed' || act.executionStatus === 'failed';

            return (
              <div
                key={act.id}
                className={`sentinel-panel p-5 space-y-4 ${
                  isUnsuccessful ? 'border-rose-500/50 bg-rose-950/10' : ''
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E2430] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-300">{act.id}</span>
                      <span className="rounded border border-[#242C3A] bg-[#0B0E14] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        {act.environmentId}
                      </span>
                      <span className="rounded border border-[#242C3A] bg-[#131822] px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        Risk: {act.risk}
                      </span>
                      {isUnsuccessful && (
                        <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                          <AlertTriangle className="h-3 w-3" />
                          UNSUCCESSFUL RECOVERY
                        </span>
                      )}
                      {act.isSimulated && (
                        <span className="rounded bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] text-violet-300">
                          SIMULATED
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-sm font-semibold text-white">{act.name}</h2>
                    <p className="text-xs text-slate-400">
                      Target: <span className="font-mono text-slate-200">{act.targetResource}</span> · Incident:{' '}
                      <span className="font-mono text-indigo-300">{act.incidentId}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded border border-[#242C3A] bg-[#0B0E14] px-2.5 py-1 font-mono text-[11px] text-slate-300">
                      Execution: {act.executionStatus.replace('_', ' ')}
                    </span>
                    <span
                      className={`rounded border px-2.5 py-1 font-mono text-[11px] ${
                        act.verificationStatus === 'passed'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                          : act.verificationStatus === 'failed'
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                      }`}
                    >
                      Verification: {act.verificationStatus}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-slate-400">Reason:</span>{' '}
                      <span className="text-slate-200">{act.reason}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Expected Outcome:</span>{' '}
                      <span className="text-slate-200">{act.expectedResult}</span>
                    </div>
                    {act.verificationSummary && (
                      <div
                        className={`rounded border p-2 font-mono text-[11px] ${
                          act.verificationStatus === 'failed'
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        }`}
                      >
                        {act.verificationSummary}
                      </div>
                    )}
                    {act.postMetrics && (
                      <div className="font-mono text-[10px] text-slate-400">
                        Verified @ {act.postMetrics.verifiedAt}: CPU {act.postMetrics.cpuPct}% • Mem{' '}
                        {act.postMetrics.memoryPct}% • Latency {act.postMetrics.latencyMs}ms • Pods{' '}
                        {act.postMetrics.readyPods}/{act.postMetrics.totalPods}
                      </div>
                    )}
                  </div>

                  {/* Post-Action Verification Checklist */}
                  <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Post-Action Verification Checks
                    </div>
                    {act.verificationChecks.map((vc, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{vc.label}</span>
                        {vc.passed === true ? (
                          <span className="flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> PASS
                          </span>
                        ) : vc.passed === false ? (
                          <span className="flex items-center gap-1 text-rose-400 font-mono text-[11px]">
                            <XCircle className="h-3.5 w-3.5" /> FAIL
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-500">PENDING</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Alternative Recovery Strategies when required */}
                {(isUnsuccessful || (act.alternativeStrategies && act.alternativeStrategies.length > 0)) && (
                  <div className="rounded-md border border-amber-500/30 bg-amber-950/15 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Alternative Recovery Strategies Recommended</span>
                      </div>
                      {(!act.alternativeStrategies || act.alternativeStrategies.length === 0) && (
                        <button
                          type="button"
                          disabled={loadingAltFor === act.id}
                          onClick={async () => {
                            setLoadingAltFor(act.id);
                            await requestAlternativeStrategies(act.id);
                            setLoadingAltFor(null);
                          }}
                          className="rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25"
                        >
                          {loadingAltFor === act.id ? 'Generating...' : 'Generate Alternatives'}
                        </button>
                      )}
                    </div>

                    {act.alternativeStrategies && act.alternativeStrategies.length > 0 && (
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                        {act.alternativeStrategies.map((st) => (
                          <div
                            key={st.id}
                            className="flex flex-col justify-between rounded border border-[#242C3A] bg-[#0B0E14] p-2.5 space-y-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between font-mono text-[10px]">
                                <span className="uppercase text-amber-300">Risk: {st.risk}</span>
                              </div>
                              <div className="text-xs font-semibold text-white">{st.title}</div>
                              <p className="text-[11px] text-slate-400">{st.rationale}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newId = queueAlternativeRecovery(act.id, st);
                                setQueuedNotice(`Queued alternative strategy ${newId}: ${st.title}`);
                              }}
                              className="w-full rounded bg-indigo-600 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-500"
                            >
                              Queue Alternative Strategy
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Human-in-the-loop Approval & Execution + Verification Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2430] pt-3">
                  <div className="text-xs text-slate-400">
                    {act.requiresApproval ? (
                      <span>
                        Approval status:{' '}
                        <strong className="text-slate-200 uppercase font-mono">{act.approvalStatus}</strong>
                        {!canApprove && ` (Role "${currentUserRole}" cannot approve)`}
                      </span>
                    ) : (
                      <span>Pre-authorized allowlisted action (no manual approval required)</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {act.requiresApproval && act.approvalStatus === 'pending' && (
                      <>
                        <button
                          onClick={() => handleApprove(act.id, 'approved')}
                          className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          onClick={() => handleApprove(act.id, 'rejected')}
                          className="rounded border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {readyToExecute && (
                      <button
                        disabled={!canExecuteRecovery}
                        onClick={() => executeRecovery(act.id)}
                        className="inline-flex items-center gap-1.5 rounded bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Execute & Verify Recovery
                      </button>
                    )}

                    {(act.executionStatus === 'completed' || act.executionStatus === 'failed') && (
                      <>
                        <button
                          type="button"
                          onClick={() => void verifyRecoveryAction(act.id, false)}
                          className="inline-flex items-center gap-1.5 rounded border border-[#2DD4BF]/40 bg-[#2DD4BF]/10 px-3 py-1.5 text-xs font-medium text-[#2DD4BF] hover:bg-[#2DD4BF]/20"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Re-Verify Health
                        </button>
                        <button
                          type="button"
                          onClick={() => void verifyRecoveryAction(act.id, true)}
                          className="inline-flex items-center gap-1.5 rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                          title="Simulate post-remediation check failure to trigger alternative strategy suggestions"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Test Failed Verification
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
