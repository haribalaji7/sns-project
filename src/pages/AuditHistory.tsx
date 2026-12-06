import React, { useState } from 'react';
import { CheckCircle2, Clock, Download, Search, ShieldAlert, XCircle } from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import { SeverityBadge } from '../components/StatusBadge';

export const AuditHistory: React.FC<{ mode: 'history' | 'audit' }> = ({ mode }) => {
  const { auditLog, incidents, recoveryActions } = useSentinel();
  const [search, setSearch] = useState('');
  const [expandedIncId, setExpandedIncId] = useState<string | null>(incidents[0]?.id ?? null);

  const filteredAudit = auditLog.filter(
    (a) =>
      a.action.toLowerCase().includes(search.toLowerCase()) ||
      a.target.toLowerCase().includes(search.toLowerCase()) ||
      a.actor.toLowerCase().includes(search.toLowerCase())
  );

  const filteredIncidents = incidents.filter(
    (i) =>
      i.id.toLowerCase().includes(search.toLowerCase()) ||
      i.title.toLowerCase().includes(search.toLowerCase()) ||
      i.affectedServices.some((s) => s.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredRecoveries = recoveryActions.filter(
    (r) =>
      r.id.toLowerCase().includes(search.toLowerCase()) ||
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.targetResource.toLowerCase().includes(search.toLowerCase()) ||
      r.incidentId.toLowerCase().includes(search.toLowerCase())
  );

  const exportJson = () => {
    const data =
      mode === 'audit'
        ? filteredAudit
        : {
            generatedAt: new Date().toISOString(),
            incidents: filteredIncidents,
            recoveryReports: filteredRecoveries,
          };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinel-${mode}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resolvedCount = incidents.filter((i) => i.status === 'Resolved').length;
  const verifiedPassCount = recoveryActions.filter((r) => r.verificationStatus === 'passed').length;
  const failedAttemptCount = recoveryActions.filter(
    (r) => r.verificationStatus === 'failed' || r.executionStatus === 'failed'
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">
            {mode === 'audit'
              ? 'Audit & Compliance'
              : 'Incident History, Timelines & Recovery Reports'}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === 'audit'
              ? 'Immutable record of responder actions, approvals, recovery executions, and policy changes.'
              : 'Complete incident timelines, AI root-cause summaries, and post-action recovery verification reports.'}
          </p>
        </div>

        <button
          onClick={exportJson}
          className="inline-flex items-center gap-1.5 rounded border border-[#242C3A] bg-[#131822] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/40"
        >
          <Download className="h-3.5 w-3.5" />
          {mode === 'audit' ? 'Export Audit JSON' : 'Export Recovery Report'}
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            mode === 'audit'
              ? 'Filter by actor, action, or target...'
              : 'Filter incidents, timelines, services, or recoveries...'
          }
          className="w-full rounded border border-[#242C3A] bg-[#0B0E14] pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {mode === 'history' ? (
        <div className="space-y-4">
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="sentinel-panel p-3.5">
              <div className="text-[10px] font-mono uppercase text-slate-400">Total Incidents Logged</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">{incidents.length}</div>
            </div>
            <div className="sentinel-panel p-3.5">
              <div className="text-[10px] font-mono uppercase text-slate-400">Resolved & Verified</div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-400">{resolvedCount}</div>
            </div>
            <div className="sentinel-panel p-3.5">
              <div className="text-[10px] font-mono uppercase text-slate-400">Verified Recoveries</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#2DD4BF]">{verifiedPassCount}</div>
            </div>
            <div className="sentinel-panel p-3.5">
              <div className="text-[10px] font-mono uppercase text-slate-400">Unsuccessful Attempts</div>
              <div className="mt-1 font-mono text-xl font-bold text-rose-400">{failedAttemptCount}</div>
            </div>
          </div>

          {/* Incident Timelines Section */}
          <div className="sentinel-panel p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-2.5">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-400" />
                <h2 className="text-sm font-semibold text-white">Incident Timelines & Root Causes</h2>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                {filteredIncidents.length} incidents
              </span>
            </div>

            <div className="space-y-2.5">
              {filteredIncidents.map((inc) => {
                const isOpen = expandedIncId === inc.id;
                return (
                  <div
                    key={inc.id}
                    className="rounded-md border border-[#1E2430] bg-[#0B0E14] p-3 space-y-2"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedIncId(isOpen ? null : inc.id)}
                      className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-300">
                          {inc.id}
                        </span>
                        <SeverityBadge severity={inc.severity} />
                        <span className="text-xs font-semibold text-white">{inc.title}</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[10px]">
                        <span
                          className={`rounded px-2 py-0.5 ${
                            inc.status === 'Resolved'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {inc.status}
                        </span>
                        <span className="text-slate-400">{inc.timeline.length} events</span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-[#1E2430] pt-2.5 space-y-2">
                        <div className="text-xs text-slate-300">
                          <strong className="text-slate-200">AI Root Cause:</strong>{' '}
                          {inc.probableRootCause} ({inc.aiConfidencePct}% confidence)
                        </div>
                        <div className="space-y-1.5 pl-2 border-l-2 border-[#242C3A]">
                          {inc.timeline.map((ev) => (
                            <div
                              key={ev.id}
                              className="flex flex-wrap items-start justify-between gap-2 text-[11px]"
                            >
                              <div>
                                <span className="font-mono text-slate-400 mr-2">{ev.timestamp}</span>
                                <span className="font-semibold text-indigo-300 mr-1.5">
                                  [{ev.category}]
                                </span>
                                <span className="text-slate-200">{ev.action}</span>
                                {ev.result && (
                                  <span className="ml-2 font-mono text-[#2DD4BF]">
                                    ({ev.result})
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[10px] text-slate-500">
                                {ev.actor}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Executed Recovery & Verification Reports Table */}
          <div className="sentinel-panel overflow-x-auto">
            <div className="flex items-center justify-between border-b border-[#1E2430] px-4 py-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#2DD4BF]" />
                <h2 className="text-sm font-semibold text-white">Recovery Execution & Verification Reports</h2>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                {filteredRecoveries.length} records
              </span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Recovery ID</th>
                  <th className="px-4 py-2.5">Incident</th>
                  <th className="px-4 py-2.5">Action / Target</th>
                  <th className="px-4 py-2.5">Execution</th>
                  <th className="px-4 py-2.5">Verification</th>
                  <th className="px-4 py-2.5">Post-Action Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2430]">
                {filteredRecoveries.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#131822]">
                    <td className="px-4 py-2.5 font-mono text-indigo-300">{rec.id}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-300">{rec.incidentId}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-white">{rec.name}</div>
                      <div className="font-mono text-[10px] text-slate-400">{rec.targetResource}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono uppercase text-slate-300">
                      {rec.executionStatus.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-2.5">
                      {rec.verificationStatus === 'passed' ? (
                        <span className="inline-flex items-center gap-1 font-mono text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> PASSED
                        </span>
                      ) : rec.verificationStatus === 'failed' ? (
                        <span className="inline-flex items-center gap-1 font-mono text-rose-400">
                          <XCircle className="h-3.5 w-3.5" /> FAILED
                        </span>
                      ) : (
                        <span className="font-mono text-amber-300 uppercase">
                          {rec.verificationStatus.replace('_', ' ')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400 max-w-xs">
                      {rec.verificationSummary || rec.expectedResult}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="sentinel-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor (Role)</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2430]">
              {filteredAudit.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#131822]">
                  <td className="px-4 py-2.5 font-mono text-slate-400">{entry.timestamp}</td>
                  <td className="px-4 py-2.5 text-slate-200">
                    {entry.actor} <span className="text-slate-500">({entry.role})</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-indigo-300">{entry.action}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{entry.target}</td>
                  <td className="px-4 py-2.5 text-slate-400">{entry.reason}</td>
                  <td className="px-4 py-2.5 font-mono uppercase text-emerald-400">{entry.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
