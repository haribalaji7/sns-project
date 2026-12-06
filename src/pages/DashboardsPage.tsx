import React, { useEffect, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudCheck,
  FileText,
  HelpCircle,
  LayoutGrid,
  LayoutPanelTop,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radar,
  RotateCw,
  Settings,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useSentinel } from '../context/sentinelHooks';
import { AnomalyDetectionPanel } from '../components/AnomalyDetectionPanel';
import { DashboardKpiRow } from '../components/dashboard/DashboardKpiRow';
import { TrendsInMotionCard } from '../components/dashboard/TrendsInMotionCard';
import { CoffeeCommitsScatter } from '../components/dashboard/CoffeeCommitsScatter';
import { TrackProgressColumn } from '../components/dashboard/TrackProgressColumn';
import { IndustryStackedBar } from '../components/dashboard/IndustryStackedBar';
import { ObservabilityHeatmap } from '../components/dashboard/ObservabilityHeatmap';
import { SelectableWidgetCard } from '../components/dashboard/SelectableWidgetCard';

type LiveTileKind = 'cpu' | 'memory' | 'latency' | 'pods';

interface CustomTile {
  id: string;
  title: string;
  kind: LiveTileKind;
  accent: string;
}

const TIMEFRAMES = [
  'Last 15 minutes',
  'Last 1 hour',
  'Last 2 hours',
  'Last 6 hours',
  'Last 24 hours',
  'Last 7 days',
];

const REFRESH_OPTIONS: Array<{ label: string; ms: number | null }> = [
  { label: '5s', ms: 5000 },
  { label: '15s', ms: 15000 },
  { label: '30s', ms: 30000 },
  { label: '1m', ms: 60000 },
  { label: '5m', ms: 300000 },
  { label: 'Off', ms: null },
];

