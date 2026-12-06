import fs from 'node:fs';
import path from 'node:path';

// Load .env safely on backend only (never exposed to browser)
export function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const BASE_URL = (process.env.ADAPTION_BASE_URL || 'https://api.prod.adaptionlabs.ai').replace(/\/$/, '');

export function getAdaptionKey() {
  return process.env.ADAPTION_API_KEY || '';
}

export function scrubSecrets(text) {
  return String(text)
    .replace(/pt_live_[A-Za-z0-9_-]+/g, '[REDACTED_ADAPTION_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/(x-sentinel-key|api[_-]?key|password|secret|token)\s*[:=]\s*["']?[^\s"',}]+["']?/gi, '$1=[REDACTED]')
    .replace(/sentinel_ops_key_\d+/g, '[REDACTED_OPS_KEY]');
}

export async function adaptionFetch(endpoint, options = {}) {
  const apiKey = getAdaptionKey();
  if (!apiKey) {
    return { ok: false, status: 401, error: 'ADAPTION_API_KEY is not configured in environment (.env).' };
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 25000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `${BASE_URL}${endpoint}`;
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    let data = null;
    if (options.rawBuffer) {
      data = Buffer.from(await res.arrayBuffer());
    } else if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      data = await res.text();
    }

    if (!res.ok) {
      const rawDetail = typeof data === 'object' && data ? (data.detail || data.error || data.message || data) : data;
      const msg =
        typeof rawDetail === 'string'
          ? rawDetail
          : rawDetail
          ? JSON.stringify(rawDetail)
          : `Adaption API HTTP ${res.status}`;
      return { ok: false, status: res.status, error: msg, data };
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: isAbort ? 504 : 502,
      error: isAbort ? 'Adaption API request timed out' : err instanceof Error ? err.message : 'Network error',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadCsvDatasetToAdaption({ name, rows }) {
  const apiKey = getAdaptionKey();
  if (!apiKey) {
    return { ok: false, status: 401, error: 'ADAPTION_API_KEY is not set.' };
  }

  // Scrub secrets before upload
  const header = 'prompt,completion,category';
  const csvLines = rows.map((r) => {
    const p = scrubSecrets(r.prompt).replace(/"/g, '""');
    const c = scrubSecrets(r.completion).replace(/"/g, '""');
    const cat = scrubSecrets(r.category || 'sentinel').replace(/"/g, '""');
    return `"${p}","${c}","${cat}"`;
  });
  const csvContent = [header, ...csvLines].join('\n');
  const safeName = `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;

  // Step 1: Initiate upload
  const initRes = await adaptionFetch('/api/v1/datasets/upload/initiate', {
    method: 'POST',
    body: {
      name,
      file_format: 'csv',
      filename: safeName,
      file_size: Buffer.byteLength(csvContent, 'utf8'),
    },
  });

  if (!initRes.ok) {
    return initRes;
  }

  const uploadUrl = initRes.data?.upload_url || initRes.data?.presigned_url;
  const datasetId = initRes.data?.dataset_id || initRes.data?.id;
  const uploadId = initRes.data?.upload_id;

  if (!uploadUrl || !datasetId) {
    return { ok: false, status: 500, error: 'Adaption upload/initiate did not return upload_url and dataset_id', data: initRes.data };
  }

  // Step 2: PUT CSV to pre-signed URL
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'text/csv' },
    body: csvContent,
  });

  if (!putRes.ok) {
    return { ok: false, status: putRes.status, error: `Failed to upload file to pre-signed URL (HTTP ${putRes.status})` };
  }

  // Step 3: Complete upload
  const completeRes = await adaptionFetch('/api/v1/datasets/upload/complete', {
    method: 'POST',
    body: {
      dataset_id: datasetId,
      ...(uploadId ? { upload_id: uploadId } : {}),
    },
  });

  if (!completeRes.ok) {
    return completeRes;
  }

  return {
    ok: true,
    status: 200,
    data: {
      dataset_id: datasetId,
      name,
      row_count: rows.length,
      upload_complete: completeRes.data,
    },
  };
}
