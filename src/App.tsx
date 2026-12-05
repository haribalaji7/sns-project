import React from 'react';
import { SentinelProvider, useSentinel } from './context/SentinelContext';
import { AppShell } from './components/AppShell';
import { CommandCenter } from './pages/CommandCenter';
import { DashboardsPage } from './pages/DashboardsPage';
import { InfrastructureExplorer } from './pages/InfrastructureExplorer';
import { KubernetesWorkspace } from './pages/KubernetesWorkspace';
import { LiveObservability } from './pages/LiveObservability';
import { ServiceTopology } from './pages/ServiceTopology';
import { IncidentManagement } from './pages/IncidentManagement';
import { AIInvestigation } from './pages/AIInvestigation';
import { RecoveryCenter } from './pages/RecoveryCenter';
import { CapacityIntelligence } from './pages/CapacityIntelligence';
import { AutomationPolicies } from './pages/AutomationPolicies';
import { TeamResponders } from './pages/TeamResponders';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { AuditHistory } from './pages/AuditHistory';
import { SimulationLab } from './pages/SimulationLab';
import { SecurityProtectPage } from './pages/SecurityProtectPage';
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
    case 'tracing':
      return <LiveObservability />;
    case 'topology':
    case 'services':
      return <ServiceTopology />;
    case 'problems':
    case 'incidents':
      return <IncidentManagement />;
    case 'ai-investigation':
      return <AIInvestigation />;
    case 'recovery':
    case 'approvals':
      return <RecoveryCenter />;
    case 'capacity':
      return <CapacityIntelligence />;
    case 'policies':
    case 'notifications':
      return <AutomationPolicies />;
    case 'team':
      return <TeamResponders />;
    case 'history':
    case 'change-history':
      return <AuditHistory mode="history" />;
    case 'integrations':
    case 'environments':
      return <IntegrationsPage />;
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
    case 'settings':
      return <SettingsPage />;
    default:
      return <CommandCenter />;
  }
};

export function App() {
  return (
    <SentinelProvider>
      <AppShell>
        <PageRouter />
      </AppShell>
    </SentinelProvider>
  );
}

export default App;
