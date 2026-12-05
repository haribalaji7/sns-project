import React, { createContext, useContext, useState, useCallback } from 'react';
import type {
  Application,
  AuditEntry,
  AutomationPolicy,
  Container,
  CustomDashboard,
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
  TeamMember,
  TopologyEdge,
  TopologyNode,
  TraceRecord,
  UserRole,
  VulnerabilityFinding,
} from '../types/sentinel';
import {
  ENVIRONMENTS,
  INITIAL_APPLICATIONS,
  INITIAL_AUDIT,
  INITIAL_CONTAINERS,
  INITIAL_DASHBOARDS,
  INITIAL_EXCEPTIONS,
  INITIAL_HOSTS,
  INITIAL_INCIDENTS,
  INITIAL_INTEGRATIONS,
  INITIAL_K8S_CLUSTERS,
  INITIAL_K8S_EVENTS,
  INITIAL_K8S_NODES,
  INITIAL_K8S_PODS,
  INITIAL_K8S_WORKLOADS,
  INITIAL_LIVE_EVENTS,
  INITIAL_LOGS,
  INITIAL_POLICIES,
  INITIAL_RECOVERY_ACTIONS,
  INITIAL_TEAM,
  INITIAL_TOPOLOGY_EDGES,
  INITIAL_TOPOLOGY_NODES,
  INITIAL_TRACES,
  INITIAL_VULNERABILITIES,
  SIMULATION_SCENARIOS,
} from '../data/mockData';

interface SentinelContextValue {
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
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

  // Data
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

  // Simulation state
  activeSimulationId: string | null;
  simulationStep: number;
  startSimulation: (scenarioId: string) => void;
  stopSimulation: () => void;
  resetSimulationEnvironment: () => void;

  // Actions
  transitionIncident: (incidentId: string, nextStatus: IncidentStatus, reason?: string) => { ok: boolean; error?: string };
  approveRecovery: (actionId: string, decision: 'approved' | 'rejected' | 'changes_requested', note?: string) => { ok: boolean; error?: string };
  executeRecovery: (actionId: string) => void;
  togglePolicy: (policyId: string) => void;
  addPolicy: (policy: Omit<AutomationPolicy, 'id' | 'lastTriggered' | 'executionCount' | 'successRatePct'>) => void;
  configureIntegration: (id: string, credential: string) => void;
  disconnectIntegration: (id: string) => void;
  addAuditEntry: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void;

  // Permissions
  canApprove: boolean;
  canExecuteRecovery: boolean;
  canManagePolicies: boolean;
  canRunSimulation: boolean;
}

const SentinelContext = createContext<SentinelContextValue | null>(null);

