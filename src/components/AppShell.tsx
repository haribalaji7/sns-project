import React, { useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Bell,
  Bot,
  Boxes,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  FlaskConical,
  GitBranch,
  GitCommit,
  Globe,
  HelpCircle,
  History,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  Plug,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import { ENVIRONMENTS } from '../data/mockData';
import type { EnvironmentId, NavPage, UserRole } from '../types/sentinel';

interface NavItem {
  id: NavPage;
  label: string;
  icon: React.ElementType;
  section: string;
}

const NAV_ITEMS: NavItem[] = [
  // Observe
  { id: 'command-center', label: 'Overview', icon: LayoutDashboard, section: 'Observe' },
  { id: 'dashboards', label: 'Dashboards', icon: LayoutGrid, section: 'Observe' },
  { id: 'problems', label: 'Problems', icon: AlertOctagon, section: 'Observe' },
  { id: 'root-cause-analysis', label: 'Root Cause Analysis', icon: BrainCircuit, section: 'Observe' },
  { id: 'topology', label: 'Services & Topology', icon: GitBranch, section: 'Observe' },
  { id: 'infrastructure', label: 'Infrastructure', icon: Server, section: 'Observe' },
  { id: 'kubernetes', label: 'Kubernetes', icon: Boxes, section: 'Observe' },
  { id: 'logs', label: 'Logs', icon: FileText, section: 'Observe' },
  { id: 'tracing', label: 'Distributed Tracing', icon: GitCommit, section: 'Observe' },

  // Protect
  { id: 'vulnerabilities', label: 'Vulnerabilities', icon: ShieldAlert, section: 'Protect' },
  { id: 'security-findings', label: 'Security Findings', icon: Lock, section: 'Protect' },
  { id: 'config-risks', label: 'Configuration Risks', icon: Sliders, section: 'Protect' },
  { id: 'compliance', label: 'Compliance Overview', icon: ShieldCheck, section: 'Protect' },

  // Operate
  { id: 'incidents', label: 'Incidents', icon: Activity, section: 'Operate' },
  { id: 'ai-investigation', label: 'AI Investigation', icon: Bot, section: 'Operate' },
  { id: 'recovery', label: 'Recovery Center', icon: ShieldCheck, section: 'Operate' },
  { id: 'policies', label: 'Automation Rules', icon: Sliders, section: 'Operate' },
  { id: 'capacity', label: 'Capacity Planning', icon: TrendingUp, section: 'Operate' },
  { id: 'change-history', label: 'Change History', icon: History, section: 'Operate' },
  { id: 'simulation-lab', label: 'Simulation Lab', icon: FlaskConical, section: 'Operate' },
  { id: 'adaption', label: 'Adaption Labs AI', icon: Sparkles, section: 'Operate' },

  // Manage
  { id: 'environments', label: 'Environments', icon: Globe, section: 'Manage' },
  { id: 'integrations', label: 'Connections', icon: Plug, section: 'Manage' },
  { id: 'team', label: 'Teams & Responders', icon: Users, section: 'Manage' },
  { id: 'approvals', label: 'Approvals', icon: ShieldCheck, section: 'Manage' },
  { id: 'notifications', label: 'Notifications', icon: Bell, section: 'Manage' },
  { id: 'audit', label: 'Audit Logs', icon: History, section: 'Manage' },
  { id: 'settings', label: 'Settings', icon: Settings, section: 'Manage' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activePage,
    setActivePage,
    activeEnvironment,
    setActiveEnvironment,
    activeApplicationId,
    setActiveApplicationId,
    currentUserRole,
    setCurrentUserRole,
    searchQuery,
    setSearchQuery,
    globalTimeRange,
    setGlobalTimeRange,
    applications,
    incidents,
    recoveryActions,
    anomalyAlerts,
    liveEvents,
    hosts,
    containers,
    logs,
    setSelectedIncidentId,
    testShoppingConnection,
    shopStatus,
  } = useSentinel();

  const [collapsed, setCollapsed] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const isExpanded = !collapsed || hoveredNav;

  const currentEnv = ENVIRONMENTS.find((e) => e.id === activeEnvironment)!;
  const activeIncidentsCount = incidents.filter(
    (i) => i.environmentId === activeEnvironment && i.status !== 'Resolved' && i.status !== 'Cancelled'
  ).length;
  const pendingApprovalsCount = recoveryActions.filter(
    (r) => r.environmentId === activeEnvironment && r.approvalStatus === 'pending'
  ).length;
  const globalPendingApprovalsCount = recoveryActions.filter(
    (r) => r.approvalStatus === 'pending'
  ).length;
  const activeAlertsCount = anomalyAlerts.filter((a) => a.status === 'active').length;

  const envApps = applications.filter((a) => a.environmentId === activeEnvironment);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#090B10] text-[#E6EDF3]">
      {/* Left Collapsible Sidebar (auto-expands on mouse hover when collapsed) */}
      <aside
        onMouseEnter={() => collapsed && setHoveredNav(true)}
        onMouseLeave={() => setHoveredNav(false)}
        className={`flex flex-col border-r border-[#1E2430] bg-[#0B0E14] transition-all duration-200 ${isExpanded ? 'w-60' : 'w-16'
          }`}
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between border-b border-[#1E2430] px-3.5">
          {isExpanded && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-indigo-600/20 border border-indigo-500/40 text-indigo-400">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-wider text-white">SENTINEL AI</div>
                <div className="text-[10px] font-mono text-slate-400">OPS COMMAND v2.4</div>
              </div>
            </div>
          )}
          {!isExpanded && (
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-md bg-indigo-600/20 border border-indigo-500/40 text-indigo-400">
              <Cpu className="h-4 w-4" />
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="rounded p-1 text-slate-400 hover:bg-[#161B24] hover:text-white"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const showSection = isExpanded && (idx === 0 || NAV_ITEMS[idx - 1].section !== item.section);

            return (
              <React.Fragment key={item.id}>
                {showSection && (
                  <div className="px-2.5 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {item.section}
                  </div>
                )}
                <button
                  onClick={() => setActivePage(item.id)}
                  className={`group relative flex w-full items-center justify-between rounded px-2.5 py-1.5 text-xs font-medium transition-all duration-150 ${isActive
                      ? 'bg-[#246BFD]/15 text-white border border-[#246BFD]/40'
                      : 'text-slate-400 hover:bg-[#161B26] hover:text-white hover:translate-x-0.5 border border-transparent'
                    }`}
                  title={!isExpanded ? item.label : undefined}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r bg-[#246BFD]" />
                  )}
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className={`h-4 w-4 shrink-0 transition-colors ${isActive ? 'text-[#60A5FA]' : 'text-slate-400 group-hover:text-[#60A5FA]'}`} />
                    {isExpanded && <span className="truncate">{item.label}</span>}
                  </div>
                  {!collapsed && item.id === 'incidents' && activeIncidentsCount > 0 && (
                    <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-400">
                      {activeIncidentsCount}
                    </span>
                  )}
                  {!collapsed && item.id === 'recovery' && pendingApprovalsCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                      {pendingApprovalsCount}
                    </span>
                  )}
                  {!collapsed && item.id === 'approvals' && globalPendingApprovalsCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                      {globalPendingApprovalsCount}
                    </span>
                  )}
                  {!collapsed && item.id === 'root-cause-analysis' && activeAlertsCount > 0 && (
                    <span className="rounded-full bg-[#2DD4BF]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2DD4BF]">
                      {activeAlertsCount}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Environment Indicator Footer */}
        {!collapsed && (
          <div className="border-t border-[#1E2430] p-3">
            <div className={`rounded-md border px-2.5 py-2 text-[11px] ${currentEnv.isSimulated
                ? 'border-violet-500/30 bg-violet-500/10 text-violet-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              }`}>
              <div className="flex items-center justify-between font-semibold">
                <span>{currentEnv.shortName}</span>
                <span className="font-mono text-[10px] uppercase">
                  {currentEnv.isSimulated ? 'SIMULATED' : 'CONNECTED'}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] opacity-80 truncate">{currentEnv.region}</div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Command Bar */}
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#1E2430] bg-[#0B0E14] px-4 gap-3 overflow-x-auto">
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Environment Selector */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] text-slate-500 hidden sm:inline">Env</span>
              <select
                value={activeEnvironment}
                onChange={(e) => {
                  setActiveEnvironment(e.target.value as EnvironmentId);
                  setActiveApplicationId('all');
                }}
                className="h-7 rounded border border-[#242C3A] bg-[#131822] px-2 text-xs font-medium text-slate-200 focus:border-[#246BFD] focus:outline-none"
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Application Selector */}
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] text-slate-500">App</span>
              <select
                value={activeApplicationId}
                onChange={(e) => setActiveApplicationId(e.target.value)}
                className="h-7 rounded border border-[#242C3A] bg-[#131822] px-2 text-xs font-medium text-slate-200 focus:border-[#246BFD] focus:outline-none"
              >
                <option value="all">All Apps ({envApps.length})</option>
                {envApps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Global Search */}
            <div className="relative hidden lg:block w-48 xl:w-64 shrink-0">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search hosts, incidents, logs..."
                className="h-7 w-full rounded border border-[#242C3A] bg-[#131822] pl-8 pr-6 text-xs text-slate-200 placeholder-slate-500 focus:border-[#246BFD] focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  title="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              {searchQuery.trim().length > 0 && (
                <div className="absolute left-0 mt-1.5 w-80 rounded-lg border border-[#242C3A] bg-[#11151E] p-2 shadow-2xl z-50 space-y-1 max-h-72 overflow-y-auto">
                  {[
                    ...incidents
                      .filter((i) => i.environmentId === activeEnvironment && (i.id.toLowerCase().includes(searchQuery.toLowerCase()) || i.title.toLowerCase().includes(searchQuery.toLowerCase())))
                      .slice(0, 3)
                      .map((i) => ({ kind: 'Incident', label: `${i.id}: ${i.title}`, page: 'incidents' as NavPage, incId: i.id })),
                    ...hosts
                      .filter((h) => h.environmentId === activeEnvironment && h.name.toLowerCase().includes(searchQuery.toLowerCase()))
                      .slice(0, 3)
                      .map((h) => ({ kind: 'Host', label: `${h.name} (${h.ip})`, page: 'infrastructure' as NavPage })),
                    ...containers
                      .filter((c) => c.environmentId === activeEnvironment && c.name.toLowerCase().includes(searchQuery.toLowerCase()))
                      .slice(0, 3)
                      .map((c) => ({ kind: 'Container', label: c.name, page: 'infrastructure' as NavPage })),
                    ...logs
                      .filter((l) => l.environmentId === activeEnvironment && (l.message.toLowerCase().includes(searchQuery.toLowerCase()) || l.service.toLowerCase().includes(searchQuery.toLowerCase())))
                      .slice(0, 3)
                      .map((l) => ({ kind: 'Log', label: `${l.service}: ${l.message}`, page: 'logs' as NavPage })),
                  ].map((res, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        if ('incId' in res && typeof res.incId === 'string') setSelectedIncidentId(res.incId);
                        setActivePage(res.page);
                        setSearchQuery('');
                      }}
                      className="w-full text-left rounded px-2 py-1.5 text-xs hover:bg-[#1B2230] flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-slate-200">{res.label}</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#60A5FA]">{res.kind}</span>
                    </button>
                  ))}
                  {[
                    ...incidents.filter((i) => i.environmentId === activeEnvironment && (i.id.toLowerCase().includes(searchQuery.toLowerCase()) || i.title.toLowerCase().includes(searchQuery.toLowerCase()))),
                    ...hosts.filter((h) => h.environmentId === activeEnvironment && h.name.toLowerCase().includes(searchQuery.toLowerCase())),
                    ...containers.filter((c) => c.environmentId === activeEnvironment && c.name.toLowerCase().includes(searchQuery.toLowerCase())),
                    ...logs.filter((l) => l.environmentId === activeEnvironment && (l.message.toLowerCase().includes(searchQuery.toLowerCase()) || l.service.toLowerCase().includes(searchQuery.toLowerCase()))),
                  ].length === 0 && (
                      <div className="py-3 text-center text-xs text-slate-500">No matches in {currentEnv.shortName}</div>
                    )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Navbar Shortcut: Root Cause Analysis */}
            <button
              type="button"
              onClick={() => setActivePage('root-cause-analysis')}
              className={`inline-flex h-7 items-center gap-1.5 rounded border px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${activePage === 'root-cause-analysis'
                  ? 'border-[#2DD4BF]/50 bg-[#2DD4BF]/15 text-[#2DD4BF]'
                  : 'border-[#242C3A] bg-[#131822] text-slate-200 hover:border-[#2DD4BF]/40 hover:text-[#2DD4BF]'
                }`}
              title="Open Intelligent Root Cause Analysis"
            >
              <BrainCircuit className="h-3.5 w-3.5 text-[#2DD4BF]" />
              <span>Root Cause Analysis</span>
              {activeAlertsCount > 0 && (
                <span className="rounded-full bg-[#2DD4BF]/20 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-[#2DD4BF]">
                  {activeAlertsCount}
                </span>
              )}
            </button>

            {/* Global Time-Range Selector */}
            <select
              value={globalTimeRange}
              onChange={(e) => setGlobalTimeRange(e.target.value as '15m' | '1h' | '6h' | '24h' | '7d')}
              className="hidden sm:block h-7 rounded border border-[#242C3A] bg-[#131822] px-2 text-[11px] font-mono text-slate-300 focus:border-[#246BFD] focus:outline-none shrink-0"
              title="Global Time Range"
            >
              <option value="15m">Last 15m</option>
              <option value="1h">Last 1h</option>
              <option value="6h">Last 6h</option>
              <option value="24h">Last 24h</option>
              <option value="7d">Last 7d</option>
            </select>

            <button
              onClick={() => {
                if (shopStatus === 'Connected' || shopStatus === 'Connection failed') {
                  testShoppingConnection();
                } else {
                  setGlobalTimeRange(globalTimeRange);
                }
              }}
              className="hidden sm:flex h-7 w-7 items-center justify-center rounded border border-[#242C3A] bg-[#131822] text-slate-400 hover:text-white shrink-0"
              title="Refresh telemetry"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            {/* Live Connection Indicator */}
            <div className="hidden sm:flex h-7 items-center gap-1.5 rounded border border-[#1E2430] bg-[#11151E] px-2.5 text-[11px] whitespace-nowrap shrink-0">
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${currentEnv.isSimulated ? 'bg-violet-400' : 'bg-emerald-400'
                  }`}
              />
              <span className="font-mono text-slate-300">
                {currentEnv.isSimulated ? 'SIMULATED' : 'LIVE'}
              </span>
            </div>

            {/* Notification Centre */}
            <div className="relative shrink-0">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative flex h-7 w-7 items-center justify-center rounded border border-[#242C3A] bg-[#131822] text-slate-400 hover:text-white"
                title="Notifications"
              >
                <Bell className="h-3.5 w-3.5" />
                {liveEvents.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#246BFD] text-[9px] font-bold text-white">
                    {liveEvents.length}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-[#242C3A] bg-[#11151E] p-3 shadow-2xl z-50">
                  <div className="flex items-center justify-between border-b border-[#1E2430] pb-2 mb-2">
                    <span className="text-xs font-semibold text-white">Notification Centre</span>
                    <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-white">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {liveEvents.slice(0, 6).map((ev) => (
                      <button
                        key={ev.id}
                        onClick={() => {
                          setActivePage(ev.targetPage);
                          setShowNotifications(false);
                        }}
                        className="w-full text-left rounded border border-[#1E2430] bg-[#0B0E14] p-2 hover:border-indigo-500/40"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span>{ev.service}</span>
                          <span>{ev.timestamp}</span>
                        </div>
                        <div className="mt-1 text-xs text-slate-200">{ev.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Help */}
            <button
              onClick={() => setShowHelp(true)}
              className="flex h-7 w-7 items-center justify-center rounded border border-[#242C3A] bg-[#131822] text-slate-400 hover:text-white shrink-0"
              title="Platform Help"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            {/* User Profile & Role Switcher */}
            <div className="flex items-center gap-2 border-l border-[#1E2430] pl-2.5 whitespace-nowrap shrink-0">
              <span className="hidden xl:inline text-xs font-medium text-slate-200">Marcus Vance</span>
              <select
                value={currentUserRole}
                onChange={(e) => setCurrentUserRole(e.target.value as UserRole)}
                className="h-7 rounded border border-[#246BFD]/40 bg-[#246BFD]/10 px-2 text-[11px] font-medium text-[#60A5FA] focus:outline-none"
                title="Switch active RBAC role"
              >
                <option value="Incident Commander">Incident Commander</option>
                <option value="Technical Responder">Technical Responder</option>
                <option value="Approver">Approver</option>
                <option value="Observer">Observer</option>
              </select>
            </div>
          </div>
        </header>

        {/* Simulated Environment Banner */}
        {currentEnv.isSimulated && (
          <div className="flex items-center justify-between bg-violet-950/50 border-b border-violet-500/30 px-4 py-1.5 text-xs text-violet-200">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-3.5 w-3.5 text-violet-400" />
              <span>
                <strong>SIMULATED ENVIRONMENT:</strong> You are viewing <code className="font-mono text-violet-300">dev-sandbox</code>. Telemetry and incidents here are isolated for demonstration.
              </span>
            </div>
            <button
              onClick={() => setActivePage('simulation-lab')}
              className="rounded bg-violet-500/20 px-2 py-0.5 text-[11px] font-medium text-violet-200 hover:bg-violet-500/30"
            >
              Open Simulation Lab
            </button>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[#242C3A] bg-[#11151E] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
              <h3 className="text-sm font-semibold text-white">SENTINEL AI — Quick Operations Guide</h3>
              <button onClick={() => setShowHelp(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <p><strong>1. Environment Separation:</strong> Production (<code className="font-mono">prod-us-east</code>) is strictly protected from fault injection. Use <code className="font-mono">dev-sandbox</code> for the Simulation Lab.</p>
              <p><strong>2. Incident Lifecycle:</strong> Incidents cannot be marked <em>Resolved</em> until post-action verification passes.</p>
              <p><strong>3. Role-Based Access:</strong> Switch your active role in the top-right bar to test permission enforcement (e.g., Observers cannot approve or execute recovery actions).</p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setShowHelp(false)}
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
