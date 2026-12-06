import { createContext, useContext } from 'react';
import type React from 'react';
import type {
  AlternativeRecoveryStrategy,
  AnomalyAlertRecord,
  AnomalyBaselineSummary,
  Application,
  AuditEntry,
  AutomationPolicy,
  Container,
  CustomDashboard,
  DemoProblemRecord,
  EnvironmentId,
  ExceptionGroup,
  Host,
  Incident,
  IncidentStatus,
  Integration,
  K8sCluster,
  K8sEvent,
  K8sNode,
  K8sPod,
  K8sWorkload,
  LiveEvent,
  LogEntry,
  NavPage,
  RecoveryAction,
  SimulationScenario,
  StructuredAnalysis,
  TeamMember,
  TopologyEdge,
  TopologyNode,
  TraceRecord,
  UserRole,
  VulnerabilityFinding,
} from '../types/sentinel';

export const OPS_AGENT_BASE: string = (() => {
  const configured = import.meta.env.VITE_OPS_AGENT_URL;
  if (configured) return String(configured).replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const { hostname, port, origin } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return port === '4100' ? origin : 'http://localhost:4100';
    }
    return origin;
  }
  return 'http://localhost:4100';
})();

export const DEFAULT_MONOLITH_CONFIG = {
  baseUrl: 'http://localhost:4000',
  healthUrl: 'http://localhost:4000/api/health',
  metricsUrl: 'http://localhost:4000/api/ops/metrics',
  logsUrl: 'http://localhost:4000/api/ops/logs',
  recoverUrl: 'http://localhost:4000/api/ops/recover',
  opsAgentBaseUrl: OPS_AGENT_BASE,
  sentinelKeyHeader: 'X-Sentinel-Key',
  sentinelKey: 'sentinel_ops_key_2026',
} as const;

export interface EndpointCatalogItem {
  id: string;
  group: 'MONOLITH (:4000)' | 'Sentinel Ops Agent (:4100)';
  method: 'GET' | 'POST';
  path: string;
  url: string;
  requiresSentinelKey: boolean;
  description: string;
}

export const SENTINEL_ENDPOINT_CATALOG: EndpointCatalogItem[] = [
  {
    id: 'mono-health',
    group: 'MONOLITH (:4000)',
    method: 'GET',
    path: '/api/health',
    url: DEFAULT_MONOLITH_CONFIG.healthUrl,
    requiresSentinelKey: false,
    description: 'Service status, version, latencyMs, errorRatePct',
  },
  {
    id: 'mono-metrics',
    group: 'MONOLITH (:4000)',
    method: 'GET',
    path: '/api/ops/metrics',
    url: DEFAULT_MONOLITH_CONFIG.metricsUrl,
    requiresSentinelKey: true,
    description: 'rps, cpuPct, memoryPct, latencyMs, replicas, maxReplicas, trafficSpike',
  },
  {
    id: 'mono-logs',
    group: 'MONOLITH (:4000)',
    method: 'GET',
    path: '/api/ops/logs',
    url: DEFAULT_MONOLITH_CONFIG.logsUrl,
    requiresSentinelKey: true,
    description: 'Live { logs: [...] } streamed into Logs Explorer',
  },
  {
    id: 'mono-recover',
    group: 'MONOLITH (:4000)',
    method: 'POST',
    path: '/api/ops/recover',
    url: DEFAULT_MONOLITH_CONFIG.recoverUrl,
    requiresSentinelKey: true,
    description: 'Body {"action": "scale_up"} or {"action": "rollback_version"}',
  },
  {
    id: 'agent-telemetry',
    group: 'Sentinel Ops Agent (:4100)',
    method: 'GET',
    path: '/api/agent/telemetry',
    url: `${DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}/api/agent/telemetry`,
    requiresSentinelKey: false,
    description: 'Live OS CPU/memory, Docker stats, K8s readiness, Shop health',
  },
  {
    id: 'agent-docker',
    group: 'Sentinel Ops Agent (:4100)',
    method: 'GET',
    path: '/api/agent/docker/ps',
    url: `${DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}/api/agent/docker/ps`,
    requiresSentinelKey: false,
    description: 'Live Docker container list',
  },
  {
    id: 'agent-anomaly-alerts',
    group: 'Sentinel Ops Agent (:4100)',
    method: 'GET',
    path: '/api/anomaly/alerts',
    url: `${DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}/api/anomaly/alerts`,
    requiresSentinelKey: false,
    description: 'AI Anomaly Detection alerts and metric baselines',
  },
  {
    id: 'agent-anomaly-scan',
    group: 'Sentinel Ops Agent (:4100)',
    method: 'POST',
    path: '/api/anomaly/scan',
    url: `${DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}/api/anomaly/scan`,
    requiresSentinelKey: false,
    description: 'Trigger AI anomaly detection scan against current telemetry',
  },
  {
    id: 'agent-rca',
    group: 'Sentinel Ops Agent (:4100)',
    method: 'POST',
    path: '/api/rca/investigate',
    url: `${DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}/api/rca/investigate`,
    requiresSentinelKey: false,
    description: 'Intelligent Root Cause Analysis with service dependency correlation',
  },
  {
    id: 'agent-verify',
    group: 'Sentinel Ops Agent (:4100)',
    method: 'POST',
    path: '/api/recovery/verify',
    url: `${DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}/api/recovery/verify`,
    requiresSentinelKey: false,
    description: 'Post-remediation recovery verification and alternative strategies',
  },
  {
    id: 'agent-ai-analyze',
    group: 'Sentinel Ops Agent (:4100)',
    method: 'POST',
    path: '/api/ai/analyze',
    url: `${DEFAULT_MONOLITH_CONFIG.opsAgentBaseUrl}/api/ai/analyze`,
    requiresSentinelKey: false,
    description: 'Adaption AI structured incident diagnosis',
  },
];

