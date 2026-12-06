export type NavPage =
  | 'command-center'
  | 'dashboards'
  | 'problems'
  | 'services'
  | 'infrastructure'
  | 'kubernetes'
  | 'observability'
  | 'logs'
  | 'tracing'
  | 'topology'
  | 'vulnerabilities'
  | 'security-findings'
  | 'config-risks'
  | 'compliance'
  | 'incidents'
  | 'ai-investigation'
  | 'root-cause-analysis'
  | 'recovery'
  | 'capacity'
  | 'policies'
  | 'change-history'
  | 'environments'
  | 'team'
  | 'history'
  | 'integrations'
  | 'approvals'
  | 'notifications'
  | 'audit'
  | 'adaption'
  | 'simulation-lab'
  | 'settings';

export type EnvironmentId = 'prod-us-east' | 'staging-eu-west' | 'dev-sandbox';

export type HealthStatus = 'healthy' | 'degraded' | 'critical' | 'unknown' | 'inactive';

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type UserRole =
  | 'Incident Commander'
  | 'Technical Responder'
  | 'Approver'
  | 'Observer';

export type IncidentStatus =
  | 'Detected'
  | 'Acknowledged'
  | 'Investigating'
  | 'Diagnosed'
  | 'Awaiting approval'
  | 'Remediating'
  | 'Verifying'
  | 'Resolved'
  | 'Escalated'
  | 'Reopened'
  | 'Cancelled';

export interface EnvironmentInfo {
  id: EnvironmentId;
  name: string;
  shortName: string;
  type: 'production' | 'staging' | 'test';
  isSimulated: boolean;
  connectionStatus: 'connected' | 'simulated' | 'disconnected';
  region: string;
  description: string;
}

export interface Host {
  id: string;
  name: string;
  environmentId: EnvironmentId;
  status: HealthStatus;
  connectionStatus: 'connected' | 'disconnected';
  os: string;
  ip: string;
  cpu: number;
  memory: number;
  disk: number;
  networkMbps: number;
  uptime: string;
  containerIds: string[];
  recentEvents: string[];
}

export interface Container {
  id: string;
  name: string;
  hostId: string;
  environmentId: EnvironmentId;
  applicationId: string;
  image: string;
  status: HealthStatus;
  healthCheck: 'passing' | 'failing' | 'timeout';
  cpu: number;
  memoryMb: number;
  memoryLimitMb: number;
  restarts: number;
  startedAt: string;
  recentLogs: string[];
}

export interface Application {
  id: string;
  name: string;
  environmentId: EnvironmentId;
  version: string;
  status: HealthStatus;
  availability: number;
  requestRateRps: number;
  errorRatePct: number;
  p95LatencyMs: number;
  dependencies: string[];
  owner: string;
  lastDeployment: string;
}

export interface TopologyNode {
  id: string;
  label: string;
  kind: 'frontend' | 'api' | 'database' | 'cache' | 'queue' | 'external' | 'host';
  environmentId: EnvironmentId;
  status: HealthStatus;
  importance: 'high' | 'medium' | 'low';
  rps?: number;
  latencyMs?: number;
  errorRatePct?: number;
  x: number;
  y: number;
  owner: string;
}

export interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  protocol: string;
  status: 'confirmed' | 'degraded' | 'unobserved';
  latencyMs?: number;
  throughputRps?: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  severity: Severity;
  service: string;
  host: string;
  container: string;
  environmentId: EnvironmentId;
  message: string;
  correlationId: string;
  traceId?: string;
  incidentId?: string;
  isSimulated?: boolean;
}

export interface TraceSpan {
  id: string;
  service: string;
  operation: string;
  startMs: number;
  durationMs: number;
  status: 'ok' | 'slow' | 'error';
  details?: string;
}

export interface TraceRecord {
  id: string;
  environmentId: EnvironmentId;
  timestamp: string;
  rootService: string;
  totalDurationMs: number;
  hasError: boolean;
  spans: TraceSpan[];
}

export interface IncidentTimelineEvent {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  reason?: string;
  result?: string;
  category: 'detection' | 'investigation' | 'decision' | 'approval' | 'recovery' | 'verification' | 'escalation';
}

export interface AIHypothesis {
  id: string;
  title: string;
  confidencePct: number;
  summary: string;
  evidence: string[];
  factVsHypothesis: 'confirmed_fact' | 'detected_anomaly' | 'ai_hypothesis';
}

export interface Incident {
  id: string;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  environmentId: EnvironmentId;
  affectedServices: string[];
  affectedApplications: string[];
  businessImpact: string;
  assignee: string;
  incidentCommander: string;
  createdAt: string;
  updatedAt: string;
  duration: string;
  probableRootCause: string;
  aiConfidencePct: number;
  hypotheses: AIHypothesis[];
  timeline: IncidentTimelineEvent[];
  verificationStatus: 'pending' | 'passed' | 'failed' | 'not_started';
  isSimulated?: boolean;
  simulationScenarioId?: string;
}

export interface AlternativeRecoveryStrategy {
  id: string;
  title: string;
  risk: 'low' | 'medium' | 'high';
  rationale: string;
  actionSummary: string;
  verificationPlan: string;
}

