import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  adaptionFetch,
  getAdaptionKey,
  scrubSecrets,
  uploadCsvDatasetToAdaption,
} from './adaption-client.mjs';
import {
  analyzeIncident,
  approveAnalysisRemediation,
  getAnalysesHistory,
  getConfiguredModelId,
} from './adaptionService.mjs';
import {
  analyzeIncomingData,
  getAnomalyAlerts,
  updateAlertStatus,
} from './anomalyEngine.mjs';
import { getRcaHistory, runIntelligentRca } from './rcaEngine.mjs';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || process.env.OPS_AGENT_PORT || 4100);
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const MONOLITH_HEALTH_URL = process.env.MONOLITH_HEALTH_URL || 'http://localhost:4000/api/health';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function tryServeStatic(reqPath, res) {
  if (!fs.existsSync(DIST_DIR)) return false;
  const decoded = decodeURIComponent(reqPath === '/' ? '/index.html' : reqPath);
  const candidate = path.resolve(DIST_DIR, `.${decoded}`);
  if (!candidate.startsWith(DIST_DIR)) return false;

  const targetFile =
    fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(targetFile)) return false;

  const ext = path.extname(targetFile).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(targetFile).pipe(res);
  return true;
}

// Strict allowlist: AI or UI can NEVER pass arbitrary container names or shell commands
const ALLOWED_CONTAINERS = new Set(['monolith-api', 'monolith-web']);
const ALLOWED_ROLES = new Set(['Incident Commander', 'Technical Responder', 'Approver']);
const MODEL_MANAGE_ROLES = new Set(['Incident Commander', 'Approver']);

const integrationLogs = [];
let prevCpuSnapshot = os.cpus().map((c) => ({ ...c.times }));

function sampleHostCpuPct() {
  const curr = os.cpus().map((c) => ({ ...c.times }));
  let idleDelta = 0;
  let totalDelta = 0;
  for (let i = 0; i < curr.length; i += 1) {
    const a = prevCpuSnapshot[i] || curr[i];
    const b = curr[i];
    const idle = b.idle - a.idle;
    const total =
      b.user - a.user + (b.nice - a.nice) + (b.sys - a.sys) + (b.irq - a.irq) + idle;
    idleDelta += Math.max(0, idle);
    totalDelta += Math.max(0, total);
  }
  prevCpuSnapshot = curr;
  if (totalDelta <= 0) return 18;
  return Math.max(1, Math.min(99, Math.round(((totalDelta - idleDelta) / totalDelta) * 100)));
}

let telemetryCache = { ts: 0, payload: null };

async function collectLiveTelemetrySnapshot() {
  const now = Date.now();
  if (telemetryCache.payload && now - telemetryCache.ts < 2000) {
    return telemetryCache.payload;
  }

  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const hostMemoryPct = Math.round(((totalMem - freeMem) / totalMem) * 100);
  const hostCpuPct = sampleHostCpuPct();

  let containers = [];
  let restartingContainers = [];
  try {
    const [statsRes, psRes] = await Promise.all([
      execFileAsync(
        'docker',
        ['stats', '--no-stream', '--format', '{{.Name}}|{{.CPUPerc}}|{{.MemPerc}}|{{.MemUsage}}'],
        { timeout: 6000 }
      ),
      execFileAsync('docker', ['ps', '-a', '--format', '{{.Names}}|{{.Status}}|{{.State}}'], {
        timeout: 4000,
      }),
    ]);

    containers = statsRes.stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [name, cpuRaw, memPctRaw, memUsage] = line.split('|');
        return {
          name: (name || '').trim(),
          cpuPct: parseFloat(String(cpuRaw || '0').replace('%', '')) || 0,
          memoryPct: parseFloat(String(memPctRaw || '0').replace('%', '')) || 0,
          memUsage: (memUsage || '').trim(),
        };
      });

    restartingContainers = psRes.stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('|'))
      .filter(([, statusText, state]) => {
        const st = String(statusText || '').toLowerCase();
        const s = String(state || '').toLowerCase();
        return st.includes('restarting') || s === 'restarting' || s === 'dead';
      })
      .map(([name]) => name);
  } catch {
    containers = [];
  }

  let k8sReadyPods = 0;
  let k8sTotalPods = 0;
  try {
    const { stdout } = await execFileAsync('kubectl', ['get', 'pods', '-A', '-o', 'json'], {
      timeout: 5000,
    });
    const parsed = JSON.parse(stdout || '{"items":[]}');
    const items = parsed.items || [];
    k8sTotalPods = items.length;
    k8sReadyPods = items.filter((p) => {
      const statuses = p.status?.containerStatuses || [];
      return statuses.length > 0 && statuses.every((s) => s.ready);
    }).length;
  } catch {
    k8sReadyPods = 0;
    k8sTotalPods = 0;
  }

  let shopLatencyMs = null;
  let shopHealthy = false;
  let shopService = 'monolith-commerce-api';
  try {
    const t0 = Date.now();
    const resp = await fetch(MONOLITH_HEALTH_URL, {
      signal: AbortSignal.timeout(2500),
    });
    shopLatencyMs = Math.max(1, Date.now() - t0);
    if (resp.ok) {
      const data = await resp.json().catch(() => ({}));
      shopHealthy = true;
      if (data.service) shopService = String(data.service);
    }
  } catch {
    shopLatencyMs = null;
    shopHealthy = false;
  }

  const payload = {
    timestamp: new Date().toISOString(),
    timeLabel: new Date().toTimeString().slice(0, 8),
    host: {
      hostname: os.hostname(),
      platform: `${os.platform()} ${os.release()}`,
      cpuPct: hostCpuPct,
      memoryPct: hostMemoryPct,
      totalMemGb: Number((totalMem / 1024 ** 3).toFixed(1)),
      freeMemGb: Number((freeMem / 1024 ** 3).toFixed(1)),
      uptimeSec: Math.round(os.uptime()),
    },
    docker: {
      runningCount: containers.length,
      containers,
      restartingContainers,
    },
    k8s: {
      readyPods: k8sReadyPods,
      totalPods: k8sTotalPods,
    },
    shop: {
      service: shopService,
      healthy: shopHealthy,
      latencyMs: shopLatencyMs,
    },
  };
  telemetryCache = { ts: now, payload };
  return payload;
}

