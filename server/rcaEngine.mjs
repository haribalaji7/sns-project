import fs from 'node:fs';
import path from 'node:path';
import { adaptionFetch, getAdaptionKey, scrubSecrets } from './adaption-client.mjs';
import { getConfiguredModelId } from './adaptionService.mjs';

const RCA_HISTORY_FILE = path.resolve(process.cwd(), 'artifacts', 'rca-investigations.json');

const RCA_SYSTEM_INSTRUCTIONS = `You are Sentinel AI's Intelligent Root Cause Analysis (RCA) Engine.
You correlate logs, infrastructure metrics, operational events, correlated anomaly alerts, and service dependencies to pinpoint why failures occurred.
Respond ONLY with raw JSON (no markdown fences) matching this exact schema:
{
  "primary_root_cause": "concise root cause statement grounded in evidence",
  "confidence_pct": 85,
  "explanation_narrative": "2-3 sentence causal explanation connecting upstream/downstream dependencies, metrics, logs, and correlated alerts",
  "potential_causes": [
    {
      "title": "ranked cause title",
      "probability_pct": 85,
      "category": "resource_exhaustion | network_latency | traffic_surge | crash_loop | dependency_failure | config_drift",
      "rationale": "why telemetry supports this cause"
    }
  ],
  "dependency_impact_summary": "concise summary of how the failure propagates across upstream and downstream services",
  "recommended_recovery_action": "safe allowlisted recovery action (no arbitrary shell commands)",
  "verification_steps": ["verification step 1", "verification step 2"]
}`;

