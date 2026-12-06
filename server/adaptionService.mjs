import fs from 'node:fs';
import path from 'node:path';
import { adaptionFetch, getAdaptionKey, scrubSecrets } from './adaption-client.mjs';

const SYSTEM_INSTRUCTIONS = `You are Sentinel AI, an enterprise SRE Root Cause Analysis, Anomaly Detection, and Safe Remediation assistant.
Analyze the provided infrastructure/Kubernetes telemetry and logs.
Respond ONLY with valid raw JSON (no markdown code fences) matching this exact schema:
{
  "probable_root_cause": "string concise explanation grounded in the provided metrics/logs",
  "confidence_level": "high" | "medium" | "low",
  "supporting_evidence": ["string evidence bullet 1", "string evidence bullet 2"],
  "alternative_causes": ["string alternative hypothesis"],
  "recommended_recovery_action": "string safe allowlisted action (never raw arbitrary shell/kubectl commands)",
  "potential_risks": "string operational risks of taking or skipping the action",
  "required_approval_level": "Incident Commander | Approver" | "Technical Responder" | "Pre-authorized",
  "verification_steps": ["string post-action verification check 1", "string check 2"]
}`;

const ANALYSES_FILE = path.resolve(process.cwd(), 'artifacts', 'ai-analyses.json');

