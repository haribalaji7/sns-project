import React, { useState } from 'react';
import { Plus, Sliders } from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import { SeverityBadge } from '../components/StatusBadge';

export const AutomationPolicies: React.FC<{ mode?: 'policies' | 'notifications' }> = ({ mode = 'policies' }) => {
  const { policies, togglePolicy, addPolicy, canManagePolicies } = useSentinel();
  const [showBuilder, setShowBuilder] = useState(false);
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('Service unhealthy for 60s');
  const [action, setAction] = useState('Restart authorized container');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addPolicy({
      name,
      enabled: true,
      triggerCondition: trigger,
      affectedResources: 'checkout-api-svc',
      severity: 'high',
      requiredEvidence: '3x failed health checks',
      permittedAction: action,
      requiresApproval: true,
      cooldownMinutes: 15,
      verificationCondition: 'Health check passing for 60s',
      failureEscalation: 'Notify Incident Commander',
    });
    setName('');
    setShowBuilder(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">
            {mode === 'notifications' ? 'Notification Channels & Policies' : 'Automation Policies'}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === 'notifications'
              ? 'Configure alert routing, escalation webhooks, and incident notification policies.'
              : 'Define IF / THEN / VERIFY / ESCALATE rules with cooldowns and approval gates.'}
          </p>
        </div>
        <button
          disabled={!canManagePolicies}
          onClick={() => setShowBuilder(!showBuilder)}
          className="inline-flex items-center gap-1.5 rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          New Policy
        </button>
      </div>

      {showBuilder && (
        <form onSubmit={handleCreate} className="sentinel-panel p-4 space-y-3">
          <div className="text-xs font-semibold text-white">Create Automation Rule</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Policy Name"
              className="rounded border border-[#242C3A] bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-200"
            />
            <input
              type="text"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="IF condition"
              className="rounded border border-[#242C3A] bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-200"
            />
            <input
              type="text"
              value={action}
              onChange={(e) => setAction(e.target.value)}
              placeholder="THEN permitted action"
              className="rounded border border-[#242C3A] bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowBuilder(false)} className="text-xs text-slate-400 px-3 py-1">
              Cancel
            </button>
            <button type="submit" className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white">
              Save Policy
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {policies.map((p) => (
          <div key={p.id} className="sentinel-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sliders className="h-4 w-4 text-indigo-400" />
                <span className="text-sm font-semibold text-white">{p.name}</span>
                <SeverityBadge severity={p.severity} />
              </div>
              <button
                disabled={!canManagePolicies}
                onClick={() => togglePolicy(p.id)}
                className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold ${
                  p.enabled
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-700/30 text-slate-400 border border-slate-600/30'
                }`}
              >
                {p.enabled ? 'ENABLED' : 'DISABLED'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs md:grid-cols-4">
              <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                <div className="text-[10px] font-mono text-indigo-400">IF</div>
                <div className="mt-1 text-slate-200">{p.triggerCondition}</div>
              </div>
              <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                <div className="text-[10px] font-mono text-amber-400">THEN</div>
                <div className="mt-1 text-slate-200">{p.permittedAction}</div>
              </div>
              <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                <div className="text-[10px] font-mono text-emerald-400">VERIFY</div>
                <div className="mt-1 text-slate-200">{p.verificationCondition}</div>
              </div>
              <div className="rounded border border-[#1E2430] bg-[#0B0E14] p-2.5">
                <div className="text-[10px] font-mono text-rose-400">ESCALATE</div>
                <div className="mt-1 text-slate-200">{p.failureEscalation}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
