import React from 'react';
import { Users } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';

export const TeamResponders: React.FC = () => {
  const { team, currentUserRole } = useSentinel();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Team, Responders & Accountability</h1>
          <p className="text-xs text-slate-400">
            On-call responders, service ownership, and role-based approval permissions. Active role:{' '}
            <span className="font-mono text-indigo-300">{currentUserRole}</span>
          </p>
        </div>
      </div>

      <div className="sentinel-panel overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1E2430] bg-[#0B0E14] text-[11px] uppercase text-slate-400">
            <tr>
              <th className="px-4 py-2.5">Responder</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">On-Call</th>
              <th className="px-4 py-2.5">Owned Services</th>
              <th className="px-4 py-2.5">Assigned Incidents</th>
              <th className="px-4 py-2.5">Avg Response</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2430]">
            {team.map((m) => (
              <tr key={m.id} className="hover:bg-[#131822]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 font-medium text-white">
                    <Users className="h-3.5 w-3.5 text-indigo-400" />
                    {m.name}
                  </div>
                  <div className="text-[11px] text-slate-400">{m.email}</div>
                </td>
                <td className="px-4 py-3 font-mono text-indigo-300">{m.role}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                      m.onCall ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-700/30 text-slate-400'
                    }`}
                  >
                    {m.onCall ? 'ON-CALL' : 'STANDBY'}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-slate-300">{m.ownedServices.join(', ')}</td>
                <td className="px-4 py-3 font-mono text-slate-200">{m.assignedIncidents}</td>
                <td className="px-4 py-3 font-mono text-slate-300">{m.avgResponseTime}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