function readHistory() {
  try {
    if (!fs.existsSync(RCA_HISTORY_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(RCA_HISTORY_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(items) {
  try {
    fs.mkdirSync(path.dirname(RCA_HISTORY_FILE), { recursive: true });
    fs.writeFileSync(RCA_HISTORY_FILE, JSON.stringify(items.slice(0, 60), null, 2));
  } catch {
    // Non-fatal persistence fallback
  }
}

export function getRcaHistory() {
  return readHistory();
}

function extractJson(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Deterministic multi-signal & alert correlation + dependency propagation analysis.
 */
function buildDeterministicCorrelation(payload) {
  const serviceName = scrubSecrets(String(payload.serviceName || 'monolith-commerce-api'));
  const incidentId = scrubSecrets(String(payload.incidentId || `RCA-INC-${Date.now().toString().slice(-4)}`));
  const logs = Array.isArray(payload.logs) ? payload.logs.map((l) => scrubSecrets(String(l))) : [];
  const events = Array.isArray(payload.events) ? payload.events.map((e) => scrubSecrets(String(e))) : [];
  const alerts = Array.isArray(payload.correlatedAlerts) ? payload.correlatedAlerts : [];
  const metrics = payload.metrics || {};
  const deps = Array.isArray(payload.dependencies) ? payload.dependencies.map(String) : [];

  const logEvidence = logs
    .filter((l) => /error|crit|warn|timeout|fail|restart|oom|504|502|429|anomaly|latency/i.test(l))
    .slice(0, 6);
  if (logEvidence.length === 0 && logs.length > 0) {
    logEvidence.push(...logs.slice(0, 3));
  }

  const metricEvidence = [];
  if (metrics.cpuPct !== undefined) metricEvidence.push(`Host/Container CPU Load: ${metrics.cpuPct}%`);
  if (metrics.memoryPct !== undefined) metricEvidence.push(`Memory Pressure: ${metrics.memoryPct}%`);
  if (metrics.latencyMs !== undefined) metricEvidence.push(`Observed Latency: ${metrics.latencyMs}ms`);
  if (metrics.trafficRps !== undefined) metricEvidence.push(`Throughput Rate: ${metrics.trafficRps} req/s`);
  if (metrics.errorRatePct !== undefined) metricEvidence.push(`Error Rate: ${metrics.errorRatePct}%`);
  if (metricEvidence.length === 0) {
    metricEvidence.push('Baseline comparison captured from live host & container telemetry');
  }

  const eventEvidence = events.slice(0, 6);

  // Determine top deterministic hypothesis from correlated signals
  const hasCrash =
    logs.some((l) => /oom|137|restart|crash|panic/i.test(l)) ||
    alerts.some((a) => a.category === 'system_failure');
  const hasLatency =
    Number(metrics.latencyMs ?? 0) > 200 ||
    alerts.some((a) => a.category === 'latency_increase');
  const hasTraffic =
    Number(metrics.trafficRps ?? 0) > 120 ||
    alerts.some((a) => a.category === 'unusual_traffic');

  const potentialCauses = [];
  if (hasCrash) {
    potentialCauses.push({
      title: `Memory exhaustion / container crash loop on ${serviceName}`,
      probability_pct: 89,
      category: 'crash_loop',
      rationale: `Detected crash/restart signals alongside elevated memory pressure (${metrics.memoryPct ?? 'high'}%).`,
    });
  }
  if (hasTraffic) {
    potentialCauses.push({
      title: `Ingress traffic burst saturating ${serviceName} worker pool`,
      probability_pct: hasCrash ? 64 : 86,
      category: 'traffic_surge',
      rationale: `Request throughput (${metrics.trafficRps ?? 'elevated'} rps) exceeded rolling baseline thresholds.`,
    });
  }
  if (hasLatency) {
    potentialCauses.push({
      title: `Downstream dependency / connection pool contention affecting ${deps[0] || 'database/upstream'}`,
      probability_pct: hasCrash ? 58 : 84,
      category: 'dependency_failure',
      rationale: `Tail latency surged to ${metrics.latencyMs ?? 'elevated'}ms with correlated slowdown events.`,
    });
  }
  if (potentialCauses.length === 0) {
    potentialCauses.push({
      title: `Localized resource pressure or configuration drift on ${serviceName}`,
      probability_pct: 74,
      category: 'resource_exhaustion',
      rationale: `Telemetry correlation across ${alerts.length} alert(s) and ${logs.length} log entries indicates localized degradation.`,
    });
  }

  // Always include at least 2 ranked candidate hypotheses for comparison
  if (potentialCauses.length === 1) {
    potentialCauses.push({
      title: `Transient downstream RPC queueing on ${deps[0] || 'commerce-postgres-db'}`,
      probability_pct: 42,
      category: 'network_latency',
      rationale: 'Secondary hypothesis if primary service metrics stabilize without container restart.',
    });
  }

  const primary = potentialCauses[0];
  return {
    serviceName,
    incidentId,
    primary_root_cause: primary.title,
    confidence_pct: primary.probability_pct,
    explanation_narrative: `Correlation of ${alerts.length} alert(s), ${logEvidence.length} log entries, and ${eventEvidence.length} operational event(s) points to "${primary.title}" impacting ${serviceName}${
      deps.length ? ` and downstream dependency ${deps.join(', ')}` : ''
    }.`,
    potential_causes: potentialCauses,
    dependency_impact_summary: deps.length
      ? `Impact originates at ${serviceName} and propagates across dependencies: ${deps.join(' → ')}.`
      : `Isolated to ${serviceName} workload and ingress health probes.`,
    recommended_recovery_action: hasCrash
      ? `Restart allowlisted ${serviceName} workload and inspect container memory limits`
      : hasTraffic
      ? `Scale replicas and enforce ingress rate protection on ${serviceName}`
      : `Inspect downstream connection pool for ${deps[0] || serviceName} and verify HTTP 200 readiness`,
    verification_steps: [
      `Confirm ${serviceName} HTTP health probe returns 200 OK within baseline latency`,
      `Verify correlated anomaly alerts clear and zero new crash/timeout logs appear for 2m`,
    ],
    evidence_breakdown: {
      logs: logEvidence,
      metrics: metricEvidence,
      events: eventEvidence,
    },
  };
}

export async function runIntelligentRca(payload = {}) {
  const det = buildDeterministicCorrelation(payload);
  const apiKey = getAdaptionKey();
  const modelId = payload.model || getConfiguredModelId();

  let aiAnalyzed = false;
  let activeModel = 'correlation-engine-fallback';
  let resultFields = {
    primary_root_cause: det.primary_root_cause,
    confidence_pct: det.confidence_pct,
    explanation_narrative: det.explanation_narrative,
    potential_causes: det.potential_causes,
    dependency_impact_summary: det.dependency_impact_summary,
    recommended_recovery_action: det.recommended_recovery_action,
    verification_steps: det.verification_steps,
  };

  if (apiKey) {
    const promptInput = scrubSecrets(
      [
        `Incident ID: ${det.incidentId}`,
        `Target Service: ${det.serviceName}`,
        `Service Dependencies: ${(payload.dependencies || []).join(' -> ') || 'None specified'}`,
        `Correlated Alerts (${(payload.correlatedAlerts || []).length}):\n${(payload.correlatedAlerts || [])
          .map((a) => `- [${a.category}/${a.severity}] ${a.title} (observed: ${a.observedValue}, baseline: ${a.baselineValue})`)
          .join('\n') || 'None'}`,
        `Metrics:\n${det.evidence_breakdown.metrics.join('\n')}`,
        `Operational Events:\n${det.evidence_breakdown.events.join('\n') || 'None'}`,
        `Relevant Logs:\n${det.evidence_breakdown.logs.join('\n') || 'None'}`,
      ].join('\n\n')
    );

    try {
      const r = await adaptionFetch('/api/v1/responses', {
        method: 'POST',
        body: {
          model: modelId,
          instructions: RCA_SYSTEM_INSTRUCTIONS,
          input: promptInput,
        },
        timeoutMs: 25000,
      });

      if (r.ok) {
        const rawText =
          r.data?.output_text ||
          r.data?.output?.find((o) => o.type === 'message')?.content?.[0]?.text ||
          '';
        const parsed = extractJson(rawText);
        if (parsed && parsed.primary_root_cause) {
          aiAnalyzed = true;
          activeModel = modelId;
          resultFields = {
            primary_root_cause: String(parsed.primary_root_cause),
            confidence_pct: Math.max(20, Math.min(99, Number(parsed.confidence_pct) || det.confidence_pct)),
            explanation_narrative: String(parsed.explanation_narrative || det.explanation_narrative),
            potential_causes: Array.isArray(parsed.potential_causes) && parsed.potential_causes.length > 0
              ? parsed.potential_causes.map((c) => ({
                  title: String(c.title || 'Candidate cause'),
                  probability_pct: Math.max(10, Math.min(99, Number(c.probability_pct) || 50)),
                  category: String(c.category || 'dependency_failure'),
                  rationale: String(c.rationale || 'Identified from correlated telemetry.'),
                }))
              : det.potential_causes,
            dependency_impact_summary: String(
              parsed.dependency_impact_summary || det.dependency_impact_summary
            ),
            recommended_recovery_action: String(
              parsed.recommended_recovery_action || det.recommended_recovery_action
            ),
            verification_steps: Array.isArray(parsed.verification_steps) && parsed.verification_steps.length > 0
              ? parsed.verification_steps.map(String)
              : det.verification_steps,
          };
        }
      }
    } catch {
      // Preserve deterministic fallback cleanly
    }
  }

  const report = {
    rca_id: `RCA-${Date.now()}`,
    incident_id: det.incidentId,
    service_name: det.serviceName,
    created_at: new Date().toISOString(),
    time_label: new Date().toTimeString().slice(0, 8),
    ai_analyzed: aiAnalyzed,
    model_used: activeModel,
    correlated_alert_ids: (payload.correlatedAlerts || []).map((a) => String(a.id)),
    dependencies: Array.isArray(payload.dependencies) ? payload.dependencies.map(String) : [],
    evidence_breakdown: det.evidence_breakdown,
    ...resultFields,
  };

  const history = readHistory();
  history.unshift(report);
  writeHistory(history);

  return { ok: true, report };
}
