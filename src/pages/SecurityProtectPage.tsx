import React, { useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';
import { SeverityBadge } from '../components/StatusBadge';
import type { VulnerabilityFinding } from '../types/sentinel';

export const SecurityProtectPage: React.FC<{
  mode: 'vulnerabilities' | 'security-findings' | 'config-risks' | 'compliance';
}> = ({ mode }) => {
  const { activeEnvironment, vulnerabilities, setActivePage } = useSentinel();
  const [selectedVuln, setSelectedVuln] = useState<VulnerabilityFinding | null>(null);

  const envVulns = vulnerabilities.filter((v) => v.environmentId === activeEnvironment);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-400" />
            <h1 className="text-lg font-semibold text-white">
              {mode === 'vulnerabilities'
                ? 'Vulnerability Prioritization & Findings'
                : mode === 'security-findings'
                ? 'Security Findings'
                : mode === 'config-risks'
                ? 'Configuration Risks'
                : 'Compliance Overview'}
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Prioritized by severity, public exposure, and workload criticality. Demo scan findings are clearly labelled.
          </p>
        </div>
      </div>

      {mode === 'compliance' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { name: 'SOC 2 Type II Controls', score: '94%', status: 'Passing' },
            { name: 'CIS Kubernetes Benchmark', score: '88%', status: '2 Warnings' },
            { name: 'PCI-DSS Checkout Scope', score: '91%', status: 'Passing' },
          ].map((c) => (
            <div key={c.name} className="sentinel-panel p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span>{c.name}</span>
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-emerald-400 font-mono">{c.score}</div>
              <div className="text-xs text-slate-400">{c.status}</div>
            </div>
          ))}
        </div>
      ) : mode === 'config-risks' ? (
        <div className="sentinel-panel p-4 space-y-2">
          <div className="rounded border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <Lock className="h-4 w-4" />
              Kubernetes RBAC: Over-permissive ServiceAccount in commerce namespace (DEMO)
            </div>
            <p className="mt-1 text-slate-300">
              Recommendation: Restrict pod/exec permissions and enforce read-only root filesystem.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Vulnerability Findings Stacked Chart */}
          <div className="rounded border border-[#222530] bg-[#101218] p-4 lg:col-span-12">
            <div className="flex items-center justify-between text-xs mb-3">
              <span className="font-semibold text-white">Vulnerability findings <span className="text-slate-400 font-normal">{envVulns.length} active</span></span>
              <span className="text-[11px] text-slate-400">Split by: Severity</span>
            </div>
            <div className="flex items-end gap-2 h-24 border-b border-[#222530]">
              {[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 18, 65, 22, 85, 40, 12].map((v, i) => (
                <div key={i} className="flex-1 flex flex-col justify-end h-full">
                  {v > 0 && (
                    <>
                      <div className="w-full bg-[#246BFD]" style={{ height: `${v * 0.2}%` }} />
                      <div className="w-full bg-amber-500" style={{ height: `${v * 0.35}%` }} />
                      <div className="w-full bg-rose-500" style={{ height: `${v * 0.45}%` }} />
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded border border-[#222530] bg-[#101218] overflow-x-auto lg:col-span-8">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#222530] bg-[#0B0D12] text-[11px] text-slate-400">
                <tr>
                  <th className="px-3 py-2">Finding ID</th>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Severity</th>
                  <th className="px-3 py-2">Score</th>
                  <th className="px-3 py-2">Affected node</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1F2A]">
                {envVulns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No vulnerability findings in this environment.
                    </td>
                  </tr>
                ) : (
                  envVulns.map((v) => (
                    <tr
                      key={v.id}
                      onClick={() => setSelectedVuln(v)}
                      className={`cursor-pointer ${
                        selectedVuln?.id === v.id ? 'bg-[#1A2030]' : 'hover:bg-[#14171F]'
                      }`}
                    >
                      <td className="px-3 py-2 font-mono text-slate-300">{v.id}</td>
                      <td className="px-3 py-2 text-slate-200 font-medium">{v.title}</td>
                      <td className="px-3 py-2"><SeverityBadge severity={v.severity} /></td>
                      <td className="px-3 py-2">
                        <span className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                          (v.cvssScore ?? 0) >= 9 ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {v.cvssScore ?? '—'}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-[#60A5FA]">{v.affectedService}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">{v.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="sentinel-panel p-4 lg:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 border-b border-[#1E2430] pb-2">
              Finding Details
            </h3>
            {!selectedVuln ? (
              <p className="mt-6 text-xs text-slate-500 text-center">Select a finding to view remediation guidance.</p>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                <div className="font-semibold text-white">{selectedVuln.title}</div>
                <div className="text-slate-400">
                  Package: <span className="font-mono text-slate-200">{selectedVuln.packageName}</span>
                </div>
                <div className="text-slate-400">
                  Affected Service: <span className="font-mono text-indigo-300">{selectedVuln.affectedService}</span>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 text-slate-300">
                  {selectedVuln.remediationGuidance}
                </div>
                <button
                  onClick={() => setActivePage('recovery')}
                  className="w-full rounded bg-indigo-600 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Request Approval-Gated Remediation
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
