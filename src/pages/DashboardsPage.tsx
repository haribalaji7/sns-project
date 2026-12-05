import React, { useState } from 'react';
import { Copy, LayoutGrid, Plus, Trash2 } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';

export const DashboardsPage: React.FC = () => {
  const { dashboards, setDashboards, setActivePage } = useSentinel();
  const [selectedId, setSelectedId] = useState(dashboards[0]?.id ?? '');
  const [newName, setNewName] = useState('');

  const activeDash = dashboards.find((d) => d.id === selectedId) ?? dashboards[0];

  const createDashboard = () => {
    if (!newName.trim()) return;
    const id = `dash-${Date.now()}`;
    setDashboards((prev) => [
      ...prev,
      {
        id,
        name: newName.trim(),
        description: 'Custom operational dashboard',
        updatedAt: 'Just now',
        widgets: [
          { id: `w-${Date.now()}-1`, title: 'System Health', type: 'kpi', size: 'md' },
          { id: `w-${Date.now()}-2`, title: 'Active Problems', type: 'problems', size: 'md' },
        ],
      },
    ]);
    setSelectedId(id);
    setNewName('');
  };

  const duplicateDashboard = () => {
    if (!activeDash) return;
    const id = `dash-${Date.now()}`;
    setDashboards((prev) => [
      ...prev,
      { ...activeDash, id, name: `${activeDash.name} (Copy)`, updatedAt: 'Just now' },
    ]);
    setSelectedId(id);
  };

  const deleteDashboard = (id: string) => {
    if (dashboards.length <= 1) return;
    setDashboards((prev) => prev.filter((d) => d.id !== id));
    setSelectedId(dashboards[0].id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Customizable Dashboards</h1>
          <p className="text-xs text-slate-400">Create, duplicate, and manage operational views with drill-down widgets.</p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New dashboard name..."
            className="rounded border border-[#242C3A] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-slate-200"
          />
          <button
            onClick={createDashboard}
            className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Create
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {dashboards.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelectedId(d.id)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              activeDash?.id === d.id
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                : 'border-[#1E2430] bg-[#0B0E14] text-slate-400 hover:text-white'
            }`}
          >
            {d.name}
          </button>
        ))}
      </div>

      {activeDash && (
        <div className="sentinel-panel p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">{activeDash.name}</h2>
              <p className="text-xs text-slate-400">{activeDash.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={duplicateDashboard}
                className="inline-flex items-center gap-1 rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate
              </button>
              {dashboards.length > 1 && (
                <button
                  onClick={() => deleteDashboard(activeDash.id)}
                  className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {activeDash.widgets.map((w) => (
              <button
                key={w.id}
                onClick={() =>
                  setActivePage(
                    w.type === 'kubernetes'
                      ? 'kubernetes'
                      : w.type === 'security'
                      ? 'vulnerabilities'
                      : w.type === 'problems'
                      ? 'problems'
                      : w.type === 'ai'
                      ? 'ai-investigation'
                      : 'command-center'
                  )
                }
                className="rounded-md border border-[#1E2430] bg-[#0B0E14] p-4 text-left hover:border-indigo-500/40"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-white">
                  <span className="flex items-center gap-2">
                    <LayoutGrid className="h-3.5 w-3.5 text-indigo-400" />
                    {w.title}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-slate-500">{w.type}</span>
                </div>
                <p className="mt-2 text-xs text-slate-400">Click widget to drill down into live {w.type} telemetry →</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
