import React, { useState } from 'react';
import { Copy, Eye, EyeOff, Globe, Plug, RotateCcw, ShieldCheck } from 'lucide-react';
import { DEFAULT_MONOLITH_CONFIG, useSentinel } from '../context/sentinelHooks';
import { DefaultEndpointsCard } from '../components/DefaultEndpointsCard';
import { ENVIRONMENTS } from '../data/mockData';

export const IntegrationsPage: React.FC<{ mode?: 'connections' | 'environments' }> = ({ mode = 'connections' }) => {
  const {
    integrations,
    configureIntegration,
    disconnectIntegration,
    shopUrl,
    setShopUrl,
    shopApiKey,
    setShopApiKey,
    shopStatus,
    shopResult,
    shopEndpoints,
    liveShopData,
    testShoppingConnection,
    disconnectShoppingConnection,
    resetShopDefaults,
    activeEnvironment,
    setActiveEnvironment,
  } = useSentinel();
  const [configuringId, setConfiguringId] = useState<string | null>(null);
  const [credInput, setCredInput] = useState('');
  const [showKey, setShowKey] = useState(true);

  const statusColor = (status: string) => {
    if (status === 'Connected') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    if (status === 'Awaiting credentials') return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    return 'bg-slate-700/30 text-slate-400 border-slate-600/30';
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-white">
          {mode === 'environments' ? 'Environments & Targets' : 'Connections & Integrations'}
        </h1>
        <p className="text-xs text-slate-400">
          {mode === 'environments'
            ? 'Manage connected Production, Staging, and isolated Simulation Sandbox environments.'
            : 'Connect Docker engines, monitoring sources, cloud providers, and notification channels. Credentials are masked after saving.'}
        </p>
      </div>

      {mode === 'environments' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ENVIRONMENTS.map((env) => {
            const isActive = activeEnvironment === env.id;
            return (
              <div
                key={env.id}
                className={`sentinel-panel p-4 space-y-3 ${isActive ? 'border-[#246BFD]/60 bg-[#246BFD]/5' : ''}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#60A5FA]" />
                    <div>
                      <div className="text-sm font-semibold text-white">{env.name}</div>
                      <div className="font-mono text-[11px] text-slate-400">{env.shortName} · {env.region}</div>
                    </div>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                      env.isSimulated
                        ? 'border-violet-500/30 bg-violet-500/15 text-violet-300'
                        : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                    }`}
                  >
                    {env.connectionStatus}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{env.description}</p>
                <div className="flex items-center justify-between pt-2 border-t border-[#1E2430] text-[11px]">
                  <span className="text-slate-400">
                    Fault Injection: <strong className={env.type === 'production' ? 'text-rose-400' : 'text-emerald-400'}>{env.type === 'production' ? 'BLOCKED' : 'ALLOWED'}</strong>
                  </span>
                  <button
                    onClick={() => setActiveEnvironment(env.id)}
                    className={`rounded px-2.5 py-1 font-medium ${
                      isActive
                        ? 'bg-[#246BFD]/20 text-[#60A5FA]'
                        : 'bg-[#131822] text-slate-300 hover:text-white border border-[#242C3A]'
                    }`}
                  >
                    {isActive ? 'Active Environment' : 'Switch To'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
        <DefaultEndpointsCard />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Live Shopping Platform Connection */}
        <div className="sentinel-panel p-4 space-y-3 border-[#246BFD]/40">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <Plug className="h-4 w-4 text-[#60A5FA]" />
              <div>
                <div className="text-sm font-semibold text-white">Shopping Website (monolith-commerce-api)</div>
                <div className="text-[11px] text-slate-400">Application Endpoints · Live HTTP Probe</div>
              </div>
            </div>
            <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${statusColor(shopStatus)}`}>
              {shopStatus}
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 font-mono shrink-0">Endpoint URL:</span>
              <input
                type="text"
                value={shopUrl}
                onChange={(e) => setShopUrl(e.target.value)}
                placeholder="http://localhost:4000/api/health"
                className="flex-1 rounded border border-[#242C3A] bg-[#0B0E14] px-2.5 py-1 text-xs font-mono text-slate-200"
              />
              <button
                onClick={testShoppingConnection}
                className="rounded bg-[#246BFD] px-3 py-1 text-xs font-medium text-white hover:bg-[#1D5AE0]"
              >
                Test & Connect
              </button>
              {shopStatus === 'Connected' && (
                <button
                  onClick={disconnectShoppingConnection}
                  className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                >
                  Disconnect
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 font-mono shrink-0">X-Sentinel-Key:</span>
              <input
                type={showKey ? 'text' : 'password'}
                value={shopApiKey}
                onChange={(e) => setShopApiKey(e.target.value)}
                placeholder={DEFAULT_MONOLITH_CONFIG.sentinelKey}
                className="flex-1 rounded border border-[#242C3A] bg-[#0B0E14] px-2.5 py-1 text-xs font-mono text-slate-200"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="rounded border border-[#242C3A] bg-[#131822] p-1 text-slate-300 hover:text-white"
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(shopApiKey || DEFAULT_MONOLITH_CONFIG.sentinelKey)}
                className="rounded border border-[#242C3A] bg-[#131822] p-1 text-slate-300 hover:text-white"
                title="Copy X-Sentinel-Key"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={resetShopDefaults}
                className="rounded border border-[#242C3A] bg-[#131822] p-1 text-slate-300 hover:text-white"
                title="Reset default URL & X-Sentinel-Key"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {liveShopData && (
            <div className="flex flex-wrap gap-2.5 font-mono text-[11px] text-slate-300">
              <span>RPS: {liveShopData.rps ?? '-'}</span>
              <span>CPU: {liveShopData.cpuPct ?? '-'}%</span>
              <span>Mem: {liveShopData.memoryPct ?? '-'}%</span>
              <span>Err: {liveShopData.errorRatePct}%</span>
              <span className="text-[#2DD4BF]">
                Replicas: {liveShopData.replicas ?? '-'}/{liveShopData.maxReplicas ?? '-'}
              </span>
              {liveShopData.trafficSpike && <span className="text-amber-300">trafficSpike=true</span>}
            </div>
          )}

          {shopResult && (
            <div className={`text-xs font-mono ${shopStatus === 'Connected' ? 'text-emerald-400' : 'text-rose-400'}`}>
              {shopResult}
            </div>
          )}

          {Object.keys(shopEndpoints).length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#1E2430]">
              {Object.entries(shopEndpoints).map(([ep, code]) => (
                <span
                  key={ep}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                    code === '200'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {ep}: {code}
                </span>
              ))}
            </div>
          )}
        </div>

        {integrations.map((int) => (
          <div key={int.id} className="sentinel-panel p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <Plug className="h-4 w-4 text-indigo-400" />
                <div>
                  <div className="text-sm font-semibold text-white">{int.name}</div>
                  <div className="text-[11px] text-slate-400">{int.category}</div>
                </div>
              </div>
              <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${statusColor(int.status)}`}>
                {int.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 border-t border-[#1E2430] pt-2.5">
              <div>
                <span className="text-slate-500">Last Check:</span> {int.lastCheck}
              </div>
              <div>
                <span className="text-slate-500">Resources:</span> {int.connectedResourcesCount}
              </div>
              <div className="col-span-2 font-mono text-[11px] text-slate-400">
                Permissions: {int.permissions}
              </div>
              {int.maskedCredential && (
                <div className="col-span-2 flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Credential: {int.maskedCredential}
                </div>
              )}
            </div>

            {configuringId === int.id ? (
              <div className="flex gap-2 pt-2">
                <input
                  type="password"
                  value={credInput}
                  onChange={(e) => setCredInput(e.target.value)}
                  placeholder="Enter API token or secret..."
                  className="flex-1 rounded border border-[#242C3A] bg-[#0B0E14] px-2.5 py-1 text-xs text-slate-200"
                />
                <button
                  onClick={() => {
                    if (credInput.trim()) {
                      configureIntegration(int.id, credInput);
                      setCredInput('');
                      setConfiguringId(null);
                    }
                  }}
                  className="rounded bg-indigo-600 px-3 py-1 text-xs font-medium text-white"
                >
                  Verify & Save
                </button>
              </div>
            ) : (
              <div className="flex justify-end gap-2 pt-1">
                {int.status === 'Connected' ? (
                  <button
                    onClick={() => disconnectIntegration(int.id)}
                    className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    onClick={() => setConfiguringId(int.id)}
                    className="rounded bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    Configure Credentials
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      </div>
      )}
    </div>
  );
};
