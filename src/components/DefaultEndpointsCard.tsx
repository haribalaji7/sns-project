import React, { useState } from 'react';
import { Check, Copy, KeyRound, Link2, RefreshCw, RotateCcw } from 'lucide-react';
import {
  DEFAULT_MONOLITH_CONFIG,
  SENTINEL_ENDPOINT_CATALOG,
  useSentinel,
} from '../context/sentinelHooks';

export const DefaultEndpointsCard: React.FC = () => {
  const {
    shopUrl,
    shopApiKey,
    shopStatus,
    shopEndpoints,
    opsAgentStatus,
    testShoppingConnection,
    resetShopDefaults,
  } = useSentinel();

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const effectiveKey = shopApiKey || DEFAULT_MONOLITH_CONFIG.sentinelKey;
  const activeOrigin = (() => {
    try {
      return new URL(shopUrl).origin;
    } catch {
      return DEFAULT_MONOLITH_CONFIG.baseUrl;
    }
  })();

  return (
    <div className="sentinel-panel border-[#246BFD]/35 p-4 space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E2430] pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link2 className="h-4 w-4 text-[#2DD4BF]" />
            <h2 className="text-sm font-semibold text-white">
              Default Endpoint URLs &amp; Sentinel Key (Ready to Test)
            </h2>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${shopStatus === 'Connected'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                }`}
            >
              MONOLITH: {shopStatus}
            </span>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${opsAgentStatus === 'connected'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                }`}
            >
              Ops Agent: {opsAgentStatus === 'connected' ? 'CONNECTED' : 'OFFLINE'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            All target MONOLITH (<code className="font-mono text-slate-300">{activeOrigin}</code>) and Ops Agent (
            <code className="font-mono text-slate-300">{DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}</code>) URLs plus the{' '}
            <code className="font-mono text-slate-300">X-Sentinel-Key</code> header are pre-configured by default.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void testShoppingConnection()}
            className="inline-flex items-center gap-1.5 rounded bg-[#246BFD] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D5AE0]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Test All Endpoints
          </button>
          <button
            type="button"
            onClick={resetShopDefaults}
            className="inline-flex items-center gap-1.5 rounded border border-[#242C3A] bg-[#131822] px-3 py-1.5 text-xs text-slate-200 hover:border-[#246BFD]/50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Default X-Sentinel-Key Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#242C3A] bg-[#0B0E14] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <KeyRound className="h-3.5 w-3.5 text-amber-300" />
          <span className="text-slate-400">Header:</span>
          <span className="rounded bg-[#131822] px-2 py-0.5 text-indigo-300">
            {DEFAULT_MONOLITH_CONFIG.sentinelKeyHeader}: {effectiveKey}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy('key-only', effectiveKey)}
            className="inline-flex items-center gap-1 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:text-white"
          >
            {copiedId === 'key-only' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copiedId === 'key-only' ? 'Copied Key' : 'Copy Key'}
          </button>
          <button
            type="button"
            onClick={() =>
              handleCopy('curl-header', `-H "${DEFAULT_MONOLITH_CONFIG.sentinelKeyHeader}: ${effectiveKey}"`)
            }
            className="inline-flex items-center gap-1 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:text-white"
          >
            {copiedId === 'curl-header' ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copiedId === 'curl-header' ? 'Copied Header' : 'Copy Header'}
          </button>
        </div>
      </div>

      {/* Endpoint Catalog Table */}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {SENTINEL_ENDPOINT_CATALOG.map((item) => {
          const resolvedUrl =
            item.group === 'MONOLITH (:4000)' ? `${activeOrigin}${item.path}` : item.url;
          const liveCode =
            item.group === 'MONOLITH (:4000)'
              ? shopEndpoints[item.path]
              : opsAgentStatus === 'connected'
                ? 'online'
                : 'offline';

          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded border border-[#1E2430] bg-[#0B0E14] px-3 py-2"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${item.method === 'POST'
                        ? 'bg-violet-500/20 text-violet-300'
                        : 'bg-[#246BFD]/20 text-[#60A5FA]'
                      }`}
                  >
                    {item.method}
                  </span>
                  <span className="truncate text-slate-100">{resolvedUrl}</span>
                  {item.requiresSentinelKey && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-300">
                      X-Sentinel-Key
                    </span>
                  )}
                  {liveCode && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] ${liveCode === '200' || liveCode === 'online'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-slate-800 text-slate-400'
                        }`}
                    >
                      {liveCode}
                    </span>
                  )}
                </div>
                <div className="truncate text-[10px] text-slate-400">{item.description}</div>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(item.id, resolvedUrl)}
                className="shrink-0 rounded border border-[#242C3A] bg-[#131822] p-1.5 text-slate-300 hover:text-white"
                title={`Copy ${resolvedUrl}`}
              >
                {copiedId === item.id ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