export interface RecoveryAction {
  id: string;
  name: string;
  targetResource: string;
  environmentId: EnvironmentId;
  incidentId: string;
  reason: string;
  expectedResult: string;
  risk: 'low' | 'medium' | 'high';
  requiresApproval: boolean;
  requiredPermission: UserRole[];
  approvalStatus: 'not_required' | 'pending' | 'approved' | 'rejected' | 'changes_requested';
  approver?: string;
  executionStatus: 'queued' | 'safety_checks' | 'awaiting_approval' | 'executing' | 'completed' | 'failed';
  verificationStatus: 'not_started' | 'verifying' | 'passed' | 'failed';
  verificationChecks: { label: string; passed: boolean | null }[];
  verificationSummary?: string;
  postMetrics?: {
    cpuPct: number;
    memoryPct: number;
    latencyMs: number;
    healthy: boolean;
    readyPods: number;
    totalPods: number;
    verifiedAt: string;
  };
  alternativeStrategies?: AlternativeRecoveryStrategy[];
  createdAt: string;
  isSimulated?: boolean;
}

export interface AutomationPolicy {
  id: string;
  name: string;
  enabled: boolean;
  triggerCondition: string;
  affectedResources: string;
  severity: Severity;
  requiredEvidence: string;
  permittedAction: string;
  requiresApproval: boolean;
  cooldownMinutes: number;
  verificationCondition: string;
  failureEscalation: string;
  lastTriggered: string;
  executionCount: number;
  successRatePct: number;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  onCall: boolean;
  ownedServices: string[];
  assignedIncidents: number;
  pendingApprovals: number;
  avgResponseTime: string;
}

export interface Integration {
  id: string;
  name: string;
  category: 'Docker' | 'Remote Infrastructure' | 'Monitoring' | 'Logging' | 'Cloud' | 'Application Endpoints' | 'Notifications' | 'External Health Checks';
  environmentId: EnvironmentId;
  status: 'Not configured' | 'Awaiting credentials' | 'Connecting' | 'Connected' | 'Connection failed' | 'Disconnected';
  lastCheck: string;
  permissions: string;
  connectedResourcesCount: number;
  errorDetails?: string;
  maskedCredential?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  environmentId: EnvironmentId;
  reason: string;
  result: 'success' | 'failed' | 'blocked' | 'pending';
  isSimulated?: boolean;
}

export interface LiveEvent {
  id: string;
  timestamp: string;
  severity: Severity;
  service: string;
  environmentId: EnvironmentId;
  description: string;
  targetPage: NavPage;
  targetId?: string;
  isSimulated?: boolean;
}

export interface SimulationScenario {
  id: string;
  name: string;
  description: string;
  targetEnvironment: EnvironmentId;
  expectedSymptoms: string[];
  affectedService: string;
  severity: Severity;
  recommendedAction: string;
  requiresApproval: boolean;
}

export interface K8sCluster {
  id: string;
  name: string;
  environmentId: EnvironmentId;
  provider: string;
  region: string;
  version: string;
  status: HealthStatus;
  connectionStatus: 'Connected' | 'Partially monitored' | 'Permission denied' | 'Disconnected' | 'Simulated';
  nodeCount: number;
  namespaceCount: number;
  workloadCount: number;
  cpuPct: number;
  memoryPct: number;
  lastObserved: string;
  missingPermissions: string[];
  isSimulated?: boolean;
}

export interface K8sNode {
  id: string;
  name: string;
  clusterId: string;
  status: 'Ready' | 'NotReady';
  role: 'control-plane' | 'worker';
  cpuPct: number;
  memoryPct: number;
  podCount: number;
  conditions: string[];
  age: string;
}

export interface K8sPod {
  id: string;
  name: string;
  namespace: string;
  clusterId: string;
  nodeName: string;
  status: 'Running' | 'Pending' | 'CrashLoopBackOff' | 'OOMKilled' | 'Succeeded';
  ready: string;
  restarts: number;
  cpuMillicores: number;
  memoryMb: number;
  age: string;
  ownerWorkload: string;
}

export interface K8sWorkload {
  id: string;
  name: string;
  kind: 'Deployment' | 'StatefulSet' | 'DaemonSet' | 'Job' | 'CronJob';
  namespace: string;
  clusterId: string;
  desiredReplicas: number;
  availableReplicas: number;
  status: HealthStatus;
  age: string;
}

export interface K8sEvent {
  id: string;
  clusterId: string;
  type: 'Normal' | 'Warning';
  reason: string;
  object: string;
  namespace: string;
  message: string;
  count: number;
  lastObserved: string;
}

export interface VulnerabilityFinding {
  id: string;
  title: string;
  severity: Severity;
  cvssScore?: number;
  affectedResource: string;
  affectedService: string;
  environmentId: EnvironmentId;
  packageName: string;
  detectionSource: string;
  firstDetected: string;
  status: 'Open' | 'Awaiting Approval' | 'In Progress' | 'Resolved';
  exposure: 'Publicly Exposed' | 'Internal Only';
  remediationGuidance: string;
  isSimulated?: boolean;
}

