import React from 'react';
import { FlaskConical, Play, RotateCcw, Square } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';
import { SeverityBadge } from '../components/StatusBadge';

const SEQUENCE_STEPS = [
  '1. Failure/load injection begins',
  '2. Telemetry changes',
  '3. Sentinel detects anomaly',
  '4. Incident created',
  '5. AI investigation begins',
  '6. Root-cause evidence appears',
  '7. Recovery recommendation ready',
  '8. Approval requested (if required)',
  '9. Recovery executes',
  '10. Verification completes',
  '11. Incident resolves',
];

export const SimulationLab: React.FC = () => {
  const {
    scenarios,
    activeSimulationId,
    simulationStep,
    startSimulation,
    stopSimulation,
    resetSimulationEnvironment,
    canRunSimulation,
    setActivePage,
  } = useSentinel();

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-violet-400" />
            <h1 className="text-lg font-semibold text-white">Simulation Lab</h1>
            <span className="rounded bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
              ISOLATED TEST SANDBOX ONLY
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Trigger controlled fault scenarios against <code className="font-mono text-violet-300">dev-sandbox</code>. Production is strictly protected.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeSimulationId && (
            <button
              onClick={stopSimulation}
              className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Simulation
            </button>
          )}
          <button
            onClick={resetSimulationEnvironment}
            className="inline-flex items-center gap-1.5 rounded border border-[#242C3A] bg-[#131822] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sandbox
          </button>
        </div>
      </div>

      {/* Live 11-Step Operational Sequence */}
      {activeSimulationId && (
        <div className="sentinel-panel border-violet-500/40 bg-violet-950/20 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-violet-200">
              Live Operational Sequence — Active Scenario
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setActivePage('incidents')}
                className="rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white"
              >
                View Incident
              </button>
              <button
                onClick={() => setActivePage('recovery')}
                className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white"
              >
                Go to Recovery Center
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
            {SEQUENCE_STEPS.map((label, idx) => {
              const stepNum = idx + 1;
              const done = simulationStep >= stepNum;
              return (
                <div
                  key={label}
                  className={`rounded border px-2 py-1.5 text-[10px] font-mono ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#1E2430] bg-[#0B0E14] text-slate-500'
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 8 Scenarios Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {scenarios.map((sc) => {
          const isRunning = activeSimulationId === sc.id;
          return (
            <div
              key={sc.id}
              className={`sentinel-panel p-4 flex flex-col justify-between space-y-3 ${
                isRunning ? 'border-violet-500/60 bg-violet-950/20' : ''
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <SeverityBadge severity={sc.severity} />
                  <span className="font-mono text-[10px] text-slate-400">{sc.targetEnvironment}</span>
                </div>
                <h3 className="text-sm font-semibold text-white">{sc.name}</h3>
                <p className="text-xs text-slate-400">{sc.description}</p>
                <div className="pt-1 space-y-1">
                  {sc.expectedSymptoms.map((sym, i) => (
                    <div key={i} className="text-[11px] font-mono text-slate-300">
                      • {sym}
                    </div>
                  ))}
                </div>
              </div>

              <button
                disabled={!canRunSimulation || isRunning}
                onClick={() => startSimulation(sc.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded bg-violet-600/80 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                {isRunning ? 'Simulation Active' : 'Start Simulation'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