function readStore() {
  try {
    if (!fs.existsSync(ANALYSES_FILE)) return [];
    return JSON.parse(fs.readFileSync(ANALYSES_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeStore(items) {
  fs.mkdirSync(path.dirname(ANALYSES_FILE), { recursive: true });
  fs.writeFileSync(ANALYSES_FILE, JSON.stringify(items.slice(0, 100), null, 2));
}

export function getAnalysesHistory() {
  return readStore();
}

export function getConfiguredModelId() {
  return process.env.ADAPTION_MODEL_ID || 'deepseek-v4-flash';
}

function extractJsonFromText(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try {
        return JSON.parse(cleaned.slice(first, last + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function analyzeIncident(telemetryPayload = {}) {
  const apiKey = getAdaptionKey();
  const modelId = telemetryPayload.model || getConfiguredModelId();

  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: 'ADAPTION_API_KEY is not configured in .env',
      fallback: true,
    };
  }

  const serviceName = scrubSecrets(telemetryPayload.serviceName || telemetryPayload.service || 'unknown-service');
  const incidentId = scrubSecrets(telemetryPayload.incidentId || `AI-${Date.now()}`);
  const metrics = telemetryPayload.metrics || {};
  const logsText = Array.isArray(telemetryPayload.logs)
    ? telemetryPayload.logs.join('\n')
    : String(telemetryPayload.logs || 'No recent logs supplied.');

  const formattedInput = scrubSecrets(
    [
      `Incident ID: ${incidentId}`,
      `Service / Workload: ${serviceName}`,
      `Environment: ${telemetryPayload.environment || 'prod-us-east'}`,
      `Metrics: CPU_LOAD=${metrics.CPU_LOAD ?? metrics.cpu ?? 'N/A'}, MEMORY_LOAD=${metrics.MEMORY_LOAD ?? metrics.memory ?? 'N/A'}, DELAY=${metrics.DELAY ?? metrics.latencyMs ?? 'N/A'}, ERROR_RATE=${metrics.errorRatePct ?? metrics.errorRate ?? 'N/A'}, ERROR_CODES=${metrics.errorCodes ?? 'N/A'}`,
      `Description: ${telemetryPayload.description || 'Evaluate operational health and probable root cause.'}`,
      `Recent Logs:\n${logsText}`,
    ].join('\n')
  );

  let activeModelId = modelId;
  let res = await adaptionFetch('/api/v1/responses', {
    method: 'POST',
    body: {
      model: activeModelId,
      instructions: SYSTEM_INSTRUCTIONS,
      input: formattedInput,
    },
    timeoutMs: 60000,
  });

  // Automatic fast-model fallback if a large reasoning model times out
  if (!res.ok && res.status === 504 && activeModelId !== 'deepseek-v4-flash') {
    activeModelId = 'deepseek-v4-flash';
    res = await adaptionFetch('/api/v1/responses', {
      method: 'POST',
      body: {
        model: activeModelId,
        instructions: SYSTEM_INSTRUCTIONS,
        input: formattedInput,
      },
      timeoutMs: 45000,
    });
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status || 502,
      error: res.error || 'Adaption Responses API failed',
      model: activeModelId,
      fallback: true,
    };
  }

  const rawText =
    res.data?.output_text ||
    res.data?.output?.find((o) => o.type === 'message')?.content?.[0]?.text ||
    '';

  const parsed = extractJsonFromText(rawText);
  const structured = parsed
    ? {
        probable_root_cause: String(parsed.probable_root_cause || 'Unable to isolate root cause from provided evidence.'),
        confidence_level: ['high', 'medium', 'low'].includes(String(parsed.confidence_level).toLowerCase())
          ? String(parsed.confidence_level).toLowerCase()
          : 'medium',
        supporting_evidence: Array.isArray(parsed.supporting_evidence)
          ? parsed.supporting_evidence.map(String)
          : [rawText.slice(0, 240)],
        alternative_causes: Array.isArray(parsed.alternative_causes) ? parsed.alternative_causes.map(String) : [],
        recommended_recovery_action: String(
          parsed.recommended_recovery_action || 'Inspect service logs and run allowlisted health verification.'
        ),
        potential_risks: String(parsed.potential_risks || 'Verify downstream dependencies before applying changes.'),
        required_approval_level: String(parsed.required_approval_level || 'Incident Commander | Approver'),
        verification_steps: Array.isArray(parsed.verification_steps)
          ? parsed.verification_steps.map(String)
          : ['Confirm pod/container health check passes', 'Confirm error rate < 0.5% and p95 latency returns to baseline'],
      }
    : {
        probable_root_cause: rawText.trim() || 'Model returned non-JSON analysis.',
        confidence_level: 'low',
        supporting_evidence: ['Raw model text returned (non-JSON format)'],
        alternative_causes: [],
        recommended_recovery_action: 'Review raw model output and verify telemetry manually.',
        potential_risks: 'Unstructured model output; human review required.',
        required_approval_level: 'Incident Commander | Approver',
        verification_steps: ['Manual SRE verification required'],
      };

  const record = {
    analysis_id: `ANA-${Date.now()}`,
    incident_id: incidentId,
    service_name: serviceName,
    model_used: activeModelId,
    created_at: new Date().toISOString(),
    approval_status: 'pending',
    approved_by: null,
    approved_at: null,
    ...structured,
  };

  const store = readStore();
  store.unshift(record);
  writeStore(store);

  return { ok: true, status: 200, analysis: record };
}

export function approveAnalysisRemediation({ analysisId, incidentId, action, approverRole, approverName, reason }) {
  const store = readStore();
  const idx = store.findIndex((a) => a.analysis_id === analysisId || (incidentId && a.incident_id === incidentId));
  const now = new Date().toISOString();

  if (idx !== -1) {
    store[idx] = {
      ...store[idx],
      approval_status: 'approved',
      approved_by: `${approverName || approverRole} (${approverRole})`,
      approved_at: now,
      approval_reason: reason || 'Approved via Sentinel AI Human-in-the-Loop Gate',
      approved_action: action || store[idx].recommended_recovery_action,
    };
    writeStore(store);
    return { ok: true, analysis: store[idx] };
  }

  // Record standalone approval audit entry even if analysis was from earlier session
  const record = {
    analysis_id: analysisId || `ANA-${Date.now()}`,
    incident_id: incidentId || 'MANUAL',
    recommended_recovery_action: action || 'Allowlisted remediation',
    approval_status: 'approved',
    approved_by: `${approverName || approverRole} (${approverRole})`,
    approved_at: now,
    approval_reason: reason || 'Approved via Sentinel AI Human-in-the-Loop Gate',
  };
  store.unshift(record);
  writeStore(store);
  return { ok: true, analysis: record };
}
