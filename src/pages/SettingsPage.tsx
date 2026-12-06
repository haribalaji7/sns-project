import React, { useState } from 'react';
import { Settings } from 'lucide-react';
import { DefaultEndpointsCard } from '../components/DefaultEndpointsCard';

export const SettingsPage: React.FC = () => {
  const [retentionDays, setRetentionDays] = useState('30');
  const [saved, setSaved] = useState(false);

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-indigo-400" />
        <h1 className="text-lg font-semibold text-white">Platform Settings</h1>
      </div>

      <div className="sentinel-panel p-5 space-y-4 text-xs">
        <div>
          <label className="block text-slate-300 font-medium mb-1">Telemetry & Audit Retention (Days)</label>
          <select
            value={retentionDays}
            onChange={(e) => {
              setRetentionDays(e.target.value);
              setSaved(false);
            }}
            className="rounded border border-[#242C3A] bg-[#0B0E14] px-3 py-1.5 text-slate-200"
          >
            <option value="14">14 Days</option>
            <option value="30">30 Days</option>
            <option value="90">90 Days</option>
          </select>
        </div>

        <div className="border-t border-[#1E2430] pt-3 flex items-center justify-between">
          <span className="text-slate-400">Production Simulation Guard: <strong className="text-emerald-400">ENFORCED</strong></span>
          <button
            onClick={() => setSaved(true)}
            className="rounded bg-indigo-600 px-3.5 py-1.5 font-medium text-white hover:bg-indigo-500"
          >
            Save Preferences
          </button>
        </div>
        {saved && <p className="text-emerald-400">Settings saved.</p>}
      </div>

      <DefaultEndpointsCard />
    </div>
  );
};
