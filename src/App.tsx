import React from 'react';
import { SentinelProvider } from './context/SentinelContext';
import { useSentinel } from './context/sentinelHooks';
import { AdaptionProvider } from './context/AdaptionContext';
import { AppShell } from './components/AppShell';
import { CommandCenter } from './pages/CommandCenter';
import { DashboardsPage } from './pages/DashboardsPage';
import { InfrastructureExplorer } from './pages/InfrastructureExplorer';
import { KubernetesWorkspace } from './pages/KubernetesWorkspace';
import { LiveObservability } from './pages/LiveObservability';
import { ServiceTopology } from './pages/ServiceTopology';
import { IncidentManagement } from './pages/IncidentManagement';
import { AIInvestigation } from './pages/AIInvestigation';
import { RootCauseAnalysisPage } from './pages/RootCauseAnalysisPage';
import { RecoveryCenter } from './pages/RecoveryCenter';
import { CapacityIntelligence } from './pages/CapacityIntelligence';
import { AutomationPolicies } from './pages/AutomationPolicies';
import { TeamResponders } from './pages/TeamResponders';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { AuditHistory } from './pages/AuditHistory';
import { SimulationLab } from './pages/SimulationLab';
import { SecurityProtectPage } from './pages/SecurityProtectPage';
import { AdaptionWorkspace } from './pages/AdaptionWorkspace';
import { SettingsPage } from './pages/SettingsPage';

const PageRouter: React.FC = () => {
  const { activePage } = useSentinel();

  switch (activePage) {
    case 'command-center':
      return <CommandCenter />;
    case 'dashboards':
      return <DashboardsPage />;
    case 'infrastructure':
      return <InfrastructureExplorer />;
    case 'kubernetes':
      return <KubernetesWorkspace />;
    case 'observability':
    case 'logs':
      return <LiveObservability defaultTab="logs" />;
    case 'tracing':
      return <LiveObservability defaultTab="traces" />;
    case 'topology':
    case 'services':
      return <ServiceTopology />;
    case 'problems':
      return <IncidentManagement mode="problems" />;
    case 'incidents':
      return <IncidentManagement mode="incidents" />;
    case 'ai-investigation':
      return <AIInvestigation />;
    case 'root-cause-analysis':
      return <RootCauseAnalysisPage />;
    case 'recovery':
      return <RecoveryCenter mode="recovery" />;
    case 'approvals':
      return <RecoveryCenter mode="approvals" />;
    case 'capacity':
      return <CapacityIntelligence />;
    case 'policies':
      return <AutomationPolicies mode="policies" />;
    case 'notifications':
      return <AutomationPolicies mode="notifications" />;
    case 'team':
      return <TeamResponders />;
    case 'history':
    case 'change-history':
      return <AuditHistory mode="history" />;
    case 'integrations':
      return <IntegrationsPage mode="connections" />;
    case 'environments':
      return <IntegrationsPage mode="environments" />;
    case 'audit':
      return <AuditHistory mode="audit" />;
    case 'vulnerabilities':
      return <SecurityProtectPage mode="vulnerabilities" />;
    case 'security-findings':
      return <SecurityProtectPage mode="security-findings" />;
    case 'config-risks':
      return <SecurityProtectPage mode="config-risks" />;
    case 'compliance':
      return <SecurityProtectPage mode="compliance" />;
    case 'simulation-lab':
      return <SimulationLab />;
    case 'adaption':
      return <AdaptionWorkspace />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <CommandCenter />;
  }
};

export function App() {
  return (
    <SentinelProvider>
      <AdaptionProvider>
        <AppShell>
          <PageRouter />
        </AppShell>
      </AdaptionProvider>
    </SentinelProvider>
  );
}

export default App;
