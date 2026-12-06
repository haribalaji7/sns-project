import React, { useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import { SeverityBadge } from '../components/StatusBadge';
import type { VulnerabilityFinding } from '../types/sentinel';

export const SecurityProtectPage: React.FC<{
  mode: 'vulnerabilities' | 'security-findings' | 'config-risks' | 'compliance';
}> = ({ mode }) => {
  const { activeEnvironment, vulnerabilities, setActivePage, containers, opsAgentStatus, shopStatus, shopEndpoints } = useSentinel();
  const [selectedVuln, setSelectedVuln] = useState<VulnerabilityFinding | null>(null);
  const [selectedConfigId, setSelectedConfigId] = useState<string>('CFG-LIVE-01');

  const envVulns = vulnerabilities.filter((v) => v.environmentId === activeEnvironment);

  const unhealthyLiveContainer = containers.find(
    (c) => c.id.startsWith('docker-') && c.status === 'critical'
  );

  const configRisks = [
    {
      id: 'CFG-LIVE-01',
      title: 'Shopping Website /api/ops/* Auth Guard (LIVE)',
      category: 'API Security',
      severity: (shopStatus === 'Connected' && shopEndpoints['/api/ops/logs'] === '403' ? 'high' : 'info') as 'high' | 'info',
      resource: 'monolith-commerce-api (:4000)',
      status: shopStatus === 'Connected'
        ? shopEndpoints['/api/ops/logs'] === '200'
          ? 'Passing (Authenticated)'
          : 'Missing X-Sentinel-Key (403)'
        : 'Not Connected',
      recommendation: 'Ensure X-Sentinel-Key is set in Manage → Connections and restrict CORS origins before production deploy.',
    },
    {
      id: 'CFG-LIVE-02',
      title: 'Sentinel Ops Agent Allowlist & .env Isolation (LIVE)',
      category: 'Control Plane',
      severity: (opsAgentStatus === 'connected' ? 'info' : 'medium') as 'info' | 'medium',
      resource: 'sentinel-ops-agent (:4100)',
      status: opsAgentStatus === 'connected' ? 'Passing (Allowlist Enforced)' : 'Agent Offline',
      recommendation: 'Keep ADAPTION_API_KEY in backend .env only and keep container restarts restricted to allowlisted targets.',
    },
    ...(unhealthyLiveContainer
      ? [
          {
            id: 'CFG-LIVE-03',
            title: `Restarting / Unhealthy Docker Container: ${unhealthyLiveContainer.name} (LIVE)`,
            category: 'Container Runtime',
            severity: 'high' as const,
            resource: unhealthyLiveContainer.name,
            status: 'Crash / Restarting',
            recommendation: `Inspect docker logs for ${unhealthyLiveContainer.name} and verify memory limits / health check configuration.`,
          },
        ]
      : []),
    {
      id: 'CFG-DEMO-01',
      title: 'Kubernetes RBAC: Over-permissive ServiceAccount in commerce namespace (DEMO)',
      category: 'Kubernetes RBAC',
      severity: 'medium' as const,
      resource: 'sa/commerce-deployer',
      status: 'Open (Demo)',
      recommendation: 'Restrict pod/exec permissions and bind least-privilege RoleBinding.',
    },
    {
      id: 'CFG-DEMO-02',
      title: 'Writable Root Filesystem on checkout-api-svc (DEMO)',
      category: 'Pod Security',
      severity: 'medium' as const,
      resource: 'deploy/checkout-api',
      status: 'Open (Demo)',
      recommendation: 'Set securityContext.readOnlyRootFilesystem: true and mount emptyDir for /tmp.',
    },
  ];
  const activeConfigRisk = configRisks.find((r) => r.id === selectedConfigId) ?? configRisks[0];

  const securityFindings = [
    {
      id: 'SEC-101',
      title: 'Protected Ops API Auth Guard (X-Sentinel-Key)',
      category: 'Access Control',
      severity: 'info' as const,
      asset: 'monolith-commerce-api',
      status: 'Enforced (403 without key)',
      detail: 'Unauthenticated requests to /api/ops/health, /api/ops/metrics, and /api/ops/logs are blocked with HTTP 403.',
    },
    {
      id: 'SEC-102',
      title: 'Permissive CORS Wildcard Header on /api/ops/*',
      category: 'Network Exposure',
      severity: 'medium' as const,
      asset: 'monolith-commerce-api',
      status: 'Needs Review',
      detail: 'Access-Control-Allow-Origin is currently "*". Restrict to http://localhost:5174 and http://localhost:8080 in production.',
    },
    {
      id: 'SEC-103',
      title: 'Container Running Without Non-Root User Enforcement (DEMO)',
      category: 'Runtime Hardening',
      severity: 'high' as const,
      asset: 'checkout-api-svc',
      status: 'Open',
      detail: 'Pod securityContext.runAsNonRoot is unset in commerce namespace deployment manifest.',
    },
  ];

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
      ) : mode === 'security-findings' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Runtime Security Findings</div>
              <div className="mt-1 text-2xl font-bold text-white">{securityFindings.length}</div>
            </div>
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">High / Action Required</div>
              <div className="mt-1 text-2xl font-bold text-amber-400">
                {securityFindings.filter((f) => f.severity === 'high' || f.severity === 'medium').length}
              </div>
            </div>
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Auth Guard Enforcement</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">Active</div>
            </div>
          </div>

          <div className="sentinel-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#222530] bg-[#0B0D12] text-[11px] text-slate-400">
                <tr>
                  <th className="px-3 py-2">Finding ID</th>
                  <th className="px-3 py-2">Security Finding</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Severity</th>
                  <th className="px-3 py-2">Asset</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1F2A]">
                {securityFindings.map((sf) => (
                  <tr key={sf.id} className="hover:bg-[#14171F]">
                    <td className="px-3 py-2.5 font-mono text-[#60A5FA]">{sf.id}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-white">{sf.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{sf.detail}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">{sf.category}</td>
                    <td className="px-3 py-2.5"><SeverityBadge severity={sf.severity} /></td>
                    <td className="px-3 py-2.5 font-mono text-slate-300">{sf.asset}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-200">{sf.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : mode === 'config-risks' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Configuration Checks</div>
              <div className="mt-1 text-2xl font-bold text-white">{configRisks.length}</div>
            </div>
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Open Risks / Warnings</div>
              <div className="mt-1 text-2xl font-bold text-amber-400">
                {configRisks.filter((r) => r.severity === 'high' || r.severity === 'medium').length}
              </div>
            </div>
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Live Passing Controls</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">
                {configRisks.filter((r) => r.status.startsWith('Passing')).length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="sentinel-panel overflow-x-auto lg:col-span-8">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#222530] bg-[#0B0D12] text-[11px] text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Check ID</th>
                    <th className="px-3 py-2">Configuration Risk / Posture</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Severity</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1F2A]">
                  {configRisks.map((cr) => (
                    <tr
                      key={cr.id}
                      onClick={() => setSelectedConfigId(cr.id)}
                      className={`cursor-pointer ${
                        activeConfigRisk.id === cr.id ? 'bg-[#1A2030]' : 'hover:bg-[#14171F]'
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono text-[#60A5FA]">{cr.id}</td>
                      <td className="px-3 py-2.5 font-medium text-white">{cr.title}</td>
                      <td className="px-3 py-2.5 text-slate-300">{cr.category}</td>
                      <td className="px-3 py-2.5"><SeverityBadge severity={cr.severity} /></td>
                      <td className="px-3 py-2.5 font-mono text-slate-200">{cr.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="sentinel-panel p-4 lg:col-span-4 space-y-3 text-xs">
              <div className="flex items-center gap-2 border-b border-[#1E2430] pb-2 font-semibold text-white">
                <Lock className="h-4 w-4 text-amber-400" />
                <span>{activeConfigRisk.id} Details</span>
              </div>
              <div className="font-medium text-white">{activeConfigRisk.title}</div>
              <div className="text-slate-400">
                Resource: <span className="font-mono text-slate-200">{activeConfigRisk.resource}</span>
              </div>
              <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 text-slate-300">
                {activeConfigRisk.recommendation}
              </div>
              <button
                onClick={() => setActivePage('recovery')}
                className="w-full rounded bg-[#246BFD] py-1.5 font-medium text-white hover:bg-[#1D5AE0]"
              >
                Open Recovery Center
              </button>
            </div>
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
