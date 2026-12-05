import React, { useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';

export const AuditHistory: React.FC<{ mode: 'history' | 'audit' }> = ({ mode }) => {
  const { auditLog, incidents } = useSentinel();
  const [search, setSearch] = useState('');

  const filteredAudit = auditLog.filter(
    (a) =>
      a.action.toLowerCase().includes(search.toLowerCase()) ||
      a.target.toLowerCase().includes(search.toLowerCase()) ||
      a.actor.toLowerCase().includes(search.toLowerCase())
  );

  const exportJson = () => {
    const data = mode === 'audit' ? filteredAudit : incidents;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinel-${mode}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">
            {mode === 'audit' ? 'Audit & Compliance' : 'Incident History & Knowledge Base'}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === 'audit'
              ? 'Immutable record of responder actions, approvals, recovery executions, and policy changes.'
              : 'Searchable archive of past incidents, root causes, and verified resolutions.'}
          </p>
        </div>

        <button
          onClick={exportJson}
          className="inline-flex items-center gap-1.5 rounded border border-[#242C3A] bg-[#131822] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/40"
        >
          <Download className="h-3.5 w-3.5" />
          Export JSON
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by actor, action, or target..."
          className="w-full rounded border border-[#242C3A] bg-[#0B0E14] pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
        />
      </div>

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
    </div>
  );
};
