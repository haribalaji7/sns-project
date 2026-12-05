import React, { useState } from 'react';
import { CheckCircle2, Play, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';

export const RecoveryCenter: React.FC = () => {
  const {
    activeEnvironment,
    recoveryActions,
    approveRecovery,
    executeRecovery,
    canApprove,
    canExecuteRecovery,
    currentUserRole,
  } = useSentinel();

  const [approvalError, setApprovalError] = useState<string | null>(null);
  const envActions = recoveryActions.filter((r) => r.environmentId === activeEnvironment);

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
      <div>
        <h1 className="text-lg font-semibold text-white">Recovery Center</h1>
        <p className="text-xs text-slate-400">
          Allowlisted, permission-gated recovery operations with human-in-the-loop approval and post-action verification.
        </p>
      </div>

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

            return (
              <div key={act.id} className="sentinel-panel p-5 space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E2430] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-300">{act.id}</span>
                      <span className="rounded border border-[#242C3A] bg-[#131822] px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        Risk: {act.risk}
                      </span>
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

                {/* Human-in-the-loop Approval & Execution Controls */}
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

                  <div className="flex items-center gap-2">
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
