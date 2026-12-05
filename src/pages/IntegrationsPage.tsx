import React, { useState } from 'react';
import { Plug, ShieldCheck } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';

export const IntegrationsPage: React.FC = () => {
  const { integrations, configureIntegration, disconnectIntegration } = useSentinel();
  const [configuringId, setConfiguringId] = useState<string | null>(null);
  const [credInput, setCredInput] = useState('');

  const statusColor = (status: string) => {
    if (status === 'Connected') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    if (status === 'Awaiting credentials') return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    return 'bg-slate-700/30 text-slate-400 border-slate-600/30';
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-white">Integrations</h1>
        <p className="text-xs text-slate-400">
          Connect Docker engines, monitoring sources, cloud providers, and notification channels. Credentials are masked after saving.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
  );
};
