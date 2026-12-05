import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';

export const CapacityIntelligence: React.FC = () => {
  const { activeEnvironment, canExecuteRecovery, addAuditEntry, currentUserRole } = useSentinel();
  const [replicas, setReplicas] = useState(3);
  const [scaledNotice, setScaledNotice] = useState<string | null>(null);

  const recommendedReplicas = activeEnvironment === 'prod-us-east' ? 5 : 2;
  const maxReplicas = 8;
  const minReplicas = 2;

  const handleScale = () => {
    if (!canExecuteRecovery) return;
    setReplicas(recommendedReplicas);
    setScaledNotice(`Scaled application replicas to ${recommendedReplicas} (within min ${minReplicas} / max ${maxReplicas} limits).`);
    addAuditEntry({
      actor: currentUserRole,
      role: currentUserRole,
      action: 'SCALE_REPLICAS',
      target: `checkout-api (${activeEnvironment})`,
      environmentId: activeEnvironment,
      reason: 'Capacity Intelligence recommendation applied',
      result: 'success',
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-white">Capacity Intelligence</h1>
        <p className="text-xs text-slate-400">
          Predictive traffic forecasting, resource pressure analysis, and policy-bounded scaling recommendations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="sentinel-panel p-4 lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2430] pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">Traffic Forecast & Uncertainty Band</h2>
            </div>
            <span className="font-mono text-[11px] text-amber-400">Predicted Peak: +42% in 2h</span>
          </div>
          <svg viewBox="0 0 600 160" className="w-full h-44">
            {/* Historical */}
            <polyline fill="none" stroke="#10B981" strokeWidth="2.5" points="0,120 75,112 150,104 225,92 300,80" />
            {/* Forecast */}
            <polyline fill="none" stroke="#6366F1" strokeWidth="2.5" strokeDasharray="5 4" points="300,80 375,62 450,42 525,36 600,48" />
          </svg>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 bg-emerald-500 inline-block" /> Historical Traffic
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 bg-indigo-500 inline-block" /> Predicted Traffic
            </span>
          </div>
        </div>

        <div className="sentinel-panel p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white border-b border-[#1E2430] pb-2">Scaling Recommendation</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Current Replicas:</span>
              <span className="font-mono text-white font-semibold">{replicas}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Recommended:</span>
              <span className="font-mono text-indigo-300 font-semibold">{recommendedReplicas}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Bounds (Min / Max):</span>
              <span className="font-mono text-slate-300">
                {minReplicas} / {maxReplicas}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Cooldown Safeguard:</span>
              <span className="font-mono text-slate-300">15m</span>
            </div>
          </div>
          <button
            disabled={!canExecuteRecovery || replicas === recommendedReplicas}
            onClick={handleScale}
            className="w-full rounded bg-indigo-600 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            Apply Recommended Scaling
          </button>
          {scaledNotice && <p className="text-[11px] text-emerald-400">{scaledNotice}</p>}
        </div>
      </div>
    </div>
  );
};
