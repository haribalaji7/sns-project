import React, { useEffect, useState } from 'react';
import { AlertTriangle, Boxes, CheckCircle2, Lock, RefreshCw, Server, ShieldAlert } from 'lucide-react';
import { OPS_AGENT_BASE, useSentinel } from '../context/sentinelHooks';
import { HealthBadge } from '../components/StatusBadge';
import type { K8sCluster, K8sEvent, K8sNode, K8sPod, K8sWorkload } from '../types/sentinel';

type K8sTab = 'overview' | 'clusters' | 'nodes' | 'pods' | 'workloads' | 'events' | 'recommendations' | 'permissions';

export const KubernetesWorkspace: React.FC = () => {
  const { activeEnvironment, k8sClusters, k8sNodes, k8sPods, k8sWorkloads, k8sEvents, setActivePage, activeTab, setActiveTab } = useSentinel();
  const validTabs: K8sTab[] = ['overview', 'clusters', 'nodes', 'pods', 'workloads', 'events', 'recommendations', 'permissions'];
  const tab: K8sTab = validTabs.includes(activeTab as K8sTab) ? (activeTab as K8sTab) : 'overview';
  const setTab = (t: K8sTab) => setActiveTab(t);

  const [liveK8s, setLiveK8s] = useState<{
    connected: boolean;
    error?: string;
    cluster?: K8sCluster;
    nodes?: K8sNode[];
    pods?: K8sPod[];
    workloads?: K8sWorkload[];
    events?: K8sEvent[];
  } | null>(null);

  const syncLiveK8s = async () => {
    try {
      const res = await fetch(`${OPS_AGENT_BASE}/api/agent/k8s`);
      if (res.ok) setLiveK8s(await res.json());
    } catch {
      setLiveK8s({ connected: false, error: 'Ops Agent offline' });
    }
  };

  useEffect(() => {
    let active = true;
    fetch(`${OPS_AGENT_BASE}/api/agent/k8s`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setLiveK8s(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const allClusters = liveK8s?.connected && liveK8s.cluster ? [liveK8s.cluster, ...k8sClusters] : k8sClusters;
  const allNodes = liveK8s?.connected && liveK8s.nodes ? [...liveK8s.nodes, ...k8sNodes] : k8sNodes;
  const allPods = liveK8s?.connected && liveK8s.pods ? [...liveK8s.pods, ...k8sPods] : k8sPods;
  const allWorkloads = liveK8s?.connected && liveK8s.workloads ? [...liveK8s.workloads, ...k8sWorkloads] : k8sWorkloads;
  const allEvents = liveK8s?.connected && liveK8s.events ? [...liveK8s.events, ...k8sEvents] : k8sEvents;

  const [selectedClusterId, setSelectedClusterId] = useState<string>('all');

  const envClusters = allClusters.filter((c) => c.environmentId === activeEnvironment);
  const clusterIds = new Set(
    selectedClusterId === 'all'
      ? envClusters.map((c) => c.id)
      : envClusters.filter((c) => c.id === selectedClusterId).map((c) => c.id)
  );
  const envNodes = allNodes.filter((n) => clusterIds.has(n.clusterId));
  const envPods = allPods.filter((p) => clusterIds.has(p.clusterId));
  const envWorkloads = allWorkloads.filter((w) => clusterIds.has(w.clusterId));
  const envEvents = allEvents.filter((e) => clusterIds.has(e.clusterId));

  const tabs: { id: K8sTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'clusters', label: 'Clusters' },
    { id: 'nodes', label: 'Nodes' },
    { id: 'pods', label: 'Pods' },
    { id: 'workloads', label: 'Workloads' },
    { id: 'events', label: 'Events' },
    { id: 'recommendations', label: 'Recommendations' },
    { id: 'permissions', label: 'Connection & Permissions' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Boxes className="h-5 w-5 text-indigo-400" />
            <h1 className="text-lg font-semibold text-white">Kubernetes Observability</h1>
          </div>
          <p className="text-xs text-slate-400">
            Cluster health, nodes, pods, workloads, events, and RBAC permission diagnostics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedClusterId}
            onChange={(e) => setSelectedClusterId(e.target.value)}
            className="rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="all">All Clusters ({envClusters.length})</option>
            {envClusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <span
            className={`rounded border px-2.5 py-1 font-mono text-[10px] ${
              liveK8s?.connected
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            {liveK8s?.connected ? `LIVE CLUSTER: ${liveK8s.cluster?.name}` : 'LOCAL K8S NOT ENABLED (SHOWING DEMO)'}
          </span>
          <button
            onClick={syncLiveK8s}
            className="inline-flex items-center gap-1.5 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 text-xs text-slate-200 hover:border-[#246BFD]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Sync Live Cluster
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1 rounded-md border border-[#1E2430] bg-[#0B0E14] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === t.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Clusters</div>
              <div className="mt-1 text-2xl font-bold text-white">{envClusters.length}</div>
              <div className="text-[11px] text-slate-400">{envClusters.filter((c) => c.status === 'healthy').length} healthy</div>
            </div>
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Nodes Ready</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">
                {envNodes.filter((n) => n.status === 'Ready').length}/{envNodes.length}
              </div>
              <div className="text-[11px] text-slate-400">Worker & Control Plane</div>
            </div>
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Pods Running</div>
              <div className="mt-1 text-2xl font-bold text-white">
                {envPods.filter((p) => p.status === 'Running').length}/{envPods.length}
              </div>
              <div className="text-[11px] text-slate-400">
                {envPods.reduce((acc, p) => acc + p.restarts, 0)} total restarts
              </div>
            </div>
            <div className="sentinel-panel p-4">
              <div className="text-[11px] text-slate-400">Workloads</div>
              <div className="mt-1 text-2xl font-bold text-white">{envWorkloads.length}</div>
              <div className="text-[11px] text-slate-400">Deployments & StatefulSets</div>
            </div>
          </div>

          <div className="sentinel-panel p-4 space-y-2">
            <h2 className="text-sm font-semibold text-white">Cluster Summary</h2>
            {envClusters.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1E2430] bg-[#0B0E14] p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-white">{c.name}</span>
                    <HealthBadge status={c.status} />
                    {c.isSimulated && (
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
                        SIMULATED
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {c.provider} · {c.region} · {c.version} · Connection: {c.connectionStatus}
                  </div>
                </div>
                <div className="font-mono text-slate-300">
                  CPU {c.cpuPct}% · Mem {c.memoryPct}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'clusters' && (
        <div className="sentinel-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Cluster</th>
                <th className="px-4 py-2.5">Provider / Region</th>
                <th className="px-4 py-2.5">Version</th>
                <th className="px-4 py-2.5">Connection</th>
                <th className="px-4 py-2.5">Health</th>
                <th className="px-4 py-2.5">Last Observed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2430]">
              {envClusters.map((c) => (
                <tr key={c.id} className="hover:bg-[#131822]">
                  <td className="px-4 py-2.5 font-mono font-semibold text-white">{c.name}</td>
                  <td className="px-4 py-2.5 text-slate-300">{c.provider} ({c.region})</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{c.version}</td>
                  <td className="px-4 py-2.5 text-slate-300">{c.connectionStatus}</td>
                  <td className="px-4 py-2.5"><HealthBadge status={c.status} /></td>
                  <td className="px-4 py-2.5 font-mono text-slate-400">{c.lastObserved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'nodes' && (
        <div className="sentinel-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Node Name</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">CPU</th>
                <th className="px-4 py-2.5">Memory</th>
                <th className="px-4 py-2.5">Pods</th>
                <th className="px-4 py-2.5">Age</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2430]">
              {envNodes.map((n) => (
                <tr key={n.id} className="hover:bg-[#131822]">
                  <td className="px-4 py-2.5 font-mono text-white flex items-center gap-2">
                    <Server className="h-3.5 w-3.5 text-slate-400" />
                    {n.name}
                  </td>
                  <td className="px-4 py-2.5 text-emerald-400 font-mono">{n.status}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{n.role}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-200">{n.cpuPct}%</td>
                  <td className="px-4 py-2.5 font-mono text-slate-200">{n.memoryPct}%</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{n.podCount}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-400">{n.age}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'pods' && (
        <div className="sentinel-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Pod</th>
                <th className="px-4 py-2.5">Namespace</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Ready</th>
                <th className="px-4 py-2.5">Restarts</th>
                <th className="px-4 py-2.5">CPU / Mem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2430]">
              {envPods.map((p) => (
                <tr key={p.id} className="hover:bg-[#131822]">
                  <td className="px-4 py-2.5 font-mono text-white">{p.name}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{p.namespace}</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-400">{p.status}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{p.ready}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{p.restarts}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{p.cpuMillicores}m / {p.memoryMb}Mi</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'workloads' && (
        <div className="sentinel-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Workload</th>
                <th className="px-4 py-2.5">Kind</th>
                <th className="px-4 py-2.5">Namespace</th>
                <th className="px-4 py-2.5">Replicas</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2430]">
              {envWorkloads.map((w) => (
                <tr key={w.id} className="hover:bg-[#131822]">
                  <td className="px-4 py-2.5 font-mono font-semibold text-white">{w.name}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{w.kind}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{w.namespace}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-200">{w.availableReplicas}/{w.desiredReplicas}</td>
                  <td className="px-4 py-2.5"><HealthBadge status={w.status} /></td>
                  <td className="px-4 py-2.5">
                    <button
                      onClick={() => setActivePage('recovery')}
                      className="rounded border border-indigo-500/40 bg-indigo-500/15 px-2 py-1 text-[11px] text-indigo-300 hover:bg-indigo-500/25"
                    >
                      Controlled Recovery
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'events' && (
        <div className="sentinel-panel p-4 space-y-2">
          {envEvents.map((ev) => (
            <div key={ev.id} className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className={`font-mono font-semibold ${ev.type === 'Warning' ? 'text-amber-400' : 'text-emerald-400'}`}>
                  [{ev.type}] {ev.reason}
                </span>
                <span className="font-mono text-[10px] text-slate-500">Count: {ev.count} · {ev.lastObserved}</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-indigo-300">{ev.object} ({ev.namespace})</div>
              <p className="mt-1 text-slate-300">{ev.message}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'recommendations' && (
        <div className="sentinel-panel p-4 space-y-3">
          {envPods
            .filter((p) => p.restarts > 0 || p.status !== 'Running')
            .map((p) => (
              <div key={p.id} className="rounded border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  Pod {p.name} ({p.namespace}) — Status: {p.status}, Restarts: {p.restarts}
                </div>
                <p className="mt-1 text-slate-300">
                  Owner workload <code className="font-mono">{p.ownerWorkload}</code> experienced container restarts. Inspect pod logs and events before authorizing a workload restart.
                </p>
              </div>
            ))}
          {envWorkloads
            .filter((w) => w.availableReplicas < w.desiredReplicas)
            .map((w) => (
              <div key={w.id} className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-rose-300">
                  <AlertTriangle className="h-4 w-4" />
                  Unhealthy Deployment: {w.name} ({w.availableReplicas}/{w.desiredReplicas} ready)
                </div>
                <p className="mt-1 text-slate-300">
                  Desired replicas exceed available replicas in namespace <code className="font-mono">{w.namespace}</code>.
                </p>
              </div>
            ))}
          {envClusters
            .filter((c) => c.missingPermissions.length > 0)
            .map((c) => (
              <div key={c.id} className="rounded border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <Lock className="h-4 w-4" />
                  Missing Monitoring Permissions on {c.name}
                </div>
                <p className="mt-1 text-slate-300 font-mono text-[11px]">
                  {c.missingPermissions.join(' · ')}
                </p>
              </div>
            ))}
          {envPods.every((p) => p.restarts === 0 && p.status === 'Running') &&
            envWorkloads.every((w) => w.availableReplicas >= w.desiredReplicas) &&
            envClusters.every((c) => c.missingPermissions.length === 0) && (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                No pod restarts, unavailable deployments, or missing RBAC permissions detected in the selected cluster filter.
              </div>
            )}
        </div>
      )}

      {tab === 'permissions' && (
        <div className="sentinel-panel p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#1E2430] pb-3">
            <Lock className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">Kubernetes Connection & RBAC Permission Diagnostics</h2>
          </div>
          {envClusters.map((c) => (
            <div key={c.id} className="rounded border border-[#1E2430] bg-[#0B0E14] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-white">{c.name}</span>
                <span className="font-mono text-indigo-300">{c.connectionStatus}</span>
              </div>
              {c.missingPermissions.length === 0 ? (
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  All required read-only ClusterRole permissions verified.
                </div>
              ) : (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-1.5 text-amber-400 font-medium">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Missing Permissions Detected:
                  </div>
                  <ul className="list-disc pl-5 font-mono text-[11px] text-slate-300 space-y-0.5">
                    {c.missingPermissions.map((mp, i) => (
                      <li key={i}>{mp}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