export interface LiveTelemetrySnapshot {
  timestamp: string;
  timeLabel: string;
  host: {
    hostname: string;
    platform: string;
    cpuPct: number;
    memoryPct: number;
    totalMemGb: number;
    freeMemGb: number;
    uptimeSec: number;
  };
  docker: {
    runningCount: number;
    containers: Array<{
      name: string;
      cpuPct: number;
      memoryPct: number;
      memUsage: string;
    }>;
  };
  k8s: {
    readyPods: number;
    totalPods: number;
  };
  shop: {
    service: string;
    healthy: boolean;
    latencyMs: number | null;
  };
}

export interface SentinelContextValue {
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  activeEnvironment: EnvironmentId;
  setActiveEnvironment: (env: EnvironmentId) => void;
  activeApplicationId: string;
  setActiveApplicationId: (id: string) => void;
  currentUserRole: UserRole;
  setCurrentUserRole: (role: UserRole) => void;
  selectedIncidentId: string | null;
  setSelectedIncidentId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  globalTimeRange: '15m' | '1h' | '6h' | '24h' | '7d';
  setGlobalTimeRange: (r: '15m' | '1h' | '6h' | '24h' | '7d') => void;

  hosts: Host[];
  containers: Container[];
  applications: Application[];
  topologyNodes: TopologyNode[];
  topologyEdges: TopologyEdge[];
  incidents: Incident[];
  recoveryActions: RecoveryAction[];
  logs: LogEntry[];
  traces: TraceRecord[];
  policies: AutomationPolicy[];
  team: TeamMember[];
  integrations: Integration[];
  auditLog: AuditEntry[];
  liveEvents: LiveEvent[];
  scenarios: SimulationScenario[];
  k8sClusters: K8sCluster[];
  k8sNodes: K8sNode[];
  k8sPods: K8sPod[];
  k8sWorkloads: K8sWorkload[];
  k8sEvents: K8sEvent[];
  vulnerabilities: VulnerabilityFinding[];
  exceptions: ExceptionGroup[];
  dashboards: CustomDashboard[];
  setDashboards: React.Dispatch<React.SetStateAction<CustomDashboard[]>>;

  activeSimulationId: string | null;
  simulationStep: number;
  startSimulation: (scenarioId: string) => void;
  stopSimulation: () => void;
  resetSimulationEnvironment: () => void;

