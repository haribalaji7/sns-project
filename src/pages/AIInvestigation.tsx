import React, { useState } from 'react';
import { Bot, Send, ShieldCheck } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';

const SUGGESTED_QUESTIONS = [
  'Why did this incident happen?',
  'What changed before the incident?',
  'Which service is the probable root cause?',
  'What is the safest recovery option?',
];

export const AIInvestigation: React.FC = () => {
  const { activeEnvironment, incidents, selectedIncidentId, setActivePage } = useSentinel();
  const envIncidents = incidents.filter((i) => i.environmentId === activeEnvironment);
  const incident = incidents.find((i) => i.id === selectedIncidentId) ?? envIncidents[0] ?? null;

  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [input, setInput] = useState('');

  const askQuestion = (q: string) => {
    if (!q.trim() || !incident) return;
    const lower = q.toLowerCase();
    let answer = `Based on available telemetry for ${incident.id}, the probable root cause is: ${incident.probableRootCause} (Confidence: ${incident.aiConfidencePct}%).`;
    if (lower.includes('changed')) {
      answer = `Confirmed deployment/event correlation: ${
        incident.hypotheses[0]?.evidence.join(' | ') || 'No recent deployment changes recorded in telemetry.'
      }`;
    } else if (lower.includes('safest') || lower.includes('recovery')) {
      answer = `Recommended allowlisted action: Review and approve the pending recovery in Recovery Center, followed by automated post-action verification.`;
    } else if (lower.includes('root cause') || lower.includes('which service')) {
      answer = `Primary affected service: ${incident.affectedServices.join(', ')}. Confidence is ${incident.aiConfidencePct}% — not absolute certainty; verify in Recovery Center.`;
    }
    setMessages((prev) => [...prev, { role: 'user', text: q }, { role: 'assistant', text: answer }]);
    setInput('');
  };

  if (!incident) {
    return (
      <div className="sentinel-panel p-8 text-center text-xs text-slate-400">
        No active or historical incidents in this environment to investigate.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">AI Investigation & Root-Cause Analysis</h1>
          <p className="text-xs text-slate-400">
            Evidence-backed causal analysis for <span className="font-mono text-indigo-300">{incident.id}</span>.
          </p>
        </div>
        <button
          onClick={() => setActivePage('recovery')}
          className="inline-flex items-center gap-1.5 rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Proceed to Recovery Center
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Structured RCA */}
        <div className="sentinel-panel p-5 lg:col-span-7 space-y-4">
          <div className="border-b border-[#1E2430] pb-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">Executive Summary</div>
            <h2 className="mt-1 text-base font-semibold text-white">{incident.title}</h2>
            <p className="mt-1 text-xs text-slate-300">{incident.businessImpact}</p>
          </div>

          <div className="rounded-md border border-indigo-500/30 bg-indigo-500/10 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-300">
              <span>Probable Root Cause (Hypothesis, not certainty)</span>
              <span className="font-mono">{incident.aiConfidencePct}% Confidence</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-200">{incident.probableRootCause}</p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Ranked Hypotheses & Evidence</h3>
            {incident.hypotheses.length === 0 ? (
              <p className="text-xs text-slate-500">No detailed hypotheses recorded for this incident.</p>
            ) : (
              incident.hypotheses.map((h) => (
                <div key={h.id} className="rounded border border-[#1E2430] bg-[#0B0E14] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-white">
                    <span>{h.title}</span>
                    <span className="font-mono text-indigo-300">{h.confidencePct}%</span>
                  </div>
                  <p className="text-xs text-slate-400">{h.summary}</p>
                  <ul className="space-y-1 border-t border-[#1E2430] pt-2 text-[11px] text-slate-300">
                    {h.evidence.map((ev, i) => (
                      <li key={i} className="font-mono">• {ev}</li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Conversational Investigation Assistant */}
        <div className="sentinel-panel p-4 lg:col-span-5 flex flex-col h-[520px]">
          <div className="flex items-center gap-2 border-b border-[#1E2430] pb-2.5">
            <Bot className="h-4 w-4 text-indigo-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Investigation Assistant
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
            {messages.length === 0 && (
              <div className="space-y-2">
                <p className="text-xs text-slate-400">Ask an evidence-grounded question about {incident.id}:</p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => askQuestion(q)}
                      className="rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1 text-[11px] text-slate-300 hover:border-indigo-500/40 hover:text-white text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-md p-2.5 text-xs ${
                  m.role === 'user'
                    ? 'ml-6 bg-indigo-600/20 border border-indigo-500/30 text-indigo-100'
                    : 'mr-6 bg-[#0B0E14] border border-[#1E2430] text-slate-200'
                }`}
              >
                {m.text}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="flex gap-2 border-t border-[#1E2430] pt-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about evidence, root cause, or recovery..."
              className="flex-1 rounded border border-[#242C3A] bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
