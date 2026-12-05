import React, { useState } from 'react';
import { Box, Globe, Search, Server } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';
import { HealthBadge } from '../components/StatusBadge';

type SelectedResource =
  | { type: 'host'; id: string }
  | { type: 'container'; id: string }
  | { type: 'application'; id: string };

export const InfrastructureExplorer: React.FC = () => {
  const { activeEnvironment, hosts, containers, applications, setActivePage, canExecuteRecovery } = useSentinel();
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<SelectedResource | null>(null);

  const envHosts = hosts.filter((h) => h.environmentId === activeEnvironment && h.name.toLowerCase().includes(filter.toLowerCase()));
  const envContainers = containers.filter((c) => c.environmentId === activeEnvironment && c.name.toLowerCase().includes(filter.toLowerCase()));
  const envApps = applications.filter((a) => a.environmentId === activeEnvironment && a.name.toLowerCase().includes(filter.toLowerCase()));

  const activeSelection = selected ?? (envHosts[0] ? { type: 'host' as const, id: envHosts[0].id } : null);

  const selectedHost = activeSelection?.type === 'host' ? hosts.find((h) => h.id === activeSelection.id) : null;
  const selectedContainer = activeSelection?.type === 'container' ? containers.find((c) => c.id === activeSelection.id) : null;
  const selectedApp = activeSelection?.type === 'application' ? applications.find((a) => a.id === activeSelection.id) : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-white">Infrastructure Explorer</h1>
        <p className="text-xs text-slate-400">
          Inspect connected hosts, running containers, and monitored applications in the active environment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Tree */}
        <div className="sentinel-panel p-3 lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter hosts, containers, apps..."
              className="w-full rounded border border-[#242C3A] bg-[#0B0E14] pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {/* Hosts */}
            <div>
              <div className="px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Hosts ({envHosts.length})
              </div>
              <div className="space-y-1">
                {envHosts.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => setSelected({ type: 'host', id: h.id })}
                    className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-xs ${
                      activeSelection?.id === h.id ? 'bg-indigo-500/15 text-indigo-300' : 'text-slate-300 hover:bg-[#131822]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Server className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-mono truncate">{h.name}</span>
                    </span>
                    <HealthBadge status={h.status} />
                  </button>
                ))}
              </div>
            </div>

            {/* Containers */}
            <div>
              <div className="px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Containers ({envContainers.length})
              </div>
              <div className="space-y-1">
                {envContainers.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelected({ type: 'container', id: c.id })}
                    className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-xs ${
                      activeSelection?.id === c.id ? 'bg-indigo-500/15 text-indigo-300' : 'text-slate-300 hover:bg-[#131822]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Box className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-mono truncate">{c.name}</span>
                    </span>
                    <HealthBadge status={c.status} />
                  </button>
                ))}
              </div>
            </div>

            {/* Applications */}
            <div>
              <div className="px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Applications ({envApps.length})
              </div>
              <div className="space-y-1">
                {envApps.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setSelected({ type: 'application', id: a.id })}
                    className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-xs ${
                      activeSelection?.id === a.id ? 'bg-indigo-500/15 text-indigo-300' : 'text-slate-300 hover:bg-[#131822]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Globe className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{a.name}</span>
                    </span>
                    <HealthBadge status={a.status} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Detail Inspector */}
        <div className="sentinel-panel p-5 lg:col-span-8">
          {selectedHost && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Server className="h-4 w-4 text-indigo-400" />
                    <h2 className="text-base font-semibold text-white font-mono">{selectedHost.name}</h2>
                    <HealthBadge status={selectedHost.status} size="md" />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {selectedHost.os} · IP: <span className="font-mono text-slate-300">{selectedHost.ip}</span> · Uptime: {selectedHost.uptime}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'CPU', val: `${selectedHost.cpu}%` },
                  { label: 'Memory', val: `${selectedHost.memory}%` },
                  { label: 'Disk', val: `${selectedHost.disk}%` },
                  { label: 'Network', val: `${selectedHost.networkMbps} Mbps` },
                ].map((m) => (
                  <div key={m.label} className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                    <div className="text-[11px] text-slate-400">{m.label}</div>
                    <div className="mt-1 font-mono text-lg font-semibold text-white">{m.val}</div>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Recent Host Events</h3>
                <div className="space-y-1.5">
                  {selectedHost.recentEvents.map((ev, idx) => (
                    <div key={idx} className="rounded border border-[#1E2430] bg-[#0B0E14] px-3 py-2 text-xs text-slate-300">
                      {ev}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {selectedContainer && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Box className="h-4 w-4 text-indigo-400" />
                    <h2 className="text-base font-semibold text-white font-mono">{selectedContainer.name}</h2>
                    <HealthBadge status={selectedContainer.status} size="md" />
                  </div>
                  <p className="mt-1 text-xs text-slate-400 font-mono">{selectedContainer.image}</p>
                </div>
                <button
                  disabled={!canExecuteRecovery}
                  onClick={() => setActivePage('recovery')}
                  className="rounded border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-40"
                >
                  Open Recovery Actions
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">Health Check</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-white uppercase">{selectedContainer.healthCheck}</div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">CPU</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white">{selectedContainer.cpu}%</div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">Memory</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-white">
                    {selectedContainer.memoryMb} / {selectedContainer.memoryLimitMb} MB
                  </div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">Restarts</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white">{selectedContainer.restarts}</div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Recent Container Logs</h3>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 font-mono text-xs text-slate-300 space-y-1">
                  {selectedContainer.recentLogs.map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {selectedApp && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-indigo-400" />
                    <h2 className="text-base font-semibold text-white">{selectedApp.name}</h2>
                    <HealthBadge status={selectedApp.status} size="md" />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Version <span className="font-mono text-slate-200">{selectedApp.version}</span> · Owner: {selectedApp.owner}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">Availability</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-emerald-400">{selectedApp.availability}%</div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">Request Rate</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white">{selectedApp.requestRateRps} rps</div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">Error Rate</div>
                  <div className={`mt-1 font-mono text-lg font-semibold ${selectedApp.errorRatePct > 1 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {selectedApp.errorRatePct}%
                  </div>
                </div>
                <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-3">
                  <div className="text-[11px] text-slate-400">p95 Latency</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white">{selectedApp.p95LatencyMs} ms</div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Dependencies</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedApp.dependencies.map((dep) => (
                    <span key={dep} className="rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 font-mono text-xs text-slate-300">
                      {dep}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
