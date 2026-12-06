    import React, { useState, useCallback, useEffect } from 'react';
import type {
  AdaptionBaseModel,
  AdaptionDatasetPurpose,
  AdaptionDatasetRecord,
  AdaptionExperimentRecord,
  AdaptionIntegrationLog,
  RegisteredModel,
} from '../types/sentinel';
import { OPS_AGENT_BASE, useSentinel } from './sentinelHooks';
import { AdaptionContext, type AdaptionContextValue } from './adaptionHooks';

const AGENT_BASE = OPS_AGENT_BASE;

const INITIAL_REGISTRY: RegisteredModel[] = [
  {
    id: 'reg-rca-base',
    modelName: 'sentinel-rca-qwen3.5-397b',
    purpose: 'rca',
    version: 'v1.0.0-hosted',
    datasetId: 'adaption-hosted-foundation',
    experimentId: 'responses-api',
    baseModel: 'qwen3.5-397b',
    trainingStatus: 'Hosted Ready',
    evaluationResults: 'Adaption Responses API hosted model',
    artifactLocation: 'https://api.prod.adaptionlabs.ai/api/v1/responses',
    artifactFormat: 'Hosted Responses API',
    deploymentStatus: 'Hosted Responses API Ready',
    approvalStatus: 'Pending Approval',
  },
  {
    id: 'reg-anom-base',
    modelName: 'sentinel-anomaly-deepseek-v4-flash',
    purpose: 'anomaly',
    version: 'v1.0.0-hosted',
    datasetId: 'adaption-hosted-foundation',
    experimentId: 'responses-api',
    baseModel: 'deepseek-v4-flash',
    trainingStatus: 'Hosted Ready',
    evaluationResults: 'Adaption Responses API hosted model',
    artifactLocation: 'https://api.prod.adaptionlabs.ai/api/v1/responses',
    artifactFormat: 'Hosted Responses API',
    deploymentStatus: 'Hosted Responses API Ready',
    approvalStatus: 'Pending Approval',
  },
  {
    id: 'reg-rem-base',
    modelName: 'sentinel-remediation-gemma-4-26b',
    purpose: 'remediation',
    version: 'v1.0.0-hosted',
    datasetId: 'adaption-hosted-foundation',
    experimentId: 'responses-api',
    baseModel: 'gemma-4-26b-a4b-it',
    trainingStatus: 'Hosted Ready',
    evaluationResults: 'Adaption Responses API hosted model',
    artifactLocation: 'https://api.prod.adaptionlabs.ai/api/v1/responses',
    artifactFormat: 'Hosted Responses API',
    deploymentStatus: 'Hosted Responses API Ready',
    approvalStatus: 'Pending Approval',
  },
];

