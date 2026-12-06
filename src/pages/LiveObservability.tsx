import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FileText, GitCommit, Play, Search } from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import { SeverityBadge } from '../components/StatusBadge';
import type { LogEntry } from '../types/sentinel';

export const LiveObservability: React.FC<{ defaultTab?: 'logs' | 'exceptions' | 'traces' }> = ({
  defaultTab = 'logs',
}) => {
  const {
    activeEnvironment,
    setActiveEnvironment,
    logs,
    traces,
    exceptions,
    setActivePage,
    setSelectedIncidentId,
    activeTab,
    setActiveTab,
    shopStatus,
    shopEndpoints,
    liveShopData,
    testShoppingConnection,
  } = useSentinel();
  const validTabs = ['logs', 'exceptions', 'traces'] as const;
  const tab = validTabs.includes(activeTab as 'logs' | 'exceptions' | 'traces')
    ? (activeTab as 'logs' | 'exceptions' | 'traces')
    : defaultTab;
  const setTab = (t: 'logs' | 'exceptions' | 'traces') => setActiveTab(t);
  const [timeRange, setTimeRange] = useState<'15m' | '30m' | '1h' | '6h'>('30m');
  const [logSearch, setLogSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<LogEntry | null>(null);
  const [statusFilter, setStatusFilter] = useState<string[]>(['high', 'medium', 'info']);
  const [showChart, setShowChart] = useState(true);

  const toggleStatus = (s: string) => {
    setStatusFilter((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const envLogs = logs.filter(
    (l) =>
      l.environmentId === activeEnvironment &&
      (statusFilter.includes(l.severity) || (l.severity === 'critical' && statusFilter.includes('high'))) &&
      (l.message.toLowerCase().includes(logSearch.toLowerCase()) ||
        l.service.toLowerCase().includes(logSearch.toLowerCase()) ||
        l.correlationId.toLowerCase().includes(logSearch.toLowerCase()))
  );
  const envTraces = traces.filter((t) => t.environmentId === activeEnvironment);
  const envExceptions = exceptions.filter((e) => e.environmentId === activeEnvironment);

  // Deterministic stacked bar data for Logs Timeseries
  const logBars = [42, 48, 45, 52, 49, 58, 62, 55, 68, 74, 71, 64, 59, 63, 70, 66, 54, 48];
  const excBars = [12, 85, 165, 38, 0, 130, 160, 0, 95, 180, 32, 0, 110, 165, 42, 0, 95, 150];

  return (
    <div className="space-y-3">
      {/* Top Sub-nav Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222530] pb-2.5">
        <div className="flex items-center gap-1">
          {[
            { id: 'logs' as const, label: 'Logs Explorer', icon: FileText },
            { id: 'exceptions' as const, label: 'Exceptions', icon: GitCommit },
            { id: 'traces' as const, label: 'Trace Waterfall', icon: GitCommit },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors ${
                  active
                    ? 'border-[#246BFD] text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as '15m' | '30m' | '1h' | '6h')}
            className="rounded border border-[#2A2E3B] bg-[#14171F] px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="15m">Last 15 minutes</option>
            <option value="30m">Last 30 minutes</option>
            <option value="1h">Last 1 hour</option>
            <option value="6h">Last 6 hours</option>
          </select>
          <button
            onClick={() => {
              void testShoppingConnection();
            }}
            className="inline-flex items-center gap-1.5 rounded bg-[#246BFD] px-3 py-1 text-xs font-medium text-white hover:bg-[#1D5AE0]"
          >
            <Play className="h-3 w-3 fill-current" />
            Run query
          </button>
        </div>
      </div>

      {tab === 'logs' && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Left Facet Sidebar */}
          <div className="rounded border border-[#222530] bg-[#101218] p-3 lg:col-span-3 space-y-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Search facets"
                className="w-full rounded border border-[#2A2E3B] bg-[#0B0D12] pl-8 pr-2.5 py-1 text-xs text-slate-200 placeholder-slate-500 focus:border-[#246BFD] focus:outline-none"
              />
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-1 font-semibold text-slate-300">
                <ChevronDown className="h-3.5 w-3.5" /> Core
              </div>
              <div className="pl-2 space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">status</div>
                {[
                  {
                    key: 'info',
                    label: 'INFO',
                    count: String(logs.filter((l) => l.environmentId === activeEnvironment && l.severity === 'info').length),
                    color: 'text-[#246BFD]',
                  },
                  {
                    key: 'medium',
                    label: 'WARN',
                    count: String(logs.filter((l) => l.environmentId === activeEnvironment && l.severity === 'medium').length),
                    color: 'text-amber-400',
                  },
                  {
                    key: 'high',
                    label: 'ERROR',
                    count: String(logs.filter((l) => l.environmentId === activeEnvironment && (l.severity === 'high' || l.severity === 'critical')).length),
                    color: 'text-rose-400',
                  },
                ].map((st) => (
                  <label key={st.key} className="flex items-center justify-between cursor-pointer hover:bg-[#161922] px-1.5 py-0.5 rounded">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={statusFilter.includes(st.key)}
                        onChange={() => toggleStatus(st.key)}
                        className="accent-[#246BFD]"
                      />
                      <span className={`font-mono text-[11px] font-semibold ${st.color}`}>{st.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">{st.count}</span>
                  </label>
                ))}
              </div>

              <div className="pt-2 border-t border-[#222530] space-y-1.5 text-slate-400">
                {['application', 'stage', 'team', 'Log source', 'Kubernetes', 'Host'].map((facet) => (
                  <div key={facet} className="flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-[#161922] cursor-pointer">
                    <ChevronRight className="h-3 w-3" />
                    <span>{facet}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Query + Timeseries + Results */}
          <div className="lg:col-span-9 space-y-3">
            {/* Query Pill Bar */}
            <div className="flex items-center gap-2 rounded border border-[#2A2E3B] bg-[#101218] px-3 py-1.5 text-xs">
              <span className="text-slate-500 font-mono">status in</span>
              <span className="rounded bg-[#1D222E] px-2 py-0.5 font-mono text-[11px] text-[#60A5FA]">
                ({statusFilter.map((s) => (s === 'info' ? 'INFO' : s === 'medium' ? 'WARN' : 'ERROR')).join(', ')})
              </span>
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Type to filter logs..."
                className="flex-1 bg-transparent text-xs text-slate-200 focus:outline-none ml-2"
              />
              {shopStatus === 'Connected' && shopEndpoints['/api/ops/logs'] === '403' && (
                <button
                  onClick={() => setActivePage('integrations')}
                  className="shrink-0 rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] text-amber-300 hover:bg-amber-500/30"
                >
                  /api/ops/logs 403 — Set X-Sentinel-Key
                </button>
              )}
              {shopStatus === 'Connected' && shopEndpoints['/api/ops/logs'] === '200' && (
                <span className="shrink-0 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                  MONOLITH /api/ops/logs LIVE (5s){liveShopData ? ` · v${liveShopData.version} · ${liveShopData.replicas ?? '-'}/${liveShopData.maxReplicas ?? '-'} replicas` : ''}
                </span>
              )}
              {activeEnvironment !== 'prod-us-east' && (
                <button
                  onClick={() => setActiveEnvironment('prod-us-east')}
                  className="shrink-0 rounded border border-[#246BFD]/40 bg-[#246BFD]/15 px-2 py-0.5 font-mono text-[10px] text-[#60A5FA] hover:bg-[#246BFD]/25"
                >
                  Switch to prod-us-east for MONOLITH logs
                </button>
              )}
            </div>

            {/* Timeseries Bar Chart */}
            {showChart ? (
              <div className="rounded border border-[#222530] bg-[#101218] p-3">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-slate-200">Timeseries</span>
                  <button onClick={() => setShowChart(false)} className="text-[11px] text-slate-400 hover:text-white">
                    Hide chart
                  </button>
                </div>
                <div className="flex items-end gap-1.5 h-24 pt-2 border-b border-[#222530]">
                  {logBars.map((val, i) => (
                    <div key={i} className="flex-1 flex flex-col justify-end h-full">
                      <div className="w-full bg-[#3A3E4C] rounded-t-[1px]" style={{ height: `${val * 0.65}%` }} />
                      <div className="w-full bg-[#246BFD]" style={{ height: `${val * 0.25}%` }} />
                      <div className="w-full bg-rose-500" style={{ height: `${i % 4 === 0 ? 6 : 2}%` }} />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <button onClick={() => setShowChart(true)} className="text-[11px] text-[#60A5FA] hover:underline">
                  Show chart
                </button>
              </div>
            )}

            {/* Log Results Table */}
            <div className="rounded border border-[#222530] bg-[#101218] overflow-hidden">
              <div className="divide-y divide-[#1C1F2A] max-h-80 overflow-y-auto">
                {envLogs.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">No matching logs for current filter.</div>
                ) : (
                  envLogs.map((log) => (
                    <div
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className={`flex items-start justify-between gap-3 px-3 py-2 text-xs cursor-pointer ${
                        selectedLog?.id === log.id ? 'bg-[#1A2030]' : 'hover:bg-[#14171F]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">{log.timestamp}</span>
                        <SeverityBadge severity={log.severity} />
                        <span className="font-mono text-[11px] text-[#60A5FA] shrink-0">{log.service}</span>
                        <span className="font-mono text-slate-200 truncate">{log.message}</span>
                      </div>
                      {log.incidentId && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIncidentId(log.incidentId!);
                            setActivePage('incidents');
                          }}
                          className="shrink-0 font-mono text-[10px] text-[#60A5FA] hover:underline"
                        >
                          {log.incidentId}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Selected Log Inspector */}
            {selectedLog && (
              <div className="rounded border border-[#246BFD]/40 bg-[#0B0D12] p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between border-b border-[#1E2430] pb-2">
                  <div className="flex items-center gap-2">
                    <SeverityBadge severity={selectedLog.severity} />
                    <span className="font-mono font-semibold text-white">{selectedLog.service}</span>
                    <span className="font-mono text-[11px] text-slate-400">{selectedLog.timestamp}</span>
                  </div>
                  <button onClick={() => setSelectedLog(null)} className="text-[11px] text-slate-400 hover:text-white">
                    Close
                  </button>
                </div>
                <p className="font-mono text-slate-100 break-words">{selectedLog.message}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-slate-400">
                  <span>Host: {selectedLog.host} · Container: {selectedLog.container} · Corr: {selectedLog.correlationId}</span>
                  <div className="flex gap-2">
                    {selectedLog.traceId && (
                      <button
                        onClick={() => setTab('traces')}
                        className="text-[#60A5FA] hover:underline"
                      >
                        View Trace ({selectedLog.traceId})
                      </button>
                    )}
                    {selectedLog.incidentId && (
                      <button
                        onClick={() => {
                          setSelectedIncidentId(selectedLog.incidentId!);
                          setActivePage('incidents');
                        }}
                        className="text-[#60A5FA] hover:underline"
                      >
                        Open Incident ({selectedLog.incidentId})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'exceptions' && (
        <div className="space-y-3">
          {/* Exceptions Bar Chart */}
          <div className="rounded border border-[#222530] bg-[#101218] p-4">
            <div className="text-sm font-semibold text-white mb-3">Exceptions</div>
            <div className="flex items-end gap-1.5 h-28 border-b border-[#222530]">
              {excBars.map((val, i) => (
                <div key={i} className="flex-1 flex flex-col justify-end h-full">
                  <div className="w-full bg-[#246BFD] rounded-t-[1px]" style={{ height: `${(val / 200) * 100}%` }} />
                </div>
              ))}
            </div>
          </div>

          {/* Dense Exceptions Table */}
          <div className="rounded border border-[#222530] bg-[#101218] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#222530] bg-[#0B0D12] text-[11px] text-slate-400">
                <tr>
                  <th className="px-3 py-2">Exception type</th>
                  <th className="px-3 py-2">Exception message</th>
                  <th className="px-3 py-2 text-right">Count</th>
                  <th className="px-3 py-2 w-48">Distribution breakdown</th>
                  <th className="px-3 py-2 text-right">Failure rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1F2A]">
                {envExceptions.map((ex) => (
                  <tr key={ex.id} className="hover:bg-[#14171F]">
                    <td className="px-3 py-2 font-mono text-slate-200">{ex.type}</td>
                    <td className="px-3 py-2 text-slate-300 truncate max-w-xs">{ex.message}</td>
                    <td className="px-3 py-2 text-right font-mono text-slate-200">{ex.occurrences}</td>
                    <td className="px-3 py-2">
                      <div className="h-2 w-full rounded-sm bg-[#1D222E] overflow-hidden">
                        <div className="h-full bg-[#246BFD]" style={{ width: `${Math.min(ex.occurrences * 1.8, 100)}%` }} />
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-rose-400">{ex.failureRatePct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'traces' && (
        <div className="rounded border border-[#222530] bg-[#101218] p-4 space-y-3">
          {envTraces.map((tr) => (
            <div key={tr.id} className="space-y-2">
              <div className="flex items-center justify-between border-b border-[#222530] pb-2 text-xs">
                <span className="font-mono font-semibold text-[#60A5FA]">{tr.id} · {tr.rootService}</span>
                <span className="font-mono text-amber-400">{tr.totalDurationMs} ms</span>
              </div>
              {tr.spans.map((sp) => (
                <div key={sp.id} className="rounded border border-[#1C1F2A] bg-[#0B0D12] p-2 text-xs">
                  <div className="flex justify-between font-mono mb-1">
                    <span className="text-slate-200">{sp.service} ({sp.operation})</span>
                    <span className={sp.status === 'slow' ? 'text-amber-400' : 'text-emerald-400'}>{sp.durationMs} ms</span>
                  </div>
                  <div className="h-2 w-full bg-[#161922] rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${sp.status === 'slow' ? 'bg-amber-500' : 'bg-[#246BFD]'}`}
                      style={{ marginLeft: `${(sp.startMs / tr.totalDurationMs) * 100}%`, width: `${Math.max((sp.durationMs / tr.totalDurationMs) * 100, 3)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