  transitionIncident: (incidentId: string, nextStatus: IncidentStatus, reason?: string) => { ok: boolean; error?: string };
  approveRecovery: (actionId: string, decision: 'approved' | 'rejected' | 'changes_requested', note?: string) => { ok: boolean; error?: string };
  executeRecovery: (actionId: string) => void;
  togglePolicy: (policyId: string) => void;
  addPolicy: (policy: Omit<AutomationPolicy, 'id' | 'lastTriggered' | 'executionCount' | 'successRatePct'>) => void;
  configureIntegration: (id: string, credential: string) => void;
  disconnectIntegration: (id: string) => void;
  addAuditEntry: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void;

  shopUrl: string;
  setShopUrl: (url: string) => void;
  shopApiKey: string;
  setShopApiKey: (key: string) => void;
  shopStatus: 'Not configured' | 'Connecting' | 'Connected' | 'Connection failed' | 'Disconnected';
  shopResult: string | null;
  shopEndpoints: Record<string, string>;
  liveShopData: {
    status: string;
    version: string;
    latencyMs: number;
    errorRatePct: number;
    service: string;
    lastPolledAt: string;
    cpuPct?: number;
    memoryPct?: number;
    rps?: number;
    replicas?: number;
    maxReplicas?: number;
    trafficSpike?: boolean;
    chaosActive?: {
      dbLatencyMs?: number;
      paymentOutage?: boolean;
      degradedVersion?: boolean;
    };
    dbStatus?: string;
    totalRequests?: number;
    cartCount?: number;
    ordersCount?: number;
    uptime?: string;
  } | null;
  testShoppingConnection: () => Promise<void>;
  disconnectShoppingConnection: () => void;
  resetShopDefaults: () => void;
  autoMonolithRecovery: boolean;
  setAutoMonolithRecovery: (enabled: boolean) => void;
  triggerMonolithRecovery: (
    action: 'scale_up' | 'rollback_version',
    reason?: string
  ) => Promise<{ ok: boolean; message: string; action?: string }>;
  opsAgentStatus: 'connected' | 'offline';
  proposeContainerRestart: (target: 'monolith-api' | 'monolith-web', reason?: string) => void;
  recoveryFeedback: string | null;

  // Dynamic Demo Problems & AI Diagnosis -> Approvals Sync
  demoProblems: DemoProblemRecord[];
  injectDemoProblem: (problemId: string) => void;
  registerAiDiagnosis: (payload: {
    analysis: StructuredAnalysis;
    problemId?: string;
    environmentId?: EnvironmentId;
  }) => string;
  resetDemoProblems: () => void;
  appReplicas: number;
  scaleAppReplicas: (targetReplicas: number) => void;
  liveTelemetry: LiveTelemetrySnapshot | null;
  telemetryHistory: LiveTelemetrySnapshot[];
  refreshLiveTelemetry: () => Promise<void>;

  // Intelligent AI Anomaly Detection & Alert Stream
  anomalyAlerts: AnomalyAlertRecord[];
  anomalyBaseline: AnomalyBaselineSummary | null;
  anomalyScanning: boolean;
  runAiAnomalyScan: () => Promise<void>;
  ingestTelemetrySample: (payload: {
    service: string;
    source?: string;
    trafficRps: number;
    latencyMs: number;
    cpuPct: number;
    memoryPct: number;
    errorRatePct?: number;
    serviceHealthy?: boolean;
    restartingContainers?: string[];
    logs?: string[];
  }) => Promise<{ ok: boolean; anomalyDetected?: boolean; alertsCreated?: AnomalyAlertRecord[]; error?: string }>;
  acknowledgeAnomalyAlert: (alertId: string) => Promise<void>;
  resolveAnomalyAlert: (alertId: string) => Promise<void>;
  escalateAnomalyAlert: (alert: AnomalyAlertRecord) => string;

  // Recovery Verification & Alternative Strategies
  verifyRecoveryAction: (actionId: string, simulateFailure?: boolean) => Promise<void>;
  requestAlternativeStrategies: (actionId: string) => Promise<void>;
  queueAlternativeRecovery: (originalActionId: string, strategy: AlternativeRecoveryStrategy) => string;

  canApprove: boolean;
  canExecuteRecovery: boolean;
  canManagePolicies: boolean;
  canRunSimulation: boolean;
}

export const SentinelContext = createContext<SentinelContextValue | null>(null);

export const useSentinel = () => {
  const ctx = useContext(SentinelContext);
  if (!ctx) throw new Error('useSentinel must be used within SentinelProvider');
  return ctx;
};
