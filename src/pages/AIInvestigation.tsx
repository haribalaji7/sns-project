import React, { useState } from 'react';
import { Bot, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { OPS_AGENT_BASE, useSentinel } from '../context/sentinelHooks';
import { StructuredRCACard, TelemetryTestModal, type StructuredAnalysis } from '../components/StructuredRCACard';

const SUGGESTED_QUESTIONS = [
  'Why did this incident happen?',
  'What changed before the incident?',
  'Which service is the probable root cause?',
  'What is the safest recovery option?',
];

export const AIInvestigation: React.FC = () => {
  const { activeEnvironment, incidents, selectedIncidentId, setActivePage, proposeContainerRestart, canExecuteRecovery, logs, liveShopData, registerAiDiagnosis } = useSentinel();
  const [structuredAnalysis, setStructuredAnalysis] = useState<StructuredAnalysis | null>(null);
  const [liveRcaError, setLiveRcaError] = useState<string | null>(null);
  const [runningRca, setRunningRca] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const envIncidents = incidents.filter((i) => i.environmentId === activeEnvironment);
  const incident = incidents.find((i) => i.id === selectedIncidentId) ?? envIncidents[0] ?? null;

  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [input, setInput] = useState('');
  const [askingBot, setAskingBot] = useState(false);

  const askQuestion = async (q: string) => {
    if (!q.trim() || !incident || askingBot) return;
    const question = q.trim();
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');
    setAskingBot(true);

    const evidenceText = incident.hypotheses.flatMap((h) => h.evidence).join(' | ') || 'No hypothesis evidence recorded.';
    const relatedLogs = logs
      .filter((l) => l.incidentId === incident.id || incident.affectedServices.includes(l.service))
      .slice(0, 6)
      .map((l) => `${l.timestamp} [${l.severity}] ${l.service}: ${l.message}`)
      .join('\n');

    const prompt = [
      `You are Sentinel AI Investigation Assistant. Answer concisely using ONLY the supplied evidence; explicitly state if evidence is missing.`,
      `Incident: ${incident.id} — ${incident.title} (${incident.severity}, status=${incident.status})`,
      `Affected Services: ${incident.affectedServices.join(', ')}`,
      `Business Impact: ${incident.businessImpact}`,
      `Probable Root Cause (${incident.aiConfidencePct}%): ${incident.probableRootCause}`,
      `Evidence: ${evidenceText}`,
      relatedLogs ? `Logs:\n${relatedLogs}` : 'Logs: none',
      `User Question: ${question}`,
    ].join('\n');

    try {
      const res = await fetch(`${OPS_AGENT_BASE}/api/adaption/responses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'deepseek-v4-flash', input: prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const answer =
        data.output_text ||
        data.output?.find((o: any) => o.type === 'message')?.content?.[0]?.text ||
        'No response text returned.';
      setMessages((prev) => [...prev, { role: 'assistant', text: answer.trim() }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Adaption backend unreachable';
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Live Adaption AI unavailable (${msg}). Ensure npm run ops-agent is running.` },
      ]);
    } finally {
      setAskingBot(false);
    }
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
        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={runningRca}
            onClick={async () => {
              setRunningRca(true);
              setLiveRcaError(null);
              try {
                const relevantLogs = logs
                  .filter((l) => l.incidentId === incident.id || incident.affectedServices.includes(l.service))
                  .slice(0, 8)
                  .map((l) => `${l.timestamp} [${l.severity}] ${l.service}: ${l.message}`);
                const res = await fetch(`${OPS_AGENT_BASE}/api/ai/analyze`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    incidentId: incident.id,
                    serviceName: incident.affectedServices.join(', '),
                    environment: incident.environmentId,
                    description: `${incident.title} — ${incident.businessImpact}`,
                    metrics: {
                      CPU_LOAD: liveShopData?.cpuPct ? `${liveShopData.cpuPct}%` : '76%',
                      MEMORY_LOAD: liveShopData?.memoryPct ? `${liveShopData.memoryPct}%` : '82%',
                      DELAY: liveShopData?.latencyMs ? `${liveShopData.latencyMs}ms` : '410ms',
                      errorRatePct: liveShopData?.errorRatePct ? `${liveShopData.errorRatePct}%` : '1.42%',
                    },
                    logs: relevantLogs.length > 0 ? relevantLogs : incident.hypotheses.flatMap((h) => h.evidence),
                  }),
                });
                const data = await res.json();
                if (!res.ok || !data.ok) {
                  setLiveRcaError(data.error || `HTTP ${res.status}`);
                } else {
                  registerAiDiagnosis({ analysis: data.analysis, environmentId: incident.environmentId });
                  setStructuredAnalysis(data.analysis);
                }
              } catch (err) {
                setLiveRcaError(err instanceof Error ? err.message : 'Failed to reach Sentinel AI backend (:4100)');
              } finally {
                setRunningRca(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded bg-[#246BFD] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D5AE0] disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {runningRca ? 'Analyzing with Sentinel AI...' : 'Analyze with Sentinel AI (Adaption)'}
          </button>
          <button
            onClick={() => setShowTestModal(true)}
            className="rounded border border-[#242C3A] bg-[#131822] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#246BFD]"
          >
            Test Sample Telemetry
          </button>
          {canExecuteRecovery && (
            <button
              onClick={() => {
                proposeContainerRestart('monolith-api', `AI RCA proposed allowlisted restart for ${incident.id}`);
                setActivePage('recovery');
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[#246BFD]/40 bg-[#246BFD]/15 px-3 py-1.5 text-xs font-medium text-[#60A5FA] hover:bg-[#246BFD]/25"
            >
              Propose Restart: monolith-api
            </button>
          )}
          <button
            onClick={() => setActivePage('recovery')}
            className="inline-flex items-center gap-1.5 rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Proceed to Recovery Center
          </button>
        </div>
      </div>

      {liveRcaError && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {liveRcaError}
        </div>
      )}

      {structuredAnalysis && (
        <StructuredRCACard
          analysis={structuredAnalysis}
          onApproved={(updated) => setStructuredAnalysis(updated)}
        />
      )}

      <TelemetryTestModal
        open={showTestModal}
        onClose={() => setShowTestModal(false)}
        onAnalyzed={(a) => setStructuredAnalysis(a)}
      />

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
                className={`rounded-md p-2.5 text-xs whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'ml-6 bg-indigo-600/20 border border-indigo-500/30 text-indigo-100'
                    : 'mr-6 bg-[#0B0E14] border border-[#1E2430] text-slate-200'
                }`}
              >
                {m.text}
              </div>
            ))}
            {askingBot && (
              <div className="mr-6 rounded-md border border-[#1E2430] bg-[#0B0E14] p-2.5 text-xs font-mono text-slate-400">
                Thinking with Adaption AI...
              </div>
            )}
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