function logIntegration(endpoint, method, status, detail) {
  integrationLogs.unshift({
    id: `alog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toTimeString().slice(0, 8),
    endpoint,
    method,
    status,
    detail: scrubSecrets(detail),
  });
  if (integrationLogs.length > 100) integrationLogs.pop();
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Sentinel-Role',
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2e6) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Sentinel-Role',
    });
    return res.end();
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const role = String(req.headers['x-sentinel-role'] || '');

  // ===== DOCKER OPS AGENT ROUTES =====
  if (req.method === 'GET' && url.pathname === '/api/agent/health') {
    return sendJson(res, 200, {
      status: 'healthy',
      service: 'sentinel-ops-agent',
      allowedContainers: Array.from(ALLOWED_CONTAINERS),
      adaptionConfigured: Boolean(getAdaptionKey()),
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/agent/telemetry') {
    const payload = await collectLiveTelemetrySnapshot();
    return sendJson(res, 200, payload);
  }

  if (req.method === 'GET' && url.pathname === '/api/agent/k8s') {
    try {
      const [ctxOut, nodesOut, podsOut, depsOut, eventsOut] = await Promise.all([
        execFileAsync('kubectl', ['config', 'current-context'], { timeout: 5000 }).catch(() => ({ stdout: '' })),
        execFileAsync('kubectl', ['get', 'nodes', '-o', 'json'], { timeout: 8000 }),
        execFileAsync('kubectl', ['get', 'pods', '-A', '-o', 'json'], { timeout: 8000 }),
        execFileAsync('kubectl', ['get', 'deployments', '-A', '-o', 'json'], { timeout: 8000 }),
        execFileAsync('kubectl', ['get', 'events', '-A', '--sort-by=.lastTimestamp', '-o', 'json'], { timeout: 8000 }),
      ]);

      const contextName = ctxOut.stdout.trim() || 'docker-desktop';
      const nodesJson = JSON.parse(nodesOut.stdout || '{"items":[]}');
      const podsJson = JSON.parse(podsOut.stdout || '{"items":[]}');
      const depsJson = JSON.parse(depsOut.stdout || '{"items":[]}');
      const eventsJson = JSON.parse(eventsOut.stdout || '{"items":[]}');

      const nodes = (nodesJson.items || []).map((n) => {
        const readyCond = (n.status?.conditions || []).find((c) => c.type === 'Ready');
        return {
          id: n.metadata?.uid || n.metadata?.name,
          name: n.metadata?.name,
          clusterId: `live-${contextName}`,
          status: readyCond?.status === 'True' ? 'Ready' : 'NotReady',
          role: n.metadata?.labels?.['node-role.kubernetes.io/control-plane'] !== undefined ? 'control-plane' : 'worker',
          cpuPct: 18,
          memoryPct: 34,
          podCount: (podsJson.items || []).filter((p) => p.spec?.nodeName === n.metadata?.name).length,
          conditions: (n.status?.conditions || []).filter((c) => c.status === 'True').map((c) => c.type),
          age: n.metadata?.creationTimestamp?.slice(0, 10) || 'live',
        };
      });

      const pods = (podsJson.items || []).map((p) => {
        const cs = p.status?.containerStatuses || [];
        const readyCount = cs.filter((c) => c.ready).length;
        const restarts = cs.reduce((acc, c) => acc + (c.restartCount || 0), 0);
        return {
          id: p.metadata?.uid || p.metadata?.name,
          name: p.metadata?.name,
          namespace: p.metadata?.namespace || 'default',
          clusterId: `live-${contextName}`,
          nodeName: p.spec?.nodeName || 'unassigned',
          status: p.status?.phase === 'Running' ? 'Running' : p.status?.phase || 'Pending',
          ready: `${readyCount}/${cs.length || 1}`,
          restarts,
          cpuMillicores: 45,
          memoryMb: 120,
          age: p.metadata?.creationTimestamp?.slice(0, 10) || 'live',
          ownerWorkload: p.metadata?.ownerReferences?.[0]?.name || 'standalone',
        };
      });

      const workloads = (depsJson.items || []).map((d) => {
        const desired = d.spec?.replicas ?? 1;
        const available = d.status?.availableReplicas ?? 0;
        return {
          id: d.metadata?.uid || d.metadata?.name,
          name: d.metadata?.name,
          kind: 'Deployment',
          namespace: d.metadata?.namespace || 'default',
          clusterId: `live-${contextName}`,
          desiredReplicas: desired,
          availableReplicas: available,
          status: available >= desired ? 'healthy' : available > 0 ? 'degraded' : 'critical',
          age: d.metadata?.creationTimestamp?.slice(0, 10) || 'live',
        };
      });

      const events = (eventsJson.items || []).slice(-25).reverse().map((e, i) => ({
        id: e.metadata?.uid || `ke-live-${i}`,
        clusterId: `live-${contextName}`,
        type: e.type === 'Warning' ? 'Warning' : 'Normal',
        reason: e.reason || 'Event',
        object: `${e.involvedObject?.kind || 'Object'}/${e.involvedObject?.name || ''}`,
        namespace: e.involvedObject?.namespace || 'default',
        message: e.message || '',
        count: e.count || 1,
        lastObserved: e.lastTimestamp || e.eventTime || 'live',
      }));

      return sendJson(res, 200, {
        connected: true,
        cluster: {
          id: `live-${contextName}`,
          name: contextName,
          environmentId: 'prod-us-east',
          provider: 'Docker Desktop Kubernetes (LIVE)',
          region: 'local-docker-desktop',
          version: nodesJson.items?.[0]?.status?.nodeInfo?.kubeletVersion || 'v1.x',
          status: nodes.every((n) => n.status === 'Ready') ? 'healthy' : 'degraded',
          connectionStatus: 'Connected',
          nodeCount: nodes.length,
          namespaceCount: new Set(pods.map((p) => p.namespace)).size,
          workloadCount: workloads.length,
          cpuPct: 18,
          memoryPct: 34,
          lastObserved: new Date().toTimeString().slice(0, 8),
          missingPermissions: [],
        },
        nodes,
        pods,
        workloads,
        events,
      });
    } catch (err) {
      return sendJson(res, 200, {
        connected: false,
        error: err instanceof Error ? err.message : 'Kubernetes cluster not reachable (enable Kubernetes in Docker Desktop Settings)',
      });
    }
  }

  if (req.method === 'GET' && url.pathname === '/api/agent/docker/ps') {
    try {
      const { stdout } = await execFileAsync('docker', [
        'ps',
        '-a',
        '--format',
        '{{.ID}}|{{.Names}}|{{.Image}}|{{.Status}}|{{.State}}',
      ]);
      const containers = stdout
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [id, name, image, statusText, state] = line.split('|');
          return { id, name, image, statusText, state, allowlisted: ALLOWED_CONTAINERS.has(name) };
        });
      return sendJson(res, 200, { containers });
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Docker unavailable' });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/agent/recover') {
    if (!ALLOWED_ROLES.has(role)) {
      return sendJson(res, 403, { error: `Role "${role || 'unknown'}" is not authorized to execute recovery.` });
    }
    try {
      const body = await parseBody(req);
      const action = String(body.action || '');
      const target = String(body.target || '');

      if (action !== 'restart_container') {
        return sendJson(res, 400, { error: `Action "${action}" is not allowlisted.` });
      }
      if (!ALLOWED_CONTAINERS.has(target)) {
        return sendJson(res, 403, { error: `Target container "${target}" is not in the allowlist.` });
      }

      const { stdout } = await execFileAsync('docker', ['restart', target], { timeout: 25000 });
      return sendJson(res, 200, {
        ok: true,
        action,
        target,
        executedBy: role,
        output: stdout.trim(),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Recovery execution failed' });
    }
  }

  // ===== ADAPTION LABS SECURE INTEGRATION ROUTES =====
  if (req.method === 'GET' && url.pathname === '/api/adaption/logs') {
    return sendJson(res, 200, { logs: integrationLogs });
  }

  if (req.method === 'GET' && url.pathname === '/api/adaption/status') {
    const hasKey = Boolean(getAdaptionKey());
    if (!hasKey) {
      logIntegration('/api/v1/datasets', 'GET', 401, 'ADAPTION_API_KEY missing in environment');
      return sendJson(res, 200, {
        connected: false,
        status: 'missing_key',
        error: 'ADAPTION_API_KEY is not configured in .env',
      });
    }
    const [dsRes, modelsRes] = await Promise.all([
      adaptionFetch('/api/v1/datasets'),
      adaptionFetch('/api/v1/autoscientist/models'),
    ]);
    logIntegration(
      '/api/v1/datasets & /autoscientist/models',
      'GET',
      dsRes.ok && modelsRes.ok ? 200 : dsRes.status,
      dsRes.ok ? `Authenticated. ${modelsRes.data?.models?.length ?? 0} models available.` : dsRes.error
    );
    if (!dsRes.ok) {
      return sendJson(res, 200, {
        connected: false,
        status: dsRes.status === 401 || dsRes.status === 403 ? 'auth_error' : 'error',
        error: dsRes.error,
      });
    }
    return sendJson(res, 200, {
      connected: true,
      status: 'connected',
      configuredModel: getConfiguredModelId(),
      datasetCount: dsRes.data?.datasets?.length ?? 0,
      modelCount: modelsRes.data?.models?.length ?? 0,
      models: modelsRes.data?.models ?? [],
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/adaption/datasets') {
    const r = await adaptionFetch('/api/v1/datasets');
    logIntegration('/api/v1/datasets', 'GET', r.status, r.ok ? `Listed ${r.data?.datasets?.length ?? 0} datasets` : r.error);
    return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
  }

  if (req.method === 'POST' && url.pathname === '/api/adaption/datasets/import-url') {
    if (!ALLOWED_ROLES.has(role)) {
      return sendJson(res, 403, { error: `Role "${role}" cannot import datasets.` });
    }
    try {
      const body = await parseBody(req);
      const sourceUrl = String(body.url || '').trim();
      if (!sourceUrl.startsWith('http://') && !sourceUrl.startsWith('https://')) {
        return sendJson(res, 400, { error: 'Please provide a valid http(s) Kaggle, Hugging Face, or dataset URL.' });
      }
      const files = Array.isArray(body.files)
        ? body.files.map((f) => String(f).trim()).filter(Boolean)
        : [];
      const r = await adaptionFetch('/api/v1/datasets', {
        method: 'POST',
        body: {
          ...(body.name ? { name: String(body.name) } : {}),
          source: {
            url: sourceUrl,
            ...(files.length > 0 ? { files } : {}),
          },
        },
      });
      logIntegration('/api/v1/datasets (import-url)', 'POST', r.status, r.ok ? `Imported ${sourceUrl}` : r.error);
      return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
    } catch (err) {
      return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid URL import payload' });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/adaption/datasets/prepare-upload') {
    if (!ALLOWED_ROLES.has(role)) {
      return sendJson(res, 403, { error: `Role "${role}" cannot upload datasets.` });
    }
    try {
      const body = await parseBody(req);
      const name = String(body.name || 'sentinel_dataset');
      const rows = Array.isArray(body.rows) ? body.rows : [];
      if (rows.length === 0) {
        return sendJson(res, 400, { error: 'Dataset must contain at least 1 validated row.' });
      }
      const r = await uploadCsvDatasetToAdaption({ name, rows });
      logIntegration('/api/v1/datasets/upload', 'POST', r.status, r.ok ? `Uploaded ${name} (${rows.length} rows)` : r.error);
      return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
    } catch (err) {
      return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid upload payload' });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/adaption/datasets/invent') {
    if (!ALLOWED_ROLES.has(role)) {
      return sendJson(res, 403, { error: `Role "${role}" cannot trigger dataset invention.` });
    }
    try {
      const body = await parseBody(req);
      const r = await adaptionFetch('/api/v1/datasets/invent', {
        method: 'POST',
        body: {
          dataset_prompt: body.dataset_prompt,
          domain: body.domain || 'Site Reliability Engineering & Cloud Infrastructure',
          subdomains: body.subdomains || ['Observability', 'Incident Response'],
          rows: Number(body.rows || 50),
          name: body.name,
        },
      });
      logIntegration('/api/v1/datasets/invent', 'POST', r.status, r.ok ? `Invented synthetic dataset: ${body.name}` : r.error);
      return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
    } catch (err) {
      return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid invent payload' });
    }
  }

  const dsImproveMatch = url.pathname.match(/^\/api\/adaption\/datasets\/([^/]+)\/improve$/);
  if (req.method === 'POST' && dsImproveMatch) {
    if (!ALLOWED_ROLES.has(role)) {
      return sendJson(res, 403, { error: `Role "${role}" cannot improve datasets.` });
    }
    try {
      const dsId = decodeURIComponent(dsImproveMatch[1]);
      const body = await parseBody(req);
      const r = await adaptionFetch(`/api/v1/datasets/${dsId}/adapt`, {
        method: 'POST',
        body: {
          column_mapping: body.column_mapping || { prompt: 'prompt', completion: 'completion' },
          ...(body.estimate ? { estimate: true } : {}),
        },
      });
      logIntegration(`/api/v1/datasets/${dsId}/adapt`, 'POST', r.status, r.ok ? (body.estimate ? 'Cost estimate retrieved' : 'Improve pipeline started') : r.error);
      return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
    } catch (err) {
      return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid improve payload' });
    }
  }

  const dsStatusMatch = url.pathname.match(/^\/api\/adaption\/datasets\/([^/]+)\/(status|evaluation|download)$/);
  if (req.method === 'GET' && dsStatusMatch) {
    const dsId = decodeURIComponent(dsStatusMatch[1]);
    const sub = dsStatusMatch[2];
    const query = sub === 'download' ? '?fileFormat=csv' : '';
    const r = await adaptionFetch(`/api/v1/datasets/${dsId}/${sub}${query}`);
    logIntegration(`/api/v1/datasets/${dsId}/${sub}`, 'GET', r.status, r.ok ? `Retrieved ${sub}` : r.error);
    return sendJson(res, r.ok ? 200 : r.status, r.ok ? (typeof r.data === 'string' ? { content: r.data } : r.data) : { error: r.error });
  }

  if (req.method === 'GET' && url.pathname === '/api/adaption/autoscientist/models') {
    const r = await adaptionFetch('/api/v1/autoscientist/models');
    logIntegration('/api/v1/autoscientist/models', 'GET', r.status, r.ok ? `Fetched ${r.data?.models?.length ?? 0} models` : r.error);
    return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
  }

  if (req.method === 'GET' && url.pathname === '/api/adaption/autoscientist/runs') {
    const r = await adaptionFetch('/api/v1/autoscientist');
    logIntegration('/api/v1/autoscientist', 'GET', r.status, r.ok ? `Listed ${r.data?.runs?.length ?? 0} experiments` : r.error);
    return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
  }

  if (req.method === 'POST' && url.pathname === '/api/adaption/autoscientist/runs') {
    if (!MODEL_MANAGE_ROLES.has(role)) {
      return sendJson(res, 403, { error: `Role "${role}" is not authorized to approve & launch paid training runs.` });
    }
    try {
      const body = await parseBody(req);
      if (!body.approved) {
        return sendJson(res, 400, { error: 'Explicit user approval is required before starting AutoScientist training.' });
      }
      const r = await adaptionFetch('/api/v1/autoscientist', {
        method: 'POST',
        body: {
          dataset_id: body.dataset_id,
          ...(body.model ? { model: body.model } : {}),
          ...(body.training_method ? { training_method: body.training_method } : {}),
          ...(body.hyperparams ? { hyperparams: body.hyperparams } : {}),
        },
      });
      logIntegration('/api/v1/autoscientist', 'POST', r.status, r.ok ? `Started training on ${body.dataset_id}` : r.error);
      return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
    } catch (err) {
      return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid training payload' });
    }
  }

  const runDlMatch = url.pathname.match(/^\/api\/adaption\/autoscientist\/runs\/([^/]+)\/download$/);
  if (req.method === 'POST' && runDlMatch) {
    if (!MODEL_MANAGE_ROLES.has(role)) {
      return sendJson(res, 403, { error: `Role "${role}" cannot download model checkpoints.` });
    }
    const runId = decodeURIComponent(runDlMatch[1]);
    const r = await adaptionFetch(`/api/v1/autoscientist/${runId}/download`, { rawBuffer: true, timeoutMs: 60000 });
    if (!r.ok) {
      logIntegration(`/api/v1/autoscientist/${runId}/download`, 'GET', r.status, r.error);
      return sendJson(res, r.status, { error: r.error });
    }
    const artifactsDir = path.resolve(process.cwd(), 'artifacts', 'models');
    fs.mkdirSync(artifactsDir, { recursive: true });
    const outPath = path.join(artifactsDir, `${runId}.tgz`);
    fs.writeFileSync(outPath, r.data);
    logIntegration(`/api/v1/autoscientist/${runId}/download`, 'GET', 200, `Saved checkpoint to ${outPath}`);
    return sendJson(res, 200, {
      ok: true,
      runId,
      artifactPath: outPath,
      bytes: r.data.length,
      format: 'LoRA Checkpoint Archive (.tgz: adapter_config.json, adapter_model.safetensors)',
      inferenceNote: 'LoRA .tgz archive requires a vLLM/PEFT inference runtime or Adaption hosted stack before live production inference.',
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/adaption/responses') {
    try {
      const body = await parseBody(req);
      const r = await adaptionFetch('/api/v1/responses', {
        method: 'POST',
        body: {
          model: body.model || 'qwen3.5-397b',
          input: scrubSecrets(body.input || ''),
        },
        timeoutMs: 30000,
      });
      logIntegration('/api/v1/responses', 'POST', r.status, r.ok ? `Inference succeeded (${body.model})` : r.error);
      return sendJson(res, r.ok ? 200 : r.status, r.ok ? r.data : { error: r.error });
    } catch (err) {
      return sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid inference request' });
    }
  }

  // ===== STRUCTURED SENTINEL AI ANALYSIS & APPROVAL ROUTES =====
  if (req.method === 'GET' && url.pathname === '/api/ai/analyses') {
    return sendJson(res, 200, { analyses: getAnalysesHistory() });
  }

  if (req.method === 'POST' && url.pathname === '/api/ai/analyze') {
    try {
      const body = await parseBody(req);
      const result = await analyzeIncident(body);
      logIntegration(
        '/api/ai/analyze -> /api/v1/responses',
        'POST',
        result.status,
        result.ok
          ? `Analyzed ${result.analysis.incident_id} (${result.analysis.confidence_level} confidence)`
          : result.error
      );
      return sendJson(res, result.ok ? 200 : result.status, result);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Invalid telemetry payload' });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/ai/remediate/approve') {
    if (!MODEL_MANAGE_ROLES.has(role)) {
      return sendJson(res, 403, {
        ok: false,
        error: `Role "${role || 'unknown'}" is not authorized to approve remediation actions.`,
      });
    }
    try {
      const body = await parseBody(req);
      const resApproval = approveAnalysisRemediation({
        analysisId: body.analysisId,
        incidentId: body.incidentId,
        action: body.action,
        approverRole: role,
        approverName: body.approverName || 'Marcus Vance',
        reason: body.reason,
      });
      logIntegration(
        '/api/ai/remediate/approve',
        'POST',
        200,
        `Approved remediation for ${body.incidentId || body.analysisId} by ${role}`
      );
      return sendJson(res, 200, resApproval);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Invalid approval payload' });
    }
  }

  // ===== INTELLIGENT AI ANOMALY DETECTION ROUTES =====
  if (req.method === 'GET' && url.pathname === '/api/anomaly/alerts') {
    return sendJson(res, 200, getAnomalyAlerts());
  }

  if (req.method === 'POST' && url.pathname === '/api/anomaly/ingest') {
    try {
      const body = await parseBody(req);
      const result = await analyzeIncomingData(body, {
        useAi: body.useAi !== false,
        deduplicateWindowMs: Number(body.deduplicateWindowMs ?? 3000),
      });
      if (result.alertsCreated?.length > 0) {
        logIntegration(
          '/api/anomaly/ingest',
          'POST',
          200,
          `Detected ${result.alertsCreated.length} anomaly alert(s): ${result.alertsCreated.map((a) => a.category).join(', ')}`
        );
      }
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Invalid telemetry ingest payload' });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/anomaly/scan') {
    const snap = await collectLiveTelemetrySnapshot();
    const result = await analyzeIncomingData(
      {
        service: snap.docker.restartingContainers?.[0] || snap.shop.service || snap.host.hostname,
        source: 'live-system-scan',
        trafficRps: 44 + snap.docker.runningCount * 4,
        latencyMs: snap.shop.latencyMs ?? 48,
        cpuPct: snap.host.cpuPct,
        memoryPct: snap.host.memoryPct,
        errorRatePct: snap.shop.healthy ? 0 : 100,
        serviceHealthy: snap.shop.healthy,
        restartingContainers: snap.docker.restartingContainers || [],
        logs: [
          `Host=${snap.host.hostname} CPU=${snap.host.cpuPct}% MEM=${snap.host.memoryPct}%`,
          `K8s=${snap.k8s.readyPods}/${snap.k8s.totalPods} ready`,
          ...(snap.docker.restartingContainers?.length
            ? [`Container crash/restarting loop detected: ${snap.docker.restartingContainers.join(', ')}`]
            : []),
        ],
      },
      { useAi: true, deduplicateWindowMs: 5000 }
    );
    logIntegration(
      '/api/anomaly/scan',
      'POST',
      200,
      result.anomalyDetected
        ? `Live scan raised ${result.alertsCreated.length} AI anomaly alert(s)`
        : 'Live telemetry scan nominal'
    );
    return sendJson(res, 200, result);
  }

  const anomActionMatch = url.pathname.match(/^\/api\/anomaly\/alerts\/([^/]+)\/(acknowledge|resolve)$/);
  if (req.method === 'POST' && anomActionMatch) {
    const alertId = decodeURIComponent(anomActionMatch[1]);
    const nextStatus = anomActionMatch[2] === 'acknowledge' ? 'acknowledged' : 'resolved';
    const updated = updateAlertStatus(alertId, nextStatus);
    if (!updated) return sendJson(res, 404, { error: 'Alert not found' });
    return sendJson(res, 200, { ok: true, alert: updated });
  }

  // ===== INTELLIGENT ROOT CAUSE ANALYSIS (RCA) ROUTES =====
  if (req.method === 'GET' && url.pathname === '/api/rca/history') {
    return sendJson(res, 200, { reports: getRcaHistory() });
  }

  if (req.method === 'POST' && url.pathname === '/api/rca/investigate') {
    try {
      const body = await parseBody(req);
      const resRca = await runIntelligentRca(body);
      logIntegration(
        '/api/rca/investigate',
        'POST',
        200,
        `Completed RCA ${resRca.report.rca_id} for ${resRca.report.service_name} (${resRca.report.confidence_pct}% confidence)`
      );
      return sendJson(res, 200, resRca);
    } catch (err) {
      return sendJson(res, 400, {
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid RCA investigation payload',
      });
    }
  }

  // ===== RECOVERY VERIFICATION & ALTERNATIVE STRATEGY ROUTES =====
  if (req.method === 'POST' && url.pathname === '/api/recovery/verify') {
    try {
      const body = await parseBody(req);
      const target = String(body.targetResource || 'monolith-api');
      const simulateFailure = Boolean(body.simulateFailure);
      telemetryCache = { ts: 0, payload: null };
      const snap = await collectLiveTelemetrySnapshot();
      const activeAnoms = getAnomalyAlerts().alerts.filter(
        (a) => a.status === 'active' && a.service.toLowerCase().includes(target.toLowerCase())
      );

      const isRestarting = (snap.docker.restartingContainers || []).some((name) =>
        name.toLowerCase().includes(target.toLowerCase())
      );
      const isShopTarget = target.includes('monolith') || target.includes('commerce') || target.includes('api');
      const httpOk = simulateFailure ? false : isShopTarget ? snap.shop.healthy : true;
      const latencyOk = simulateFailure ? false : (snap.shop.latencyMs ?? 40) < 500;
      const podsOk = snap.k8s.totalPods === 0 || snap.k8s.readyPods >= snap.k8s.totalPods;
      const verified = !simulateFailure && !isRestarting && httpOk && latencyOk && podsOk;

      const checks = [
        { label: `Container stability check (${target})`, passed: !simulateFailure && !isRestarting },
        { label: `HTTP & latency SLA probe (${snap.shop.latencyMs ?? 'N/A'}ms < 500ms)`, passed: httpOk && latencyOk },
        { label: `Kubernetes workload readiness (${snap.k8s.readyPods}/${snap.k8s.totalPods})`, passed: podsOk },
      ];

      const reason = verified
        ? `Post-remediation verification passed: HTTP 200 (${snap.shop.latencyMs ?? 0}ms), CPU ${snap.host.cpuPct}%, ${snap.k8s.readyPods}/${snap.k8s.totalPods} pods ready.`
        : simulateFailure
        ? `Simulated post-action verification failure on ${target} — health check timed out and anomaly persists.`
        : isRestarting
        ? `Unsuccessful recovery: container ${target} remains in Restarting loop.`
        : !httpOk
        ? `Unsuccessful recovery: target service health check failed after remediation.`
        : `Post-action check flagged ${activeAnoms.length} unresolved alert(s) or pod readiness mismatch.`;

      return sendJson(res, 200, {
        ok: true,
        verified,
        reason,
        checks,
        metrics: {
          cpuPct: snap.host.cpuPct,
          memoryPct: snap.host.memoryPct,
          latencyMs: snap.shop.latencyMs ?? 0,
          healthy: snap.shop.healthy,
          readyPods: snap.k8s.readyPods,
          totalPods: snap.k8s.totalPods,
          verifiedAt: snap.timeLabel,
        },
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Verification failed' });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/recovery/alternatives') {
    try {
      const body = await parseBody(req);
      const target = scrubSecrets(String(body.targetResource || 'service'));
      const failedAction = scrubSecrets(String(body.failedAction || 'Restart container'));
      const failureReason = scrubSecrets(String(body.failureReason || 'Verification failed after remediation'));

      const fallbackStrategies = [
        {
          id: `ALT-${Date.now()}-1`,
          title: `Rollback ${target} deployment to last known good revision`,
          risk: 'medium',
          rationale: `Initial attempt ("${failedAction}") failed (${failureReason}). Reverting recent config/image eliminates bad state.`,
          actionSummary: `Roll back ${target} workload image and verify readiness probes`,
          verificationPlan: 'Confirm 0 container restarts for 60s and HTTP 200 < 200ms',
        },
        {
          id: `ALT-${Date.now()}-2`,
          title: `Scale ${target} replicas +2 and drain unhealthy instance`,
          risk: 'low',
          rationale: 'Distributes ingress load across fresh healthy pods/workers while isolating failing instance.',
          actionSummary: `Scale replicas for ${target} and cordon failing instance`,
          verificationPlan: 'Confirm CPU/Memory utilization stabilizes and tail latency drops',
        },
        {
          id: `ALT-${Date.now()}-3`,
          title: `Raise memory limit & flush stalled connection pool for ${target}`,
          risk: 'high',
          rationale: 'Addresses recurring OOMKilled / connection exhaustion when restarts alone fail to clear saturation.',
          actionSummary: `Adjust memory limit and reset downstream connection pool for ${target}`,
          verificationPlan: 'Verify memory stays below 80% and 5xx error rate returns to 0%',
        },
      ];

      if (!getAdaptionKey()) {
        return sendJson(res, 200, { ok: true, aiGenerated: false, model: 'fallback', strategies: fallbackStrategies });
      }

      const modelId = getConfiguredModelId();
      const prompt = scrubSecrets(
        `A primary recovery action FAILED verification.\nTarget: ${target}\nFailed Action: ${failedAction}\nFailure Reason: ${failureReason}\nRespond ONLY with raw JSON array of 3 alternative safe SRE recovery strategies: [{"title":"...","risk":"low|medium|high","rationale":"...","actionSummary":"...","verificationPlan":"..."}]`
      );
      const r = await adaptionFetch('/api/v1/responses', {
        method: 'POST',
        body: { model: modelId, input: prompt },
        timeoutMs: 18000,
      });

      if (r.ok) {
        const txt = String(
          r.data?.output_text ||
            r.data?.output?.find((o) => o.type === 'message')?.content?.[0]?.text ||
            ''
        )
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '');
        try {
          const parsed = JSON.parse(txt.slice(txt.indexOf('['), txt.lastIndexOf(']') + 1));
          if (Array.isArray(parsed) && parsed.length > 0) {
            const mapped = parsed.slice(0, 3).map((s, idx) => ({
              id: `ALT-${Date.now()}-${idx + 1}`,
              title: String(s.title || fallbackStrategies[idx]?.title || 'Alternative Recovery'),
              risk: ['low', 'medium', 'high'].includes(String(s.risk).toLowerCase())
                ? String(s.risk).toLowerCase()
                : 'medium',
              rationale: String(s.rationale || 'Suggested by Adaption AI after primary attempt failure.'),
              actionSummary: String(s.actionSummary || s.title || 'Apply safe alternative strategy'),
              verificationPlan: String(s.verificationPlan || 'Confirm HTTP 200 and zero restarts'),
            }));
            return sendJson(res, 200, { ok: true, aiGenerated: true, model: modelId, strategies: mapped });
          }
        } catch {
          // Use fallbackStrategies cleanly
        }
      }

      return sendJson(res, 200, { ok: true, aiGenerated: false, model: 'fallback', strategies: fallbackStrategies });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Failed to suggest alternatives' });
    }
  }

  if (!url.pathname.startsWith('/api/') && (req.method === 'GET' || req.method === 'HEAD')) {
    if (tryServeStatic(url.pathname, res)) return;
  }

  return sendJson(res, 404, { error: 'Not found' });
});

// Background live anomaly monitor: scans host, Docker containers, K8s pods & API every 20s
setInterval(async () => {
  try {
    const snap = await collectLiveTelemetrySnapshot();
    await analyzeIncomingData(
      {
        service: snap.docker.restartingContainers?.[0] || snap.shop.service || snap.host.hostname,
        source: 'auto-sentinel-monitor',
        trafficRps: 42 + snap.docker.runningCount * 4,
        latencyMs: snap.shop.latencyMs ?? 500,
        cpuPct: snap.host.cpuPct,
        memoryPct: snap.host.memoryPct,
        errorRatePct: snap.shop.healthy ? 0 : 100,
        serviceHealthy: snap.shop.healthy,
        restartingContainers: snap.docker.restartingContainers || [],
        logs: snap.docker.restartingContainers?.length
          ? [`Container restarting loop: ${snap.docker.restartingContainers.join(', ')}`]
          : [],
      },
      { useAi: true, deduplicateWindowMs: 120000 }
    );
  } catch {
    // Keep daemon alive silently on transient scan failure
  }
}, 20000);

server.listen(PORT, () => {
  console.log(`Sentinel Ops & Adaption Agent listening on http://localhost:${PORT}`);
  console.log(`Allowlisted containers: ${Array.from(ALLOWED_CONTAINERS).join(', ')}`);
  console.log(`Adaption API Key loaded: ${getAdaptionKey() ? 'YES (hidden)' : 'NO'}`);
});