export const DashboardsPage: React.FC = () => {
  const {
    dashboards,
    setDashboards,
    setActivePage,
    liveTelemetry,
    telemetryHistory,
    refreshLiveTelemetry,
    opsAgentStatus,
    containers,
    k8sPods,
    incidents,
    anomalyAlerts,
  } = useSentinel();

  const [activeBoardId, setActiveBoardId] = useState<string>('getting-started');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>('chart-cloud-migration');
  const [titleOverrides, setTitleOverrides] = useState<Record<string, string>>({});
  const [wideCardIds, setWideCardIds] = useState<Record<string, boolean>>({});

  const [timeframe, setTimeframe] = useState<string>('Last 2 hours');
  const [timeframeOpen, setTimeframeOpen] = useState<boolean>(false);
  const [metricOffset, setMetricOffset] = useState<number>(0);

  const [refreshInterval, setRefreshInterval] = useState<string>('5s');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshMenuOpen, setRefreshMenuOpen] = useState<boolean>(false);

  const [templateMode, setTemplateMode] = useState<'all' | 'k8s' | 'api'>('all');
  const [templateMenuOpen, setTemplateMenuOpen] = useState<boolean>(false);

  const [boardDropdownOpen, setBoardDropdownOpen] = useState<boolean>(false);
  const [newDashMenuOpen, setNewDashMenuOpen] = useState<boolean>(false);
  const [showNewDashModal, setShowNewDashModal] = useState<boolean>(false);
  const [newDashName, setNewDashName] = useState<string>('');
  const [showHelpTip, setShowHelpTip] = useState<boolean>(false);
  const [showAddWidgetModal, setShowAddWidgetModal] = useState<boolean>(false);
  const [newTileTitle, setNewTileTitle] = useState<string>('');
  const [newTileKind, setNewTileKind] = useState<LiveTileKind>('cpu');
  const [customTiles, setCustomTiles] = useState<CustomTile[]>([]);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [showAnomalyDrawer, setShowAnomalyDrawer] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  // Real auto-refresh polling timer synced to Refresh dropdown
  useEffect(() => {
    const matched = REFRESH_OPTIONS.find((opt) => opt.label === refreshInterval);
    if (!matched || matched.ms === null) return undefined;

    const timer = window.setInterval(() => {
      refreshLiveTelemetry();
    }, matched.ms);
    return () => window.clearInterval(timer);
  }, [refreshInterval, refreshLiveTelemetry]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshLiveTelemetry();
    setIsRefreshing(false);
    notify('Live telemetry synced');
  };

  const handleToggleExpand = (id: string) => {
    setWideCardIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeIncidentsCount = incidents.filter(
    (i) => i.status !== 'Resolved' && i.status !== 'Cancelled'
  ).length;

  const activeCustomDashboard = dashboards.find((d) => d.id === activeBoardId);
  const activeBoardTitle =
    activeBoardId === 'getting-started'
      ? 'Getting started with Dashboards'
      : activeCustomDashboard?.name ?? 'Getting started with Dashboards';

  const handleRenameWidget = (id: string, nextTitle: string) => {
    setTitleOverrides((prev) => ({ ...prev, [id]: nextTitle }));
    notify(`Renamed widget to "${nextTitle}"`);
  };

  const handleDuplicateWidget = (id: string) => {
    const labelMap: Record<string, string> = {
      'kpi-pie': 'Distribution Pie (Copy)',
      'kpi-wave': 'Live Agent Pulse (Copy)',
      'kpi-honeycomb': 'Cluster Honeycomb (Copy)',
      'kpi-metric': 'Workloads Metric (Copy)',
      'kpi-gauge': 'Availability Gauge (Copy)',
      'kpi-sparkline': 'Live Throughput (Copy)',
      'chart-trends': 'Trends in motion (Copy)',
      'chart-scatter': 'Coffee vs. Commits (Copy)',
      'progress-races': 'Season Progress (Copy)',
      'map-f1': 'Edge Hubs (Copy)',
      'chart-cloud-migration': 'Cloud Migration Stats (Copy)',
      'chart-heatmap': 'Observability Spend (Copy)',
    };
    const kindMap: Record<string, LiveTileKind> = {
      'kpi-pie': 'cpu',
      'kpi-metric': 'pods',
      'kpi-gauge': 'memory',
      'kpi-sparkline': 'latency',
    };
    const newId = `custom-${Date.now()}`;
    setCustomTiles((prev) => [
      ...prev,
      {
        id: newId,
        title: titleOverrides[id] ?? labelMap[id] ?? 'Live Telemetry Tile',
        kind: kindMap[id] ?? 'cpu',
        accent: '#2DD4BF',
      },
    ]);
    setSelectedWidgetId(newId);
    notify('Widget duplicated to canvas');
  };

  const handleResetWidget = (id: string) => {
    setTitleOverrides((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setWideCardIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    notify('Widget view reset');
  };

  const handleCreateDashboard = () => {
    const name = newDashName.trim() || `Analytics Board ${dashboards.length + 1}`;
    const id = `dash-${Date.now()}`;
    setDashboards((prev) => [
      ...prev,
      {
        id,
        name,
        description: 'Custom live analytics & telemetry dashboard',
        updatedAt: 'Just now',
        widgets: [
          { id: `w-${Date.now()}-1`, title: 'Cluster Efficiency', type: 'kpi', size: 'md' },
          { id: `w-${Date.now()}-2`, title: 'Active Problems', type: 'problems', size: 'md' },
          { id: `w-${Date.now()}-3`, title: 'Kubernetes Nodes', type: 'kubernetes', size: 'md' },
          { id: `w-${Date.now()}-4`, title: 'Adaption AI RCA', type: 'ai', size: 'lg' },
        ],
      },
    ]);
    setActiveBoardId(id);
    setNewDashName('');
    setShowNewDashModal(false);
    notify(`Created "${name}"`);
  };

  const handleDuplicateActiveBoard = () => {
    const id = `dash-${Date.now()}`;
    const copyName = `${activeBoardTitle} (Copy)`;
    setDashboards((prev) => [
      ...prev,
      {
        id,
        name: copyName,
        description: 'Cloned from Ready-made live dashboard',
        updatedAt: 'Just now',
        widgets: [
          { id: `w-${Date.now()}-1`, title: 'System Health & Coverage', type: 'kpi', size: 'lg' },
          { id: `w-${Date.now()}-2`, title: 'Active Problems', type: 'problems', size: 'md' },
        ],
      },
    ]);
    setActiveBoardId(id);
    setNewDashMenuOpen(false);
    notify(`Duplicated "${copyName}"`);
  };

  const handleAddCustomTile = () => {
    const defaultNames: Record<LiveTileKind, string> = {
      cpu: 'Live Host CPU Utilization',
      memory: 'Live Host Memory Pressure',
      latency: 'Monolith API Health Latency',
      pods: 'Kubernetes Ready Pods',
    };
    const accentMap: Record<LiveTileKind, string> = {
      cpu: '#2DD4BF',
      memory: '#3B82F6',
      latency: '#EC4899',
      pods: '#8B5CF6',
    };
    const title = newTileTitle.trim() || defaultNames[newTileKind];
    const newId = `custom-${Date.now()}`;
    setCustomTiles((prev) => [
      ...prev,
      {
        id: newId,
        title,
        kind: newTileKind,
        accent: accentMap[newTileKind],
      },
    ]);
    setSelectedWidgetId(newId);
    setNewTileTitle('');
    setShowAddWidgetModal(false);
    notify(`Added "${title}" live widget`);
  };

  const renderLiveTileMetric = (kind: LiveTileKind): { value: string; subtitle: string } => {
    if (kind === 'cpu') {
      return {
        value: `${liveTelemetry?.host.cpuPct ?? 17}%`,
        subtitle: `Host ${liveTelemetry?.host.hostname ?? 'local'} • ${timeframe}`,
      };
    }
    if (kind === 'memory') {
      return {
        value: `${liveTelemetry?.host.memoryPct ?? 64}%`,
        subtitle: `${liveTelemetry?.host.freeMemGb ?? 2.4} GB free / ${liveTelemetry?.host.totalMemGb ?? 16} GB`,
      };
    }
    if (kind === 'latency') {
      return {
        value:
          liveTelemetry?.shop.latencyMs !== null && liveTelemetry?.shop.latencyMs !== undefined
            ? `${liveTelemetry.shop.latencyMs}ms`
            : '45ms',
        subtitle: `${liveTelemetry?.shop.service ?? 'monolith-api'} • ${
          liveTelemetry?.shop.healthy !== false ? '200 OK' : 'Degraded'
        }`,
      };
    }
    return {
      value: `${liveTelemetry?.k8s.readyPods ?? 9}/${liveTelemetry?.k8s.totalPods ?? 9}`,
      subtitle: `${liveTelemetry?.docker.runningCount ?? containers.length} Docker containers running`,
    };
  };

  return (
    <div
      onClick={() => {
        setTimeframeOpen(false);
        setRefreshMenuOpen(false);
        setBoardDropdownOpen(false);
        setNewDashMenuOpen(false);
        setTemplateMenuOpen(false);
      }}
      className="-m-4 md:-m-6 flex min-h-[calc(100%+2rem)] md:min-h-[calc(100%+3rem)] flex-col bg-[#121216] text-white"
    >
      {/* Top Sub-Header Bar (48px height, #141418, bottom border #26262E) */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#26262E] bg-[#141418] px-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            title={drawerOpen ? 'Collapse dashboards drawer' : 'Expand dashboards drawer'}
            className="flex h-7 w-7 items-center justify-center rounded text-[#A0A0B0] hover:bg-[#222229] hover:text-white"
          >
            {drawerOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          </button>
          <div className="flex h-6 w-6 items-center justify-center rounded bg-[#2DD4BF]/15 text-[#2DD4BF]">
            <LayoutGrid className="h-3.5 w-3.5" />
          </div>
          <h1 className="text-[14px] font-semibold tracking-tight text-white">Dashboards</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowNewDashModal(true);
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-l-[6px] border border-[#343440] bg-[#24242C] px-2.5 text-[12px] font-medium text-white hover:bg-[#2C2C36]"
            >
              <Plus className="h-3.5 w-3.5 text-[#E4E4EC]" />
              <span>New dashboard</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setNewDashMenuOpen((prev) => !prev);
              }}
              title="Dashboard creation options"
              className="inline-flex h-7 items-center justify-center rounded-r-[6px] border border-l-0 border-[#343440] bg-[#24242C] px-1.5 text-[#A0A0B0] hover:bg-[#2C2C36] hover:text-white"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {newDashMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-8 z-40 w-48 rounded-md border border-[#32323E] bg-[#1E1E24] py-1 shadow-xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    setNewDashMenuOpen(false);
                    setShowNewDashModal(true);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-[#E4E4EC] hover:bg-[#2A2A34]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  Blank dashboard
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateActiveBoard}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-[#E4E4EC] hover:bg-[#2A2A34]"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[#3B82F6]" />
                  Duplicate current view
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowHelpTip((prev) => !prev);
              }}
              title="Dashboard help"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#32323E] bg-[#1E1E24] text-[#A0A0B0] hover:border-[#424252] hover:text-white"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            {showHelpTip && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-8 z-40 w-72 rounded-lg border border-[#32323E] bg-[#19191E] p-3 text-[11px] text-[#C8C8D4] shadow-2xl"
              >
                <div className="mb-1 flex items-center justify-between font-semibold text-white">
                  <span>Live Telemetry Canvas</span>
                  <button
                    type="button"
                    onClick={() => setShowHelpTip(false)}
                    className="text-[#A0A0B0] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="leading-relaxed text-[#A0A0B0]">
                  Metrics stream live every {refreshInterval === 'Off' ? 'manual refresh' : refreshInterval} from Host OS, Docker Desktop containers, Kubernetes pods, and port 4000 health probes. Click any widget to move the{' '}
                  <span className="text-[#60A5FA]">#60A5FA</span> toolbar.
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body: Left Dashboard Drawer + Main Workspace Canvas */}
      <div className="flex flex-1 min-h-0">
        {drawerOpen && !zenMode && (
          <aside className="hidden md:flex w-[200px] shrink-0 flex-col border-r border-[#24242C] bg-[#141418] py-3">
            <button
              type="button"
              onClick={() => setActiveBoardId('getting-started')}
              className="mx-2 flex items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] font-medium text-[#E4E4EC] hover:bg-[#1E1E26]"
            >
              <FileText className="h-3.5 w-3.5 text-[#A0A0B0]" />
              <span>All dashboards</span>
            </button>

            <div className="mt-4 px-3.5 text-[11px] font-medium text-[#A0A0B0]">
              Last opened by you
            </div>

            <div className="mt-2 space-y-1 px-2">
              <button
                type="button"
                onClick={() => setActiveBoardId('getting-started')}
                className={`relative flex w-full items-center justify-between rounded-r-[6px] px-2.5 py-2 text-left text-[12px] transition-colors ${
                  activeBoardId === 'getting-started'
                    ? 'border-l-2 border-[#3B82F6] bg-[#242838] font-medium text-white'
                    : 'border-l-2 border-transparent text-[#A0A0B0] hover:bg-[#1C1C24] hover:text-white'
                }`}
              >
                <span className="truncate pr-1.5">Getting started with ...</span>
                <LayoutPanelTop className="h-3.5 w-3.5 shrink-0 text-[#93C5FD]" />
              </button>

              {dashboards.map((dash) => {
                const isSelected = activeBoardId === dash.id;
                return (
                  <button
                    key={dash.id}
                    type="button"
                    onClick={() => setActiveBoardId(dash.id)}
                    className={`relative flex w-full items-center justify-between rounded-r-[6px] px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                      isSelected
                        ? 'border-l-2 border-[#3B82F6] bg-[#242838] font-medium text-white'
                        : 'border-l-2 border-transparent text-[#A0A0B0] hover:bg-[#1C1C24] hover:text-white'
                    }`}
                  >
                    <span className="truncate pr-1.5">{dash.name}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Main Workspace Canvas */}
        <section
          onClick={() => setSelectedWidgetId(null)}
          className="flex-1 overflow-y-auto bg-[#121216] p-4"
        >
          {/* Workspace Action Toolbar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {/* Left Group */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBoardDropdownOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-[14px] font-semibold text-white hover:bg-[#1E1E24]"
                >
                  <span>{activeBoardTitle}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#A0A0B0]" />
                </button>

                {boardDropdownOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 top-8 z-40 w-64 rounded-md border border-[#32323E] bg-[#1E1E24] py-1 shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveBoardId('getting-started');
                        setBoardDropdownOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] hover:bg-[#2A2A34] ${
                        activeBoardId === 'getting-started' ? 'text-[#93C5FD]' : 'text-[#E4E4EC]'
                      }`}
                    >
                      <span>Getting started with Dashboards</span>
                      <span className="rounded border border-[#343440] px-1 text-[10px] text-[#A0A0B0]">
                        Ready-made
                      </span>
                    </button>
                    {dashboards.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setActiveBoardId(d.id);
                          setBoardDropdownOpen(false);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] hover:bg-[#2A2A34] ${
                          activeBoardId === d.id ? 'text-[#93C5FD]' : 'text-[#E4E4EC]'
                        }`}
                      >
                        <span className="truncate">{d.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <span title="Synced with Sentinel Ops Agent" className="inline-flex items-center text-[#A0A0B0]">
                <CloudCheck className="h-4 w-4" />
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#32323E] bg-[#19191E] px-2 py-0.5 text-[11px] font-medium text-[#D0D0DC]">
                <LayoutPanelTop className="h-3 w-3 text-[#A0A0B0]" />
                {activeBoardId === 'getting-started' ? 'Ready-made' : 'Custom'}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                  opsAgentStatus === 'connected'
                    ? 'border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]'
                    : 'border-[#F43F5E]/30 bg-[#F43F5E]/10 text-[#F43F5E]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    opsAgentStatus === 'connected' ? 'animate-pulse bg-[#2DD4BF]' : 'bg-[#F43F5E]'
                  }`}
                />
                {opsAgentStatus === 'connected'
                  ? `LIVE • ${liveTelemetry?.timeLabel ?? 'Syncing'}`
                  : 'AGENT OFFLINE'}
              </span>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAnomalyDrawer((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                  anomalyAlerts.some((a) => a.status === 'active')
                    ? 'border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#FDA4AF] hover:bg-[#F43F5E]/25'
                    : 'border-[#32323E] bg-[#19191E] text-[#C8C8D4] hover:border-[#60A5FA]/50 hover:text-white'
                }`}
                title="Open Intelligent AI Anomaly Detector & Incoming Stream Analyzer"
              >
                <Radar className="h-3 w-3 text-[#2DD4BF]" />
                <span>
                  AI Alerts ({anomalyAlerts.filter((a) => a.status === 'active').length})
                </span>
              </button>

              {toastMsg && (
                <span className="rounded bg-[#242838] px-2 py-0.5 font-mono text-[10px] text-[#93C5FD]">
                  {toastMsg}
                </span>
              )}
            </div>

            {/* Right Controls Group */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => setShowAddWidgetModal(true)}
                title="Add live widget"
                className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#2E2E38] bg-[#1E1E24] text-[#D0D0DC] hover:border-[#3E3E4E] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>

              {/* Cube / Telemetry focus selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTemplateMenuOpen((prev) => !prev)}
                  title="Switch live telemetry focus"
                  className="flex h-7 items-center gap-1 rounded-[5px] border border-[#2E2E38] bg-[#1E1E24] px-2 text-[#D0D0DC] hover:border-[#3E3E4E] hover:text-white"
                >
                  <Box className="h-3.5 w-3.5 text-[#A0A0B0]" />
                  <ChevronDown className="h-3 w-3 text-[#A0A0B0]" />
                </button>
                {templateMenuOpen && (
                  <div className="absolute right-0 top-8 z-40 w-48 rounded-md border border-[#32323E] bg-[#1E1E24] py-1 shadow-xl">
                    {[
                      { id: 'all' as const, label: 'All Live Telemetry' },
                      { id: 'k8s' as const, label: 'Kubernetes & Docker Focus' },
                      { id: 'api' as const, label: 'API Latency Focus' },
                    ].map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setTemplateMode(tpl.id);
                          setTemplateMenuOpen(false);
                          notify(`Mode: ${tpl.label}`);
                        }}
                        className={`block w-full px-3 py-1.5 text-left text-[11px] hover:bg-[#2A2A34] ${
                          templateMode === tpl.id ? 'text-[#2DD4BF]' : 'text-[#D0D0DC]'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Timeframe selector + < and > step buttons */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => setTimeframeOpen((prev) => !prev)}
                  className="flex h-7 items-center gap-1.5 rounded-l-[5px] border border-[#2E2E38] bg-[#1E1E24] px-2.5 text-[11px] font-medium text-[#E4E4EC] hover:border-[#3E3E4E]"
                >
                  <Clock className="h-3.5 w-3.5 text-[#A0A0B0]" />
                  <span className="font-mono tabular-nums">{timeframe}</span>
                  <ChevronDown className="h-3 w-3 text-[#A0A0B0]" />
                </button>
                <button
                  type="button"
                  onClick={() => setMetricOffset((v) => v - 1)}
                  title="Step backward"
                  className="flex h-7 w-6 items-center justify-center border border-l-0 border-[#2E2E38] bg-[#1E1E24] text-[#A0A0B0] hover:text-white"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMetricOffset((v) => v + 1)}
                  title="Step forward"
                  className="flex h-7 w-6 items-center justify-center rounded-r-[5px] border border-l-0 border-[#2E2E38] bg-[#1E1E24] text-[#A0A0B0] hover:text-white"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                {timeframeOpen && (
                  <div className="absolute left-0 top-8 z-40 w-40 rounded-md border border-[#32323E] bg-[#1E1E24] py-1 shadow-xl">
                    {TIMEFRAMES.map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => {
                          setTimeframe(tf);
                          setTimeframeOpen(false);
                        }}
                        className={`block w-full px-3 py-1.5 text-left font-mono text-[11px] hover:bg-[#2A2A34] ${
                          timeframe === tf ? 'text-[#93C5FD]' : 'text-[#D0D0DC]'
                        }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Refresh interval dropdown + manual refresh */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => setRefreshMenuOpen((prev) => !prev)}
                  className="flex h-7 items-center gap-1.5 rounded-l-[5px] border border-[#2E2E38] bg-[#1E1E24] px-2 text-[11px] font-medium text-[#E4E4EC] hover:border-[#3E3E4E]"
                >
                  <Timer className="h-3.5 w-3.5 text-[#A0A0B0]" />
                  <span className="font-mono tabular-nums">{refreshInterval}</span>
                  <ChevronDown className="h-3 w-3 text-[#A0A0B0]" />
                </button>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  title="Refresh live telemetry now"
                  className="flex h-7 w-7 items-center justify-center rounded-r-[5px] border border-l-0 border-[#2E2E38] bg-[#1E1E24] text-[#A0A0B0] hover:text-white"
                >
                  <RotateCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[#2DD4BF]' : ''}`} />
                </button>

                {refreshMenuOpen && (
                  <div className="absolute right-0 top-8 z-40 w-24 rounded-md border border-[#32323E] bg-[#1E1E24] py-1 shadow-xl">
                    {REFRESH_OPTIONS.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          setRefreshInterval(opt.label);
                          setRefreshMenuOpen(false);
                        }}
                        className={`block w-full px-3 py-1 text-left font-mono text-[11px] hover:bg-[#2A2A34] ${
                          refreshInterval === opt.label ? 'text-[#93C5FD]' : 'text-[#D0D0DC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setZenMode((prev) => !prev)}
                title={zenMode ? 'Show dashboard drawer' : 'Expand workspace canvas'}
                className={`flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#2E2E38] bg-[#1E1E24] hover:border-[#3E3E4E] hover:text-white ${
                  zenMode ? 'text-[#60A5FA]' : 'text-[#A0A0B0]'
                }`}
              >
                {zenMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setActivePage('settings')}
                title="Dashboard & workspace settings"
                className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#2E2E38] bg-[#1E1E24] text-[#A0A0B0] hover:border-[#3E3E4E] hover:text-white"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showAnomalyDrawer && (
            <div onClick={(e) => e.stopPropagation()} className="mb-4">
              <AnomalyDetectionPanel />
            </div>
          )}

          {activeBoardId === 'getting-started' ? (
            <div className="space-y-4">
              {/* Row 1: 6 Equal-Width Live KPI & Summary Widgets */}
              <DashboardKpiRow
                selectedId={selectedWidgetId}
                onSelect={setSelectedWidgetId}
                metricOffset={metricOffset}
                liveTelemetry={liveTelemetry}
                telemetryHistory={telemetryHistory}
                containers={containers}
                k8sPods={k8sPods}
                activeIncidentsCount={activeIncidentsCount}
                opsAgentConnected={opsAgentStatus === 'connected'}
                templateMode={templateMode}
                wideCardIds={wideCardIds}
                onToggleExpand={handleToggleExpand}
                onDuplicate={handleDuplicateWidget}
                onReset={handleResetWidget}
              />

              {/* Row 2: Section Headers & 2-Column Live Analytical Charts */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className={`space-y-2 ${wideCardIds['chart-trends'] ? 'lg:col-span-2' : ''}`}>
                  <h2 className="text-[14px] font-bold tracking-tight text-white">Spot trends</h2>
                  <TrendsInMotionCard
                    selectedId={selectedWidgetId}
                    onSelect={setSelectedWidgetId}
                    telemetryHistory={telemetryHistory}
                    liveTelemetry={liveTelemetry}
                    titleOverride={titleOverrides['chart-trends']}
                    isWide={Boolean(wideCardIds['chart-trends'])}
                    onToggleExpand={handleToggleExpand}
                    onRename={handleRenameWidget}
                    onDuplicate={handleDuplicateWidget}
                    onReset={handleResetWidget}
                  />
                </div>

                <div className={`space-y-2 ${wideCardIds['chart-scatter'] ? 'lg:col-span-2' : ''}`}>
                  <h2 className="text-[14px] font-bold tracking-tight text-white">Analyze relationships</h2>
                  <CoffeeCommitsScatter
                    selectedId={selectedWidgetId}
                    onSelect={setSelectedWidgetId}
                    liveTelemetry={liveTelemetry}
                    telemetryHistory={telemetryHistory}
                    titleOverride={titleOverrides['chart-scatter']}
                    isWide={Boolean(wideCardIds['chart-scatter'])}
                    onToggleExpand={handleToggleExpand}
                    onRename={handleRenameWidget}
                    onDuplicate={handleDuplicateWidget}
                    onReset={handleResetWidget}
                  />
                </div>
              </div>

              {/* Row 3: Section Header & 3-Column Live Progress & Breakdown Grid */}
              <div className="space-y-2.5">
                <h2 className="text-[14px] font-bold tracking-tight text-white">Track progress</h2>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                  <div
                    className={
                      wideCardIds['progress-races'] || wideCardIds['map-f1'] ? 'lg:col-span-2' : ''
                    }
                  >
                    <TrackProgressColumn
                      selectedId={selectedWidgetId}
                      onSelect={setSelectedWidgetId}
                      liveTelemetry={liveTelemetry}
                      containers={containers}
                      k8sPods={k8sPods}
                      titleOverrides={titleOverrides}
                      wideCardIds={wideCardIds}
                      onToggleExpand={handleToggleExpand}
                      onRename={handleRenameWidget}
                      onDuplicate={handleDuplicateWidget}
                      onReset={handleResetWidget}
                    />
                  </div>

                  <div className={wideCardIds['chart-cloud-migration'] ? 'lg:col-span-2' : ''}>
                    <IndustryStackedBar
                      selectedId={selectedWidgetId}
                      onSelect={setSelectedWidgetId}
                      liveTelemetry={liveTelemetry}
                      templateMode={templateMode}
                      titleOverride={titleOverrides['chart-cloud-migration']}
                      gridSize={wideCardIds['chart-cloud-migration'] ? '16 × 5' : '8 × 5'}
                      onRename={handleRenameWidget}
                      onDuplicate={handleDuplicateWidget}
                      onToggleExpand={handleToggleExpand}
                      onReset={handleResetWidget}
                    />
                  </div>

                  <div className={wideCardIds['chart-heatmap'] ? 'lg:col-span-2' : ''}>
                    <ObservabilityHeatmap
                      selectedId={selectedWidgetId}
                      onSelect={setSelectedWidgetId}
                      liveTelemetry={liveTelemetry}
                      telemetryHistory={telemetryHistory}
                      titleOverride={titleOverrides['chart-heatmap']}
                      isWide={Boolean(wideCardIds['chart-heatmap'])}
                      onToggleExpand={handleToggleExpand}
                      onRename={handleRenameWidget}
                      onDuplicate={handleDuplicateWidget}
                      onReset={handleResetWidget}
                    />
                  </div>
                </div>
              </div>

              {/* Custom Live Telemetry Widgets */}
              {customTiles.length > 0 && (
                <div className="space-y-2 pt-1">
                  <h2 className="text-[14px] font-bold tracking-tight text-white">Custom live widgets</h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {customTiles.map((tile) => {
                      const liveVal = renderLiveTileMetric(tile.kind);
                      return (
                        <SelectableWidgetCard
                          key={tile.id}
                          id={tile.id}
                          selectedId={selectedWidgetId}
                          onSelect={setSelectedWidgetId}
                          gridSize={wideCardIds[tile.id] ? '12 × 3' : '6 × 3'}
                          title={tile.title}
                          onToggleExpand={handleToggleExpand}
                          onRename={(_, next) =>
                            setCustomTiles((prev) =>
                              prev.map((item) => (item.id === tile.id ? { ...item, title: next } : item))
                            )
                          }
                          onDuplicate={() => handleDuplicateWidget(tile.id)}
                          className={`flex h-[132px] flex-col justify-between p-3.5 ${
                            wideCardIds[tile.id] ? 'sm:col-span-2' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[12px] font-semibold text-white">{tile.title}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCustomTiles((prev) => prev.filter((item) => item.id !== tile.id));
                              }}
                              title="Remove tile"
                              className="text-[#A0A0B0] hover:text-[#F43F5E]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div
                            className="font-mono text-[32px] font-bold tabular-nums"
                            style={{ color: tile.accent }}
                          >
                            {liveVal.value}
                          </div>
                          <div className="font-mono text-[10px] text-[#A0A0B0]">{liveVal.subtitle}</div>
                        </SelectableWidgetCard>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            activeCustomDashboard && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-[8px] border border-[#2A2A32] bg-[#19191E] px-4 py-3">
                  <div>
                    <h2 className="text-[14px] font-semibold text-white">{activeCustomDashboard.name}</h2>
                    <p className="text-[12px] text-[#A0A0B0]">{activeCustomDashboard.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveBoardId('getting-started')}
                    className="rounded border border-[#32323E] bg-[#222229] px-2.5 py-1 text-[11px] text-[#E4E4EC] hover:text-white"
                  >
                    Open Ready-made Analytics
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {activeCustomDashboard.widgets.map((w) => (
                    <SelectableWidgetCard
                      key={w.id}
                      id={w.id}
                      selectedId={selectedWidgetId}
                      onSelect={setSelectedWidgetId}
                      gridSize="8 × 4"
                      title={w.title}
                      onToggleExpand={handleToggleExpand}
                      className={`flex h-[156px] flex-col justify-between p-4 ${
                        wideCardIds[w.id] ? 'md:col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-[13px] font-semibold text-white">
                          <LayoutGrid className="h-3.5 w-3.5 text-[#2DD4BF]" />
                          {w.title}
                        </span>
                        <span className="rounded border border-[#2E2E38] bg-[#222229] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#A0A0B0]">
                          {w.type}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#A0A0B0]">
                        Live sync: {liveTelemetry?.host.cpuPct ?? 17}% Host CPU • {liveTelemetry?.k8s.readyPods ?? 9} K8s Pods Ready
                      </p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePage(
                              w.type === 'kubernetes'
                                ? 'kubernetes'
                                : w.type === 'security'
                                ? 'vulnerabilities'
                                : w.type === 'problems'
                                ? 'problems'
                                : w.type === 'ai'
                                ? 'ai-investigation'
                                : 'command-center'
                            );
                          }}
                          className="rounded bg-[#3B82F6]/15 px-2.5 py-1 font-mono text-[11px] font-medium text-[#93C5FD] hover:bg-[#3B82F6]/25"
                        >
                          Drill down →
                        </button>
                      </div>
                    </SelectableWidgetCard>
                  ))}
                </div>
              </div>
            )
          )}
        </section>
      </div>

      {/* New Dashboard Modal */}
      {showNewDashModal && (
        <div
          onClick={() => setShowNewDashModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[8px] border border-[#32323E] bg-[#19191E] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#2A2A32] pb-2.5">
              <h3 className="text-[14px] font-semibold text-white">Create New Dashboard</h3>
              <button
                type="button"
                onClick={() => setShowNewDashModal(false)}
                className="text-[#A0A0B0] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#A0A0B0]">
                  Dashboard Title
                </label>
                <input
                  type="text"
                  value={newDashName}
                  onChange={(e) => setNewDashName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateDashboard();
                  }}
                  placeholder="e.g., Kubernetes Cluster Observability"
                  className="w-full rounded-[6px] border border-[#32323E] bg-[#121216] px-3 py-1.5 text-[12px] text-white outline-none focus:border-[#60A5FA]"
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNewDashModal(false)}
                  className="rounded-[6px] border border-[#32323E] bg-[#222229] px-3 py-1.5 text-[12px] text-[#D0D0DC] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateDashboard}
                  className="rounded-[6px] bg-[#3B82F6] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#2563EB]"
                >
                  Create Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Live Telemetry Widget Modal */}
      {showAddWidgetModal && (
        <div
          onClick={() => setShowAddWidgetModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[8px] border border-[#32323E] bg-[#19191E] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#2A2A32] pb-2.5">
              <h3 className="text-[14px] font-semibold text-white">Add Live Telemetry Tile</h3>
              <button
                type="button"
                onClick={() => setShowAddWidgetModal(false)}
                className="text-[#A0A0B0] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#A0A0B0]">
                  Live Metric Feed
                </label>
                <select
                  value={newTileKind}
                  onChange={(e) => setNewTileKind(e.target.value as LiveTileKind)}
                  className="w-full rounded-[6px] border border-[#32323E] bg-[#121216] px-3 py-1.5 text-[12px] text-white outline-none focus:border-[#60A5FA]"
                >
                  <option value="cpu">Host CPU % (Live OS)</option>
                  <option value="memory">Host Memory % (Live OS)</option>
                  <option value="latency">Monolith API Latency (Live HTTP)</option>
                  <option value="pods">Kubernetes Ready Pods (Live Cluster)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#A0A0B0]">
                  Widget Title (optional)
                </label>
                <input
                  type="text"
                  value={newTileTitle}
                  onChange={(e) => setNewTileTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCustomTile();
                  }}
                  placeholder="Leave blank for metric default title"
                  className="w-full rounded-[6px] border border-[#32323E] bg-[#121216] px-3 py-1.5 text-[12px] text-white outline-none focus:border-[#60A5FA]"
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddWidgetModal(false)}
                  className="rounded-[6px] border border-[#32323E] bg-[#222229] px-3 py-1.5 text-[12px] text-[#D0D0DC] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddCustomTile}
                  className="rounded-[6px] bg-[#2DD4BF] px-3 py-1.5 text-[12px] font-semibold text-[#121216] hover:bg-[#14B8A6]"
                >
                  Add Live Tile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
