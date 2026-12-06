import fs from 'node:fs';
import path from 'node:path';
import { adaptionFetch, getAdaptionKey, scrubSecrets } from './adaption-client.mjs';
import { getConfiguredModelId } from './adaptionService.mjs';

const ALERTS_FILE = path.resolve(process.cwd(), 'artifacts', 'anomaly-alerts.json');

const ANOMALY_SYSTEM_PROMPT = `You are Sentinel AI's real-time Intelligent Anomaly Detection Engine.
Evaluate the incoming infrastructure, traffic, latency, and container telemetry against its rolling baseline.
Respond ONLY with raw JSON matching this exact schema:
{
  "is_anomaly": true | false,
  "category": "unusual_traffic" | "latency_increase" | "system_failure" | "abnormal_behavior",
  "severity": "critical" | "high" | "medium" | "low",
  "title": "concise alert headline",
  "probable_root_cause": "concise grounded explanation referencing observed values vs baseline",
  "confidence_level": "high" | "medium" | "low",
  "supporting_evidence": ["evidence 1", "evidence 2"],
  "recommended_recovery_action": "safe allowlisted recovery step"
}`;

function readAlertsStore() {
  try {
    if (!fs.existsSync(ALERTS_FILE)) return [];
    const data = JSON.parse(fs.readFileSync(ALERTS_FILE, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeAlertsStore(alerts) {
  try {
    fs.mkdirSync(path.dirname(ALERTS_FILE), { recursive: true });
    fs.writeFileSync(ALERTS_FILE, JSON.stringify(alerts.slice(0, 80), null, 2));
  } catch {
    // Non-fatal persistence fallback
  }
}

// Rolling telemetry history for dynamic baseline calculation
const baselineSamples = [];
const MAX_BASELINE_SAMPLES = 40;
let alertsCache = readAlertsStore();

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((sum, v) => sum + v, 0) / arr.length;
}

function stdDev(arr, avg) {
  if (arr.length < 2) return 1;
  const variance = arr.reduce((sum, v) => sum + (v - avg) ** 2, 0) / arr.length;
  return Math.max(1, Math.sqrt(variance));
}

export function getBaselineSummary() {
  if (baselineSamples.length === 0) {
    return {
      sampleCount: 0,
      avgTrafficRps: 42,
      avgLatencyMs: 38,
      avgCpuPct: 20,
      avgMemoryPct: 68,
    };
  }
  return {
    sampleCount: baselineSamples.length,
    avgTrafficRps: Math.round(mean(baselineSamples.map((s) => s.trafficRps))),
    avgLatencyMs: Math.round(mean(baselineSamples.map((s) => s.latencyMs))),
    avgCpuPct: Math.round(mean(baselineSamples.map((s) => s.cpuPct))),
    avgMemoryPct: Math.round(mean(baselineSamples.map((s) => s.memoryPct))),
  };
}

export function getAnomalyAlerts() {
  return {
    alerts: alertsCache,
    baseline: getBaselineSummary(),
    aiConfigured: Boolean(getAdaptionKey()),
    modelId: getConfiguredModelId(),
  };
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
 * Evaluate statistical & rule-based triggers on an incoming telemetry sample.
 */
function detectStatisticalAnomalies(sample, baseline) {
  const findings = [];

  const trafficVals = baselineSamples.map((s) => s.trafficRps);
  const latencyVals = baselineSamples.map((s) => s.latencyMs);
  const cpuVals = baselineSamples.map((s) => s.cpuPct);

  const trafficZ =
    trafficVals.length >= 4
      ? (sample.trafficRps - baseline.avgTrafficRps) / stdDev(trafficVals, baseline.avgTrafficRps)
      : 0;
  const latencyZ =
    latencyVals.length >= 4
      ? (sample.latencyMs - baseline.avgLatencyMs) / stdDev(latencyVals, baseline.avgLatencyMs)
      : 0;
  const cpuZ =
    cpuVals.length >= 4
      ? (sample.cpuPct - baseline.avgCpuPct) / stdDev(cpuVals, baseline.avgCpuPct)
      : 0;

  // 1. System Failure check
  if (
    sample.serviceHealthy === false ||
    sample.restartingContainers.length > 0 ||
    sample.errorRatePct >= 8 ||
    sample.cpuPct >= 90
  ) {
    const failedTargets = [
      ...(sample.restartingContainers.length > 0
        ? [`Restarting container(s): ${sample.restartingContainers.join(', ')}`]
        : []),
      ...(sample.serviceHealthy === false ? [`HTTP target ${sample.service} unreachable`] : []),
      ...(sample.errorRatePct >= 8 ? [`HTTP 5xx/Error rate=${sample.errorRatePct}%`] : []),
      ...(sample.cpuPct >= 90 ? [`Critical CPU saturation ${sample.cpuPct}%`] : []),
    ];
    findings.push({
      category: 'system_failure',
      severity: 'critical',
      score: Math.min(99, 84 + Math.round(sample.errorRatePct * 0.5)),
      zScore: Number(Math.max(3.2, Math.abs(cpuZ)).toFixed(2)),
      title: `System failure detected on ${sample.service}`,
      observed: failedTargets[0] || `Error rate ${sample.errorRatePct}%`,
      baselineText: 'All containers running, HTTP 200 OK, error rate < 1%',
      evidence: failedTargets,
    });
  }

  // 2. Unusual Traffic surge / drop check
  if (
    sample.trafficRps >= Math.max(120, baseline.avgTrafficRps * 2.1) ||
    trafficZ >= 2.6 ||
    (baseline.avgTrafficRps >= 20 && sample.trafficRps <= baseline.avgTrafficRps * 0.15)
  ) {
    const isDrop = sample.trafficRps < baseline.avgTrafficRps;
    findings.push({
      category: 'unusual_traffic',
      severity: sample.trafficRps >= baseline.avgTrafficRps * 3 || isDrop ? 'high' : 'medium',
      score: Math.min(96, Math.max(72, Math.round(62 + Math.abs(trafficZ) * 8))),
      zScore: Number(Math.max(2.6, Math.abs(trafficZ)).toFixed(2)),
      title: isDrop
        ? `Abnormal traffic drop on ${sample.service} (${sample.trafficRps} rps)`
        : `Unusual traffic spike detected on ${sample.service} (${sample.trafficRps} rps)`,
      observed: `${sample.trafficRps} req/s`,
      baselineText: `${baseline.avgTrafficRps} req/s rolling avg`,
      evidence: [
        `Observed throughput ${sample.trafficRps} rps vs rolling baseline ${baseline.avgTrafficRps} rps`,
        `Z-score deviation: ${Math.max(2.6, Math.abs(trafficZ)).toFixed(2)} sigma`,
      ],
    });
  }

  // 3. Latency Increase check
  if (sample.latencyMs >= Math.max(180, baseline.avgLatencyMs * 2.2) || latencyZ >= 2.5) {
    findings.push({
      category: 'latency_increase',
      severity: sample.latencyMs >= 400 ? 'critical' : 'high',
      score: Math.min(97, Math.max(70, Math.round(60 + sample.latencyMs / 15))),
      zScore: Number(Math.max(2.5, Math.abs(latencyZ)).toFixed(2)),
      title: `Tail latency surge on ${sample.service} (${sample.latencyMs}ms)`,
      observed: `${sample.latencyMs}ms`,
      baselineText: `${baseline.avgLatencyMs}ms baseline`,
      evidence: [
        `Latency jumped to ${sample.latencyMs}ms (baseline ${baseline.avgLatencyMs}ms)`,
        `Memory utilization at ${sample.memoryPct}%, CPU at ${sample.cpuPct}%`,
      ],
    });
  }

  // 4. Multi-signal Abnormal Behavior (CPU/Mem/Log anomaly combination)
  const hasAnomalyLogs = /timeout|oom|panic|exhaust|deadlock|refused|anomaly|flood/i.test(
    sample.logs.join(' ')
  );
  if (
    findings.length === 0 &&
    (cpuZ >= 2.3 || sample.cpuPct >= 78 || (sample.memoryPct >= 95 && sample.cpuPct >= 65) || hasAnomalyLogs)
  ) {
    findings.push({
      category: 'abnormal_behavior',
      severity: sample.cpuPct >= 82 || hasAnomalyLogs ? 'high' : 'medium',
      score: Math.min(93, Math.max(68, Math.round(58 + sample.cpuPct * 0.35))),
      zScore: Number(Math.max(2.3, Math.abs(cpuZ)).toFixed(2)),
      title: `Abnormal behavioral drift on ${sample.service}`,
      observed: `CPU ${sample.cpuPct}%, Mem ${sample.memoryPct}%, Latency ${sample.latencyMs}ms`,
      baselineText: `CPU ${baseline.avgCpuPct}%, Mem ${baseline.avgMemoryPct}%`,
      evidence: [
        `Combined resource drift (CPU ${sample.cpuPct}%, Mem ${sample.memoryPct}%)`,
        ...(hasAnomalyLogs ? ['Anomalous pattern matched in incoming log stream'] : []),
      ],
    });
  }

  return findings;
}

async function enrichWithAdaptionAI(sample, finding, baseline, callAi = true) {
  const fallback = {
    probable_root_cause: `${finding.observed} deviates sharply from baseline (${finding.baselineText}). Automated statistical detector flagged ${finding.category.replace('_', ' ')}.`,
    confidence_level: finding.severity === 'critical' ? 'high' : 'medium',
    supporting_evidence: finding.evidence,
    recommended_recovery_action:
      finding.category === 'system_failure'
        ? 'Restart impacted allowlisted container or inspect container logs before rollback'
        : finding.category === 'unusual_traffic'
        ? 'Enable rate-limiting rule and scale service replicas via Capacity Planning'
        : finding.category === 'latency_increase'
        ? 'Inspect slow database/downstream spans and verify connection pool saturation'
        : 'Correlate telemetry window in Adaption Labs AI and queue pre-authorized health check',
    aiAnalyzed: false,
    model: 'statistical-fallback',
  };

  if (!callAi || !getAdaptionKey()) return fallback;

  const modelId = getConfiguredModelId();
  const promptInput = scrubSecrets(
    [
      `Source Service: ${sample.service}`,
      `Candidate Anomaly Category: ${finding.category}`,
      `Observed Metrics: trafficRps=${sample.trafficRps}, latencyMs=${sample.latencyMs}, cpuPct=${sample.cpuPct}%, memoryPct=${sample.memoryPct}%, errorRatePct=${sample.errorRatePct}%, serviceHealthy=${sample.serviceHealthy}`,
      `Rolling Baseline: avgTrafficRps=${baseline.avgTrafficRps}, avgLatencyMs=${baseline.avgLatencyMs}ms, avgCpuPct=${baseline.avgCpuPct}%, avgMemoryPct=${baseline.avgMemoryPct}%`,
      `Restarting/Degraded Containers: ${sample.restartingContainers.join(', ') || 'none'}`,
      `Logs:\n${sample.logs.join('\n') || 'None'}`,
    ].join('\n')
  );

  try {
    const res = await adaptionFetch('/api/v1/responses', {
      method: 'POST',
      body: {
        model: modelId,
        instructions: ANOMALY_SYSTEM_PROMPT,
        input: promptInput,
      },
      timeoutMs: 18000,
    });
    if (!res.ok) return fallback;

    const rawText =
      res.data?.output_text ||
      res.data?.output?.find((o) => o.type === 'message')?.content?.[0]?.text ||
      '';
    const parsed = extractJson(rawText);
    if (!parsed) return fallback;

    return {
      title: parsed.title ? String(parsed.title) : undefined,
      severity: ['critical', 'high', 'medium', 'low'].includes(String(parsed.severity).toLowerCase())
        ? String(parsed.severity).toLowerCase()
        : finding.severity,
      probable_root_cause: String(parsed.probable_root_cause || fallback.probable_root_cause),
      confidence_level: ['high', 'medium', 'low'].includes(String(parsed.confidence_level).toLowerCase())
        ? String(parsed.confidence_level).toLowerCase()
        : 'high',
      supporting_evidence: Array.isArray(parsed.supporting_evidence)
        ? parsed.supporting_evidence.map(String)
        : finding.evidence,
      recommended_recovery_action: String(
        parsed.recommended_recovery_action || fallback.recommended_recovery_action
      ),
      aiAnalyzed: true,
      model: modelId,
    };
  } catch {
    return fallback;
  }
}

/**
 * Analyze an incoming telemetry payload, update rolling baseline (when normal),
 * run Adaption AI enrichment on detected anomalies, and persist generated alerts.
 */
export async function analyzeIncomingData(raw = {}, options = { useAi: true, deduplicateWindowMs: 45000 }) {
  const baseline = getBaselineSummary();
  const sample = {
    service: scrubSecrets(String(raw.service || raw.serviceName || 'monolith-commerce-api')),
    source: scrubSecrets(String(raw.source || 'incoming-stream')),
    trafficRps: Number(raw.trafficRps ?? raw.rps ?? baseline.avgTrafficRps ?? 42),
    latencyMs: Number(raw.latencyMs ?? raw.latency ?? 38),
    cpuPct: Number(raw.cpuPct ?? raw.cpu ?? 18),
    memoryPct: Number(raw.memoryPct ?? raw.memory ?? 68),
    errorRatePct: Number(raw.errorRatePct ?? raw.errorRate ?? 0),
    serviceHealthy: raw.serviceHealthy !== undefined ? Boolean(raw.serviceHealthy) : true,
    restartingContainers: Array.isArray(raw.restartingContainers) ? raw.restartingContainers.map(String) : [],
    logs: Array.isArray(raw.logs)
      ? raw.logs.map(String)
      : raw.logs
      ? [String(raw.logs)]
      : [],
  };

  const findings = detectStatisticalAnomalies(sample, baseline);

  // Only pollute baseline with nominal samples so spikes stay visible against baseline
  if (findings.length === 0) {
    baselineSamples.push({
      trafficRps: sample.trafficRps,
      latencyMs: sample.latencyMs,
      cpuPct: sample.cpuPct,
      memoryPct: sample.memoryPct,
    });
    if (baselineSamples.length > MAX_BASELINE_SAMPLES) baselineSamples.shift();
    return {
      ok: true,
      anomalyDetected: false,
      alertsCreated: [],
      baseline: getBaselineSummary(),
    };
  }

  const nowMs = Date.now();
  const dedupeMs = options.deduplicateWindowMs ?? 45000;
  const created = [];

  for (const finding of findings) {
    const duplicate = alertsCache.find(
      (a) =>
        a.status === 'active' &&
        a.category === finding.category &&
        a.service === sample.service &&
        nowMs - new Date(a.createdAtIso).getTime() < dedupeMs
    );
    if (duplicate) continue;

    const aiSummary = await enrichWithAdaptionAI(sample, finding, baseline, options.useAi !== false);

    const alert = {
      id: `ANOM-${Date.now().toString().slice(-5)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      category: finding.category,
      severity: aiSummary.severity || finding.severity,
      title: aiSummary.title || finding.title,
      service: sample.service,
      source: sample.source,
      anomalyScore: finding.score,
      zScore: finding.zScore,
      observedValue: finding.observed,
      baselineValue: finding.baselineText,
      probableRootCause: aiSummary.probable_root_cause,
      confidenceLevel: aiSummary.confidence_level,
      supportingEvidence: aiSummary.supporting_evidence,
      recommendedAction: aiSummary.recommended_recovery_action,
      aiAnalyzed: aiSummary.aiAnalyzed,
      model: aiSummary.model,
      status: 'active',
      timestamp: new Date().toTimeString().slice(0, 8),
      createdAtIso: new Date().toISOString(),
    };

    alertsCache = [alert, ...alertsCache.slice(0, 79)];
    created.push(alert);
  }

  if (created.length > 0) {
    writeAlertsStore(alertsCache);
  }

  return {
    ok: true,
    anomalyDetected: findings.length > 0,
    alertsCreated: created,
    alerts: alertsCache,
    baseline: getBaselineSummary(),
  };
}

export function updateAlertStatus(alertId, status) {
  let updated = null;
  alertsCache = alertsCache.map((a) => {
    if (a.id !== alertId) return a;
    updated = { ...a, status };
    return updated;
  });
  if (updated) writeAlertsStore(alertsCache);
  return updated;
}