export const SentinelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<NavPage>('command-center');
  const [activeEnvironment, setActiveEnvironment] = useState<EnvironmentId>('prod-us-east');
  const [activeApplicationId, setActiveApplicationId] = useState<string>('all');
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>('Incident Commander');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>('INC-2048');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [globalTimeRange, setGlobalTimeRange] = useState<'15m' | '1h' | '6h' | '24h' | '7d'>('1h');

  const [k8sClusters] = useState<K8sCluster[]>(INITIAL_K8S_CLUSTERS);
  const [k8sNodes] = useState<K8sNode[]>(INITIAL_K8S_NODES);
  const [k8sPods] = useState<K8sPod[]>(INITIAL_K8S_PODS);
  const [k8sWorkloads] = useState<K8sWorkload[]>(INITIAL_K8S_WORKLOADS);
  const [k8sEvents] = useState<K8sEvent[]>(INITIAL_K8S_EVENTS);
  const [vulnerabilities] = useState<VulnerabilityFinding[]>(INITIAL_VULNERABILITIES);
  const [exceptions] = useState<ExceptionGroup[]>(INITIAL_EXCEPTIONS);
  const [dashboards, setDashboards] = useState<CustomDashboard[]>(INITIAL_DASHBOARDS);

  const [hosts, setHosts] = useState<Host[]>(INITIAL_HOSTS);
  const [containers, setContainers] = useState<Container[]>(INITIAL_CONTAINERS);
  const [applications, setApplications] = useState<Application[]>(INITIAL_APPLICATIONS);
  const [topologyNodes, setTopologyNodes] = useState<TopologyNode[]>(INITIAL_TOPOLOGY_NODES);
  const [topologyEdges] = useState<TopologyEdge[]>(INITIAL_TOPOLOGY_EDGES);
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [recoveryActions, setRecoveryActions] = useState<RecoveryAction[]>(INITIAL_RECOVERY_ACTIONS);
  const [logs, setLogs] = useState<LogEntry[]>(INITIAL_LOGS);
  const [traces] = useState<TraceRecord[]>(INITIAL_TRACES);
  const [policies, setPolicies] = useState<AutomationPolicy[]>(INITIAL_POLICIES);
  const [team] = useState<TeamMember[]>(INITIAL_TEAM);
  const [integrations, setIntegrations] = useState<Integration[]>(INITIAL_INTEGRATIONS);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(INITIAL_AUDIT);
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>(INITIAL_LIVE_EVENTS);

  const [activeSimulationId, setActiveSimulationId] = useState<string | null>(null);
  const [simulationStep, setSimulationStep] = useState<number>(0);

  const canApprove = currentUserRole === 'Incident Commander' || currentUserRole === 'Approver';
  const canExecuteRecovery = currentUserRole === 'Incident Commander' || currentUserRole === 'Technical Responder';
  const canManagePolicies = currentUserRole === 'Incident Commander' || currentUserRole === 'Technical Responder';
  const canRunSimulation = currentUserRole !== 'Observer';

  const nowTime = () => new Date().toTimeString().slice(0, 8);

  const addAuditEntry = useCallback((entry: Omit<AuditEntry, 'id' | 'timestamp'>) => {
    setAuditLog((prev) => [
      { ...entry, id: `aud-${Date.now()}`, timestamp: nowTime() },
      ...prev,
    ]);
  }, []);

  const startSimulation = useCallback((scenarioId: string) => {
    const scenario = SIMULATION_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    // Safety guard: never inject into production
    const targetEnv = ENVIRONMENTS.find((e) => e.id === scenario.targetEnvironment);
    if (!targetEnv || targetEnv.type === 'production') return;

    setActiveEnvironment('dev-sandbox');
    setActiveSimulationId(scenarioId);
    setSimulationStep(4); // Telemetry changed -> Anomaly detected -> Incident created -> AI investigating

    const simIncId = `SIM-INC-${Math.floor(1000 + Math.random() * 9000)}`;
    const simRecId = `SIM-REC-${Math.floor(100 + Math.random() * 900)}`;

    // Degrade simulated container & topology node
    setContainers((prev) =>
      prev.map((c) =>
        c.environmentId === 'dev-sandbox' && c.name === scenario.affectedService
          ? { ...c, status: 'critical', healthCheck: 'failing', cpu: 94, restarts: c.restarts + 1 }
          : c
      )
    );
    setApplications((prev) =>
      prev.map((a) =>
        a.environmentId === 'dev-sandbox'
          ? { ...a, status: 'critical', errorRatePct: 18.4, p95LatencyMs: 640 }
          : a
      )
    );
    setTopologyNodes((prev) =>
      prev.map((n) =>
        n.environmentId === 'dev-sandbox' && (n.label.toLowerCase().includes('checkout') || n.id === 'sim-checkout')
          ? { ...n, status: 'critical', latencyMs: 640, errorRatePct: 18.4 }
          : n
      )
    );

    const newIncident: Incident = {
      id: simIncId,
      title: `[SIMULATED] ${scenario.name.replace(/^\d+\.\s*/, '')} on ${scenario.affectedService}`,
      severity: scenario.severity,
      status: scenario.requiresApproval ? 'Awaiting approval' : 'Diagnosed',
      environmentId: 'dev-sandbox',
      affectedServices: [scenario.affectedService],
      affectedApplications: ['Simulated E-Commerce Target'],
      businessImpact: `[SIMULATED] ${scenario.expectedSymptoms.join('; ')}`,
      assignee: 'Elena Rostova',
      incidentCommander: 'Marcus Vance',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      duration: '1m',
      probableRootCause: `[SIMULATED] ${scenario.description}`,
      aiConfidencePct: 91,
      verificationStatus: 'pending',
      isSimulated: true,
      simulationScenarioId: scenarioId,
      hypotheses: [
        {
          id: `hyp-${Date.now()}`,
          title: `Simulated fault: ${scenario.name}`,
          confidencePct: 91,
          summary: scenario.description,
          evidence: scenario.expectedSymptoms.map((sym) => `Simulated telemetry: ${sym}`),
          factVsHypothesis: 'ai_hypothesis',
        },
      ],
      timeline: [
        { id: 'stl-1', timestamp: nowTime(), actor: 'Simulation Lab', role: 'System', action: `Injected scenario: ${scenario.name}`, category: 'detection' },
        { id: 'stl-2', timestamp: nowTime(), actor: 'Sentinel AI', role: 'AI Investigator', action: 'Completed RCA with 91% confidence', category: 'investigation' },
      ],
    };

    const newRecovery: RecoveryAction = {
      id: simRecId,
      name: `[SIM] ${scenario.recommendedAction}`,
      targetResource: `${scenario.affectedService} (dev-sandbox)`,
      environmentId: 'dev-sandbox',
      incidentId: simIncId,
      reason: scenario.description,
      expectedResult: 'Simulated service returns to healthy baseline (<100ms p95, 0% errors).',
      risk: scenario.requiresApproval ? 'medium' : 'low',
      requiresApproval: scenario.requiresApproval,
      requiredPermission: scenario.requiresApproval ? ['Incident Commander', 'Approver'] : ['Incident Commander', 'Technical Responder'],
      approvalStatus: scenario.requiresApproval ? 'pending' : 'not_required',
      executionStatus: scenario.requiresApproval ? 'awaiting_approval' : 'queued',
      verificationStatus: 'not_started',
      verificationChecks: [
        { label: 'Simulated container health check passing', passed: null },
        { label: 'Error rate < 0.5%', passed: null },
        { label: 'p95 latency < 150ms', passed: null },
      ],
      createdAt: new Date().toISOString(),
      isSimulated: true,
    };

    setIncidents((prev) => [newIncident, ...prev]);
    setRecoveryActions((prev) => [newRecovery, ...prev]);
    setSelectedIncidentId(simIncId);

    setLogs((prev) => [
      {
        id: `sim-log-${Date.now()}`,
        timestamp: nowTime(),
        severity: scenario.severity,
        service: scenario.affectedService,
        host: 'sim-node-01',
        container: scenario.affectedService,
        environmentId: 'dev-sandbox',
        message: `[SIMULATED] ${scenario.expectedSymptoms[0] || 'Anomaly detected'}`,
        correlationId: `sim-${Date.now()}`,
        incidentId: simIncId,
        isSimulated: true,
      },
      ...prev,
    ]);

    setLiveEvents((prev) => [
      {
        id: `sim-ev-${Date.now()}`,
        timestamp: nowTime(),
        severity: scenario.severity,
        service: scenario.affectedService,
        environmentId: 'dev-sandbox',
        description: `[SIM] ${scenario.name} triggered -> Incident ${simIncId} created`,
        targetPage: 'incidents',
        targetId: simIncId,
        isSimulated: true,
      },
      ...prev,
    ]);

    addAuditEntry({
      actor: currentUserRole,
      role: currentUserRole,
      action: 'START_SIMULATION',
      target: `${scenario.name} (dev-sandbox)`,
      environmentId: 'dev-sandbox',
      reason: 'Controlled Simulation Lab demonstration',
      result: 'success',
      isSimulated: true,
    });

    setSimulationStep(7); // Recovery recommendation & approval ready
  }, [addAuditEntry, currentUserRole]);

  const resetSimulationEnvironment = useCallback(() => {
    setActiveSimulationId(null);
    setSimulationStep(0);
    setContainers((prev) =>
      prev.map((c) =>
        c.environmentId === 'dev-sandbox'
          ? { ...c, status: 'healthy', healthCheck: 'passing', cpu: 20, restarts: 0 }
          : c
      )
    );
    setApplications((prev) =>
      prev.map((a) =>
        a.environmentId === 'dev-sandbox'
          ? { ...a, status: 'healthy', errorRatePct: 0.02, p95LatencyMs: 58 }
          : a
      )
    );
    setTopologyNodes((prev) =>
      prev.map((n) =>
        n.environmentId === 'dev-sandbox'
          ? { ...n, status: 'healthy', latencyMs: 42, errorRatePct: 0.0 }
          : n
      )
    );
    setIncidents((prev) => prev.filter((i) => !i.isSimulated));
    setRecoveryActions((prev) => prev.filter((r) => !r.isSimulated));
  }, []);

  const stopSimulation = useCallback(() => {
    setActiveSimulationId(null);
    setSimulationStep(0);
  }, []);

  const transitionIncident = useCallback(
    (incidentId: string, nextStatus: IncidentStatus, reason = 'Manual status transition'): { ok: boolean; error?: string } => {
      const inc = incidents.find((i) => i.id === incidentId);
      if (!inc) return { ok: false, error: 'Incident not found' };
      if (nextStatus === 'Resolved' && inc.verificationStatus !== 'passed') {
        return {
          ok: false,
          error: 'Cannot mark incident Resolved while post-action verification is incomplete or failed.',
        };
      }
      setIncidents((prev) =>
        prev.map((i) =>
          i.id === incidentId
            ? {
                ...i,
                status: nextStatus,
                updatedAt: new Date().toISOString(),
                timeline: [
                  ...i.timeline,
                  {
                    id: `tl-${Date.now()}`,
                    timestamp: nowTime(),
                    actor: currentUserRole,
                    role: currentUserRole,
                    action: `Transitioned status to ${nextStatus}`,
                    reason,
                    category: 'decision',
                  },
                ],
              }
            : i
        )
      );
      addAuditEntry({
        actor: currentUserRole,
        role: currentUserRole,
        action: `INCIDENT_${nextStatus.toUpperCase()}`,
        target: incidentId,
        environmentId: inc.environmentId,
        reason,
        result: 'success',
        isSimulated: inc.isSimulated,
      });
      return { ok: true };
    },
    [incidents, currentUserRole, addAuditEntry]
  );

  const approveRecovery = useCallback(
    (actionId: string, decision: 'approved' | 'rejected' | 'changes_requested', note = ''): { ok: boolean; error?: string } => {
      if (!canApprove) {
        return { ok: false, error: `Role "${currentUserRole}" is not authorized to approve recovery actions.` };
      }
      const act = recoveryActions.find((a) => a.id === actionId);
      if (!act) return { ok: false, error: 'Action not found' };

      setRecoveryActions((prev) =>
        prev.map((a) =>
          a.id === actionId
            ? {
                ...a,
                approvalStatus: decision,
                approver: currentUserRole,
                executionStatus: decision === 'approved' ? 'queued' : 'awaiting_approval',
              }
            : a
        )
      );

      addAuditEntry({
        actor: currentUserRole,
        role: currentUserRole,
        action: `RECOVERY_${decision.toUpperCase()}`,
        target: actionId,
        environmentId: act.environmentId,
        reason: note || `Decision: ${decision}`,
        result: 'success',
        isSimulated: act.isSimulated,
      });

      if (decision === 'approved') {
        setSimulationStep(8);
      }
      return { ok: true };
    },
    [canApprove, currentUserRole, recoveryActions, addAuditEntry]
  );

  const executeRecovery = useCallback(
    (actionId: string) => {
      const act = recoveryActions.find((a) => a.id === actionId);
      if (!act || !canExecuteRecovery) return;
      if (act.requiresApproval && act.approvalStatus !== 'approved') return;

      // Mark executing -> completed -> verified
      setRecoveryActions((prev) =>
        prev.map((a) =>
          a.id === actionId
            ? {
                ...a,
                executionStatus: 'completed',
                verificationStatus: 'passed',
                verificationChecks: a.verificationChecks.map((vc) => ({ ...vc, passed: true })),
              }
            : a
        )
      );

      // Update incident verification & resolve
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === act.incidentId
            ? {
                ...inc,
                verificationStatus: 'passed',
                status: 'Resolved',
                updatedAt: new Date().toISOString(),
                timeline: [
                  ...inc.timeline,
                  {
                    id: `tl-exec-${Date.now()}`,
                    timestamp: nowTime(),
                    actor: currentUserRole,
                    role: currentUserRole,
                    action: `Executed recovery ${act.id}`,
                    result: 'Completed',
                    category: 'recovery',
                  },
                  {
                    id: `tl-ver-${Date.now() + 1}`,
                    timestamp: nowTime(),
                    actor: 'Sentinel Verifier',
                    role: 'System',
                    action: 'Post-action verification passed (all checks green)',
                    result: 'Healthy',
                    category: 'verification',
                  },
                ],
              }
            : inc
        )
      );

      // Restore environment health
      if (act.environmentId === 'dev-sandbox') {
        setContainers((prev) =>
          prev.map((c) => (c.environmentId === 'dev-sandbox' ? { ...c, status: 'healthy', healthCheck: 'passing', cpu: 22 } : c))
        );
        setApplications((prev) =>
          prev.map((a) => (a.environmentId === 'dev-sandbox' ? { ...a, status: 'healthy', errorRatePct: 0.02, p95LatencyMs: 58 } : a))
        );
        setTopologyNodes((prev) =>
          prev.map((n) => (n.environmentId === 'dev-sandbox' ? { ...n, status: 'healthy', latencyMs: 42, errorRatePct: 0.0 } : n))
        );
        setSimulationStep(11);
      } else {
        setHosts((prev) => prev.map((h) => (h.environmentId === act.environmentId ? { ...h, status: 'healthy' } : h)));
        setContainers((prev) => prev.map((c) => (c.environmentId === act.environmentId ? { ...c, status: 'healthy', cpu: 40 } : c)));
        setApplications((prev) => prev.map((a) => (a.environmentId === act.environmentId ? { ...a, status: 'healthy', errorRatePct: 0.05, p95LatencyMs: 92 } : a)));
        setTopologyNodes((prev) => prev.map((n) => (n.environmentId === act.environmentId ? { ...n, status: 'healthy' } : n)));
      }

      setLiveEvents((prev) => [
        {
          id: `ev-rec-${Date.now()}`,
          timestamp: nowTime(),
          severity: 'info',
          service: act.targetResource,
          environmentId: act.environmentId,
          description: `Recovery ${act.id} executed & verified. Service returned to healthy state.`,
          targetPage: 'recovery',
          targetId: act.id,
          isSimulated: act.isSimulated,
        },
        ...prev,
      ]);

      addAuditEntry({
        actor: currentUserRole,
        role: currentUserRole,
        action: 'EXECUTE_AND_VERIFY_RECOVERY',
        target: act.id,
        environmentId: act.environmentId,
        reason: act.reason,
        result: 'success',
        isSimulated: act.isSimulated,
      });
    },
    [recoveryActions, canExecuteRecovery, currentUserRole, addAuditEntry]
  );

  const togglePolicy = useCallback((policyId: string) => {
    setPolicies((prev) => prev.map((p) => (p.id === policyId ? { ...p, enabled: !p.enabled } : p)));
  }, []);

  const addPolicy = useCallback(
    (policy: Omit<AutomationPolicy, 'id' | 'lastTriggered' | 'executionCount' | 'successRatePct'>) => {
      setPolicies((prev) => [
        {
          ...policy,
          id: `pol-${Date.now()}`,
          lastTriggered: 'Never',
          executionCount: 0,
          successRatePct: 100,
        },
        ...prev,
      ]);
    },
    []
  );

  const configureIntegration = useCallback((id: string, credential: string) => {
    const masked = `${credential.slice(0, 4)}••••••••${credential.slice(-4)}`;
    setIntegrations((prev) =>
      prev.map((int) =>
        int.id === id
          ? { ...int, status: 'Connected', lastCheck: 'Just now', maskedCredential: masked, connectedResourcesCount: int.connectedResourcesCount || 2 }
          : int
      )
    );
  }, []);

  const disconnectIntegration = useCallback((id: string) => {
    setIntegrations((prev) =>
      prev.map((int) => (int.id === id ? { ...int, status: 'Disconnected', lastCheck: 'Disconnected' } : int))
    );
  }, []);

  return (
    <SentinelContext.Provider
      value={{
        activePage,
        setActivePage,
        activeEnvironment,
        setActiveEnvironment,
        activeApplicationId,
        setActiveApplicationId,
        currentUserRole,
        setCurrentUserRole,
        selectedIncidentId,
        setSelectedIncidentId,
        searchQuery,
        setSearchQuery,
        globalTimeRange,
        setGlobalTimeRange,
        hosts,
        containers,
        applications,
        topologyNodes,
        topologyEdges,
        incidents,
        recoveryActions,
        logs,
        traces,
        policies,
        team,
        integrations,
        auditLog,
        liveEvents,
        scenarios: SIMULATION_SCENARIOS,
        k8sClusters,
        k8sNodes,
        k8sPods,
        k8sWorkloads,
        k8sEvents,
        vulnerabilities,
        exceptions,
        dashboards,
        setDashboards,
        activeSimulationId,
        simulationStep,
        startSimulation,
        stopSimulation,
        resetSimulationEnvironment,
        transitionIncident,
        approveRecovery,
        executeRecovery,
        togglePolicy,
        addPolicy,
        configureIntegration,
        disconnectIntegration,
        addAuditEntry,
        canApprove,
        canExecuteRecovery,
        canManagePolicies,
        canRunSimulation,
      }}
    >
      {children}
    </SentinelContext.Provider>
  );
};

export const useSentinel = () => {
  const ctx = useContext(SentinelContext);
  if (!ctx) throw new Error('useSentinel must be used within SentinelProvider');
  return ctx;
};