export const AdaptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUserRole, canApprove, addAuditEntry } = useSentinel();

  const [connectionState, setConnectionState] = useState<AdaptionContextValue['connectionState']>('checking');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [baseModels, setBaseModels] = useState<AdaptionBaseModel[]>([]);
  const [datasets, setDatasets] = useState<AdaptionDatasetRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sentinel_adaption_datasets');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [experiments, setExperiments] = useState<AdaptionExperimentRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sentinel_adaption_experiments');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [modelRegistry, setModelRegistry] = useState<RegisteredModel[]>(() => {
    try {
      const saved = localStorage.getItem('sentinel_model_registry_v2');
      return saved ? JSON.parse(saved) : INITIAL_REGISTRY;
    } catch {
      return INITIAL_REGISTRY;
    }
  });
  const [integrationLogs, setIntegrationLogs] = useState<AdaptionIntegrationLog[]>([]);
  const [busy, setBusy] = useState(false);
  const [lastActionMessage, setLastActionMessage] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('sentinel_adaption_datasets', JSON.stringify(datasets));
  }, [datasets]);

  useEffect(() => {
    localStorage.setItem('sentinel_adaption_experiments', JSON.stringify(experiments));
  }, [experiments]);

  useEffect(() => {
    localStorage.setItem('sentinel_model_registry_v2', JSON.stringify(modelRegistry));
  }, [modelRegistry]);

  const refreshLogs = useCallback(async () => {
    try {
      const r = await fetch(`${AGENT_BASE}/api/adaption/logs`);
      if (r.ok) {
        const data = await r.json();
        setIntegrationLogs(data.logs || []);
      }
    } catch {
      // Ignore when offline
    }
  }, []);

  const checkConnection = useCallback(async () => {
    setConnectionState('checking');
    setConnectionError(null);
    try {
      const res = await fetch(`${AGENT_BASE}/api/adaption/status`);
      const data = await res.json();
      if (data.connected) {
        setConnectionState('connected');
        setBaseModels(data.models || []);
      } else {
        setConnectionState(data.status === 'missing_key' ? 'missing_key' : 'auth_error');
        setConnectionError(data.error || 'Authentication failed');
      }
      refreshLogs();
    } catch {
      setConnectionState('offline');
      setConnectionError(`Sentinel Ops & Adaption backend (${AGENT_BASE}) is offline. Run: npm run ops-agent`);
    }
  }, [refreshLogs]);

  const refreshDatasets = useCallback(async () => {
    try {
      const res = await fetch(`${AGENT_BASE}/api/adaption/datasets`);
      if (!res.ok) return;
      const data = await res.json();
      const apiList: any[] = data.datasets || [];
      setDatasets((prev) => {
        const map = new Map(prev.map((d) => [d.id, d]));
        for (const item of apiList) {
          const id = item.id || item.dataset_id;
          if (!id) continue;
          const existing = map.get(id);
          map.set(id, {
            id,
            name: item.name || existing?.name || id,
            purpose: existing?.purpose || 'rca',
            version: existing?.version || 'v1',
            sourceType: existing?.sourceType || 'sentinel_prepared',
            status: item.status || existing?.status || 'ready',
            rowCount: item.row_count ?? existing?.rowCount ?? 0,
            gradeBefore: item.grade_before ?? existing?.gradeBefore,
            gradeAfter: item.grade_after ?? existing?.gradeAfter,
            createdAt: item.created_at || existing?.createdAt || new Date().toISOString(),
            isSynthetic: existing?.isSynthetic,
          });
        }
        return Array.from(map.values());
      });
      refreshLogs();
    } catch {
      // handled
    }
  }, [refreshLogs]);

  const refreshExperiments = useCallback(async () => {
    try {
      const res = await fetch(`${AGENT_BASE}/api/adaption/autoscientist/runs`);
      if (!res.ok) return;
      const data = await res.json();
      const apiRuns: any[] = data.runs || [];
      setExperiments((prev) => {
        const map = new Map(prev.map((e) => [e.id, e]));
        for (const r of apiRuns) {
          const id = r.id || r.run_id;
          if (!id) continue;
          const existing = map.get(id);
          map.set(id, {
            id,
            datasetId: r.dataset_id || existing?.datasetId || '',
            purpose: existing?.purpose || 'rca',
            baseModel: r.model || existing?.baseModel || 'Auto-selected',
            trainingMethod: r.training_method === 'dpo' ? 'dpo' : existing?.trainingMethod || 'sft',
            status: r.status || existing?.status || 'running',
            evalScore: r.best_score !== undefined ? String(r.best_score) : existing?.evalScore,
            checkpointPath: existing?.checkpointPath,
            createdAt: r.created_at || existing?.createdAt || new Date().toISOString(),
          });
        }
        return Array.from(map.values());
      });
      refreshLogs();
    } catch {
      // handled
    }
  }, [refreshLogs]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [stRes, dsRes, expRes] = await Promise.all([
          fetch(`${AGENT_BASE}/api/adaption/status`),
          fetch(`${AGENT_BASE}/api/adaption/datasets`),
          fetch(`${AGENT_BASE}/api/adaption/autoscientist/runs`),
        ]);
        if (!active) return;
        const stData = await stRes.json();
        if (stData.connected) {
          setConnectionState('connected');
          setBaseModels(stData.models || []);
        } else {
          setConnectionState(stData.status === 'missing_key' ? 'missing_key' : 'auth_error');
          setConnectionError(stData.error || 'Authentication failed');
        }
        if (dsRes.ok) {
          const dsData = await dsRes.json();
          const apiList: any[] = dsData.datasets || [];
          if (apiList.length > 0) {
            setDatasets((prev) => {
              const map = new Map(prev.map((d) => [d.id, d]));
              for (const item of apiList) {
                const id = item.id || item.dataset_id;
                if (!id) continue;
                const existing = map.get(id);
                map.set(id, {
                  id,
                  name: item.name || existing?.name || id,
                  purpose: existing?.purpose || 'rca',
                  version: existing?.version || 'v1',
                  sourceType: existing?.sourceType || 'sentinel_prepared',
                  status: item.status || existing?.status || 'ready',
                  rowCount: item.row_count ?? existing?.rowCount ?? 0,
                  gradeBefore: item.grade_before ?? existing?.gradeBefore,
                  gradeAfter: item.grade_after ?? existing?.gradeAfter,
                  createdAt: item.created_at || existing?.createdAt || new Date().toISOString(),
                  isSynthetic: existing?.isSynthetic,
                });
              }
              return Array.from(map.values());
            });
          }
        }
        if (expRes.ok) {
          const expData = await expRes.json();
          const apiRuns: any[] = expData.runs || [];
          if (apiRuns.length > 0) {
            setExperiments((prev) => {
              const map = new Map(prev.map((e) => [e.id, e]));
              for (const r of apiRuns) {
                const id = r.id || r.run_id;
                if (!id) continue;
                const existing = map.get(id);
                map.set(id, {
                  id,
                  datasetId: r.dataset_id || existing?.datasetId || '',
                  purpose: existing?.purpose || 'rca',
                  baseModel: r.model || existing?.baseModel || 'Auto-selected',
                  trainingMethod: r.training_method === 'dpo' ? 'dpo' : existing?.trainingMethod || 'sft',
                  status: r.status || existing?.status || 'running',
                  evalScore: r.best_score !== undefined ? String(r.best_score) : existing?.evalScore,
                  checkpointPath: existing?.checkpointPath,
                  createdAt: r.created_at || existing?.createdAt || new Date().toISOString(),
                });
              }
              return Array.from(map.values());
            });
          }
        }
      } catch {
        if (!active) return;
        setConnectionState('offline');
        setConnectionError(`Sentinel Ops & Adaption backend (${AGENT_BASE}) is offline. Run: npm run ops-agent`);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const importDatasetFromUrl = useCallback(
    async (purpose: AdaptionDatasetPurpose, name: string, url: string, files: string[] = []) => {
      setBusy(true);
      setLastActionMessage(null);
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/import-url`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Sentinel-Role': currentUserRole },
          body: JSON.stringify({ name, url, files }),
        });
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          setLastActionMessage(`URL Import failed: ${data.error}`);
          return false;
        }
        const dsId = data.dataset_id || data.id || `url-${Date.now()}`;
        setDatasets((prev) => [
          {
            id: dsId,
            name: name || data.name || dsId,
            purpose,
            version: 'v1-url',
            sourceType: 'sentinel_prepared',
            status: data.status || 'importing',
            rowCount: data.row_count ?? 0,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        setLastActionMessage(`Dataset import started from URL (ID: ${dsId}).`);
        return true;
      } catch (err) {
        setLastActionMessage(err instanceof Error ? err.message : 'URL import failed');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [currentUserRole, refreshLogs]
  );

  const prepareAndUploadDataset = useCallback(
    async (purpose: AdaptionDatasetPurpose, name: string, rows: { prompt: string; completion: string; category?: string }[]) => {
      setBusy(true);
      setLastActionMessage(null);
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/prepare-upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Sentinel-Role': currentUserRole },
          body: JSON.stringify({ name, rows }),
        });
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          setLastActionMessage(`Upload failed: ${data.error}`);
          return false;
        }
        setDatasets((prev) => [
          {
            id: data.dataset_id,
            name,
            purpose,
            version: 'v1',
            sourceType: 'sentinel_prepared',
            status: 'uploaded',
            rowCount: data.row_count || rows.length,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        setLastActionMessage(`Dataset "${name}" uploaded to Adaption (ID: ${data.dataset_id}).`);
        return true;
      } catch (err) {
        setLastActionMessage(err instanceof Error ? err.message : 'Upload failed');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [currentUserRole, refreshLogs]
  );

  const pollDatasetStatus = useCallback(
    async (datasetId: string) => {
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/${encodeURIComponent(datasetId)}/status`);
        const data = await res.json();
        refreshLogs();
        if (res.ok) {
          setDatasets((prev) =>
            prev.map((d) => (d.id === datasetId ? { ...d, status: data.status || d.status } : d))
          );
          setLastActionMessage(`Dataset ${datasetId} status: ${data.status || 'checked'}`);
        }
      } catch {
        // ignore
      }
    },
    [refreshLogs]
  );

  const fetchDatasetEvaluation = useCallback(
    async (datasetId: string) => {
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/${encodeURIComponent(datasetId)}/evaluation`);
        const data = await res.json();
        refreshLogs();
        if (res.ok) {
          setDatasets((prev) =>
            prev.map((d) =>
              d.id === datasetId
                ? {
                    ...d,
                    gradeBefore: data.grade_before ?? d.gradeBefore,
                    gradeAfter: data.grade_after ?? d.gradeAfter,
                  }
                : d
            )
          );
          setLastActionMessage(`Evaluation retrieved for ${datasetId}.`);
        } else {
          setLastActionMessage(`Evaluation notice: ${data.error || 'Not ready yet'}`);
        }
      } catch {
        // ignore
      }
    },
    [refreshLogs]
  );

  const downloadDatasetCsv = useCallback(
    async (datasetId: string) => {
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/${encodeURIComponent(datasetId)}/download`);
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          setLastActionMessage(`Download failed: ${data.error}`);
          return null;
        }
        return data.content || JSON.stringify(data, null, 2);
      } catch {
        return null;
      }
    },
    [refreshLogs]
  );

  const estimateImprove = useCallback(
    async (datasetId: string, mapping: Record<string, string>) => {
      const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/${encodeURIComponent(datasetId)}/improve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Sentinel-Role': currentUserRole },
        body: JSON.stringify({ column_mapping: mapping, estimate: true }),
      });
      const data = await res.json();
      refreshLogs();
      return { ok: res.ok, data };
    },
    [currentUserRole, refreshLogs]
  );

  const runImprove = useCallback(
    async (datasetId: string, mapping: Record<string, string>) => {
      setBusy(true);
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/${encodeURIComponent(datasetId)}/improve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Sentinel-Role': currentUserRole },
          body: JSON.stringify({ column_mapping: mapping }),
        });
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          setLastActionMessage(`Improve failed: ${data.error}`);
          return false;
        }
        setDatasets((prev) =>
          prev.map((d) => (d.id === datasetId ? { ...d, status: 'improving', version: 'v2-improved' } : d))
        );
        setLastActionMessage(`Improve job launched for ${datasetId} (original dataset preserved).`);
        return true;
      } finally {
        setBusy(false);
      }
    },
    [currentUserRole, refreshLogs]
  );

  const inventDataset = useCallback(
    async (scenarioKey: string, name: string, rows: number) => {
      setBusy(true);
      setLastActionMessage(null);
      try {
        const promptMap: Record<string, string> = {
          cpu_saturation: 'Synthetic SRE incident troubleshooting pairs for CPU saturation, runqueue bottlenecks, and safe container throttling/scaling.',
          memory_leak: 'Synthetic SRE incident troubleshooting pairs for Node.js/JVM heap memory leaks, OOMKilled pods, and safe rolling restarts.',
          kubernetes_failure: 'Synthetic Kubernetes incident troubleshooting pairs for CrashLoopBackOff, ImagePullBackOff, pending pods, and RBAC errors.',
          database_failure: 'Synthetic database incident troubleshooting pairs for PostgreSQL connection pool exhaustion, lock contention, and slow queries.',
          api_latency: 'Synthetic microservice API latency p95 spike RCA pairs with trace span evidence and downstream dependency isolation.',
          network_failure: 'Synthetic network partition, DNS timeout, and TLS handshake failure RCA pairs with safe fallback recommendations.',
          container_crash: 'Synthetic Docker container crash (exit 137/139), readiness probe failure, and allowlisted restart verification pairs.',
          traffic_spike: 'Synthetic e-commerce flash-sale traffic surge, capacity prediction, and policy-bounded horizontal scaling pairs.',
        };
        const res = await fetch(`${AGENT_BASE}/api/adaption/datasets/invent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Sentinel-Role': currentUserRole },
          body: JSON.stringify({
            name,
            rows,
            dataset_prompt: promptMap[scenarioKey] || promptMap.cpu_saturation,
            domain: 'Site Reliability Engineering & Cloud Infrastructure',
            subdomains: [scenarioKey.replace('_', ' '), 'Root Cause Analysis'],
          }),
        });
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          setLastActionMessage(`Invent failed: ${data.error}`);
          return false;
        }
        const dsId = data.id || data.dataset_id || `inv-${Date.now()}`;
        setDatasets((prev) => [
          {
            id: dsId,
            name,
            purpose: 'rca',
            version: 'v1-synthetic',
            sourceType: 'synthetic_invent',
            status: data.status || 'generating',
            rowCount: rows,
            createdAt: new Date().toISOString(),
            isSynthetic: true,
          },
          ...prev,
        ]);
        setLastActionMessage(`Synthetic dataset "${name}" queued in Adaption (ID: ${dsId}).`);
        return true;
      } finally {
        setBusy(false);
      }
    },
    [currentUserRole, refreshLogs]
  );

  const launchExperiment = useCallback(
    async (params: {
      datasetId: string;
      purpose: AdaptionDatasetPurpose;
      model?: string;
      trainingMethod: 'sft' | 'dpo';
      hyperparams?: Record<string, unknown>;
      approved: boolean;
    }) => {
      setBusy(true);
      setLastActionMessage(null);
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/autoscientist/runs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Sentinel-Role': currentUserRole },
          body: JSON.stringify({
            dataset_id: params.datasetId,
            model: params.model,
            training_method: params.trainingMethod,
            hyperparams: params.hyperparams,
            approved: params.approved,
          }),
        });
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          setLastActionMessage(`Training rejected: ${data.error}`);
          return false;
        }
        const runId = data.id || data.run_id || `run-${Date.now()}`;
        setExperiments((prev) => [
          {
            id: runId,
            datasetId: params.datasetId,
            purpose: params.purpose,
            baseModel: params.model || data.model || 'AutoScientist Auto-Selected',
            trainingMethod: params.trainingMethod,
            status: data.status || 'queued',
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        addAuditEntry({
          actor: currentUserRole,
          role: currentUserRole,
          action: 'LAUNCH_AUTOSCIENTIST',
          target: runId,
          environmentId: 'prod-us-east',
          reason: `Approved training on dataset ${params.datasetId}`,
          result: 'success',
        });
        setLastActionMessage(`AutoScientist experiment ${runId} launched.`);
        return true;
      } finally {
        setBusy(false);
      }
    },
    [currentUserRole, refreshLogs, addAuditEntry]
  );

  const downloadCheckpoint = useCallback(
    async (runId: string) => {
      setBusy(true);
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/autoscientist/runs/${encodeURIComponent(runId)}/download`, {
          method: 'POST',
          headers: { 'X-Sentinel-Role': currentUserRole },
        });
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          setLastActionMessage(`Checkpoint download failed: ${data.error}`);
          return;
        }
        setExperiments((prev) =>
          prev.map((e) => (e.id === runId ? { ...e, checkpointPath: data.artifactPath } : e))
        );
        setLastActionMessage(`Checkpoint saved to ${data.artifactPath} (${data.bytes} bytes).`);
      } finally {
        setBusy(false);
      }
    },
    [currentUserRole, refreshLogs]
  );

  const registerExperimentModel = useCallback(
    (exp: AdaptionExperimentRecord, modelName: string) => {
      const hasCheckpoint = Boolean(exp.checkpointPath);
      const entry: RegisteredModel = {
        id: `reg-${Date.now()}`,
        modelName,
        purpose: exp.purpose,
        version: 'v1.0.0',
        datasetId: exp.datasetId,
        experimentId: exp.id,
        baseModel: exp.baseModel,
        trainingStatus: exp.status,
        evaluationResults: exp.evalScore ? `Best score: ${exp.evalScore}` : 'Pending evaluation',
        artifactLocation: exp.checkpointPath || `adaption://autoscientist/${exp.id}`,
        artifactFormat: hasCheckpoint ? 'LoRA Archive (.tgz)' : 'Adaption Experiment Artifact',
        deploymentStatus: 'Checkpoint Only (Requires Runtime)',
        approvalStatus: 'Pending Approval',
      };
      setModelRegistry((prev) => [entry, ...prev]);
      setLastActionMessage(`Registered "${modelName}" in Sentinel Model Registry (Pending Approval).`);
    },
    []
  );

  const approveRegisteredModel = useCallback(
    (modelId: string, decision: 'Approved' | 'Rejected'): { ok: boolean; error?: string } => {
      if (!canApprove) {
        return { ok: false, error: `Role "${currentUserRole}" cannot approve or reject models.` };
      }
      setModelRegistry((prev) =>
        prev.map((m) =>
          m.id === modelId
            ? { ...m, approvalStatus: decision, approvedBy: currentUserRole }
            : m
        )
      );
      addAuditEntry({
        actor: currentUserRole,
        role: currentUserRole,
        action: `MODEL_${decision.toUpperCase()}`,
        target: modelId,
        environmentId: 'prod-us-east',
        reason: `Model Registry ${decision} by ${currentUserRole}`,
        result: 'success',
      });
      return { ok: true };
    },
    [canApprove, currentUserRole, addAuditEntry]
  );

  const runLiveInference = useCallback(
    async (purpose: AdaptionDatasetPurpose, inputPrompt: string) => {
      const approved = modelRegistry.find(
        (m) =>
          m.purpose === purpose &&
          m.approvalStatus === 'Approved' &&
          m.deploymentStatus === 'Hosted Responses API Ready'
      );
      if (!approved) {
        return {
          ok: false,
          error: `No Approved Hosted model found for "${purpose}". Approve a Hosted Responses API model in Adaption AI → Model Registry first.`,
        };
      }
      try {
        const res = await fetch(`${AGENT_BASE}/api/adaption/responses`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: approved.baseModel, input: inputPrompt }),
        });
        const data = await res.json();
        refreshLogs();
        if (!res.ok) {
          return { ok: false, error: data.error || `Adaption inference HTTP ${res.status}` };
        }
        const text =
          data.output_text ||
          data.output?.[0]?.content?.[0]?.text ||
          JSON.stringify(data, null, 2);
        return { ok: true, text, modelUsed: `${approved.modelName} (${approved.baseModel})` };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Inference request failed' };
      }
    },
    [modelRegistry, refreshLogs]
  );

  return (
    <AdaptionContext.Provider
      value={{
        connectionState,
        connectionError,
        baseModels,
        datasets,
        experiments,
        modelRegistry,
        integrationLogs,
        busy,
        lastActionMessage,
        checkConnection,
        refreshDatasets,
        prepareAndUploadDataset,
        importDatasetFromUrl,
        pollDatasetStatus,
        fetchDatasetEvaluation,
        downloadDatasetCsv,
        estimateImprove,
        runImprove,
        inventDataset,
        refreshExperiments,
        launchExperiment,
        downloadCheckpoint,
        registerExperimentModel,
        approveRegisteredModel,
        runLiveInference,
        refreshLogs,
      }}
    >
      {children}
    </AdaptionContext.Provider>
  );
};