export interface ExceptionGroup {
  id: string;
  type: string;
  message: string;
  service: string;
  environmentId: EnvironmentId;
  occurrences: number;
  failureRatePct: number;
  firstSeen: string;
  lastSeen: string;
  relatedTraceId?: string;
  relatedIncidentId?: string;
}

export interface DashboardWidget {
  id: string;
  title: string;
  type: 'kpi' | 'health' | 'problems' | 'kubernetes' | 'security' | 'ai';
  size: 'sm' | 'md' | 'lg';
}

export interface CustomDashboard {
  id: string;
  name: string;
  description: string;
  widgets: DashboardWidget[];
  updatedAt: string;
}

export type AdaptionDatasetPurpose = 'rca' | 'anomaly' | 'remediation';

export interface AdaptionDatasetRecord {
  id: string;
  name: string;
  purpose: AdaptionDatasetPurpose;
  version: string;
  sourceType: 'sentinel_prepared' | 'improved' | 'synthetic_invent';
  parentDatasetId?: string;
  status: string;
  rowCount: number;
  gradeBefore?: string;
  gradeAfter?: string;
  createdAt: string;
  isSynthetic?: boolean;
}

export interface AdaptionBaseModel {
  id: string;
  display_name: string;
  model_size: string;
  context_length: number;
  methods: string[];
  training_types: string[];
  train_with_reasoning: boolean;
}

export interface AdaptionExperimentRecord {
  id: string;
  datasetId: string;
  purpose: AdaptionDatasetPurpose;
  baseModel: string;
  trainingMethod: 'sft' | 'dpo';
  status: string;
  evalScore?: string;
  checkpointPath?: string;
  createdAt: string;
}

export interface RegisteredModel {
  id: string;
  modelName: string;
  purpose: AdaptionDatasetPurpose;
  version: string;
  datasetId: string;
  experimentId: string;
  baseModel: string;
  trainingStatus: string;
  evaluationResults: string;
  artifactLocation: string;
  artifactFormat: string;
  deploymentStatus: 'Hosted Responses API Ready' | 'Checkpoint Only (Requires Runtime)' | 'Not Deployed';
  approvalStatus: 'Pending Approval' | 'Approved' | 'Rejected';
  approvedBy?: string;
  isDemo?: boolean;
}

export interface AdaptionIntegrationLog {
  id: string;
  timestamp: string;
  endpoint: string;
  method: string;
  status: number;
  detail: string;
}

export interface StructuredAnalysis {
  analysis_id: string;
  incident_id: string;
  service_name: string;
  model_used: string;
  created_at: string;
  approval_status: 'pending' | 'approved';
  approved_by?: string | null;
  approved_at?: string | null;
  probable_root_cause: string;
  confidence_level: 'high' | 'medium' | 'low';
  supporting_evidence: string[];
  alternative_causes: string[];
  recommended_recovery_action: string;
  potential_risks: string;
  required_approval_level: string;
  verification_steps: string[];
}

export interface DemoProblemRecord {
  id: string;
  title: string;
  severity: Severity;
  serviceName: string;
  environment: string;
  metrics: {
    CPU_LOAD: string;
    MEMORY_LOAD: string;
    DELAY: string;
    errorRatePct: string;
  };
  logs: string[];
  description: string;
  status: 'idle' | 'injected' | 'analyzed' | 'rectified';
  analysis?: StructuredAnalysis;
  linkedRecoveryId?: string;
}

export type AnomalyCategory =
  | 'unusual_traffic'
  | 'latency_increase'
  | 'system_failure'
  | 'abnormal_behavior';

export interface AnomalyAlertRecord {
  id: string;
  category: AnomalyCategory;
  severity: Severity;
  title: string;
  service: string;
  source: string;
  anomalyScore: number;
  zScore: number;
  observedValue: string;
  baselineValue: string;
  probableRootCause: string;
  confidenceLevel: 'high' | 'medium' | 'low';
  supportingEvidence: string[];
  recommendedAction: string;
  aiAnalyzed: boolean;
  model: string;
  status: 'active' | 'acknowledged' | 'resolved';
  timestamp: string;
  createdAtIso: string;
}

export interface AnomalyBaselineSummary {
  sampleCount: number;
  avgTrafficRps: number;
  avgLatencyMs: number;
  avgCpuPct: number;
  avgMemoryPct: number;
}

export interface RcaPotentialCause {
  title: string;
  probability_pct: number;
  category: string;
  rationale: string;
}

export interface RcaInvestigationReport {
  rca_id: string;
  incident_id: string;
  service_name: string;
  created_at: string;
  time_label: string;
  ai_analyzed: boolean;
  model_used: string;
  correlated_alert_ids: string[];
  dependencies: string[];
  evidence_breakdown: {
    logs: string[];
    metrics: string[];
    events: string[];
  };
  primary_root_cause: string;
  confidence_pct: number;
  explanation_narrative: string;
  potential_causes: RcaPotentialCause[];
  dependency_impact_summary: string;
  recommended_recovery_action: string;
  verification_steps: string[];
}
