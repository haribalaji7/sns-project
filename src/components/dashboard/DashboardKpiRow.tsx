import React, { useMemo, useState } from 'react';
import { Gauge } from 'lucide-react';
import type { Container, K8sPod } from '../../types/sentinel';
import type { LiveTelemetrySnapshot } from '../../context/sentinelHooks';
import { SelectableWidgetCard } from './SelectableWidgetCard';

interface DashboardKpiRowProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  metricOffset?: number;
  liveTelemetry: LiveTelemetrySnapshot | null;
  telemetryHistory: LiveTelemetrySnapshot[];
  containers: Container[];
  k8sPods: K8sPod[];
  activeIncidentsCount: number;
  opsAgentConnected: boolean;
  templateMode: 'all' | 'k8s' | 'api';
  wideCardIds: Record<string, boolean>;
  onToggleExpand: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onReset?: (id: string) => void;
}

const HEX_RADIUS = 15.2;
const HEX_DX = HEX_RADIUS * Math.sqrt(3) + 1.8;
const HEX_DY = HEX_RADIUS * 1.5 + 1.6;

interface HexSlot {
  id: string;
  col: number;
  row: number;
}

const HEX_SLOTS: HexSlot[] = [
  { id: 'h1', col: 0, row: 0 },
  { id: 'h2', col: 1, row: 0 },
  { id: 'h3', col: 2, row: 0 },
  { id: 'h4', col: 0, row: 1 },
  { id: 'h5', col: 1, row: 1 },
  { id: 'h6', col: 2, row: 1 },
  { id: 'h7', col: 3, row: 1 },
  { id: 'h8', col: 0, row: 2 },
  { id: 'h9', col: 1, row: 2 },
  { id: 'h10', col: 2, row: 2 },
  { id: 'h11', col: 0, row: 3 },
];

const hexPoints = (cx: number, cy: number, r: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
};

function polarToCartesian(cx: number, cy: number, radius: number, angleInDegrees: number) {
  const rad = ((angleInDegrees - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function sliceArcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const s = polarToCartesian(cx, cy, r, startDeg);
  const e = polarToCartesian(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)} Z`;
}

export const DashboardKpiRow: React.FC<DashboardKpiRowProps> = ({
  selectedId,
  onSelect,
  metricOffset = 0,
  liveTelemetry,
  telemetryHistory,
  containers,
  k8sPods,
  activeIncidentsCount,
  opsAgentConnected,
  templateMode,
  wideCardIds,
  onToggleExpand,
  onDuplicate,
  onReset,
}) => {
  const [hoveredPie, setHoveredPie] = useState<string | null>(null);
  const [hoveredHex, setHoveredHex] = useState<string | null>(null);

  // 1. Live 4-segment distribution from real OS CPU, Mem, Containers & K8s Pods
  const pieQuadrants = useMemo(() => {
    const cpu = Math.max(8, liveTelemetry?.host.cpuPct ?? 24);
    const mem = Math.max(12, liveTelemetry?.host.memoryPct ?? 32);
    const dockerScore = Math.max(10, (liveTelemetry?.docker.runningCount ?? containers.length) * 6);
    const k8sScore = Math.max(10, (liveTelemetry?.k8s.readyPods ?? k8sPods.length) * 4);

    const raw =
      templateMode === 'k8s'
        ? [k8sScore, dockerScore, cpu, mem]
        : templateMode === 'api'
        ? [liveTelemetry?.shop.latencyMs ?? 38, cpu, dockerScore, mem]
        : [cpu, mem, dockerScore, k8sScore];
    const sum = raw.reduce((a, b) => a + b, 0) || 100;
    const pcts = raw.map((v) => Math.max(12, Math.round((v / sum) * 100)));
    // Normalize exact sum to 100
    const diff = 100 - pcts.reduce((a, b) => a + b, 0);
    pcts[0] += diff;

    const defs = [
      { id: 'tl', label: 'Compute', color: '#FACC15', tx: 12, ty: 14, anchor: 'start' as const },
      { id: 'tr', label: 'Memory', color: '#2DD4BF', tx: 108, ty: 14, anchor: 'end' as const },
      { id: 'br', label: 'Containers', color: '#8B5CF6', tx: 108, ty: 112, anchor: 'end' as const },
      { id: 'bl', label: 'Kubernetes', color: '#F43F5E', tx: 12, ty: 112, anchor: 'start' as const },
    ];

    let cursor = 270;
    return defs.map((d, i) => {
      const span = (pcts[i] / 100) * 360;
      const start = cursor;
      const end = cursor + span;
      cursor = end;
      return {
        ...d,
        pctText: `${pcts[i]}%`,
        d: sliceArcPath(60, 60, 46, start, end),
      };
    });
  }, [containers.length, k8sPods.length, liveTelemetry, templateMode]);

  // 2. Live 11-hexagon cluster backed by real Docker containers & K8s pods
  const honeycombNodes = useMemo(() => {
    const entities = [
      ...containers.slice(0, 6).map((c) => ({
        name: c.name,
        status: c.status,
        detail: `${c.cpu}% CPU • ${c.startedAt}`,
      })),
      ...k8sPods.slice(0, 8).map((p) => ({
        name: p.name,
        status: p.status === 'Running' ? ('healthy' as const) : ('degraded' as const),
        detail: `${p.namespace} • ${p.status}`,
      })),
    ];

    return HEX_SLOTS.map((slot, idx) => {
      const item = entities[idx];
      let color = '#1E293B';
      if (item) {
        if (item.status === 'critical') color = '#F43F5E';
        else if (item.status === 'degraded') color = '#FACC15';
        else if (idx % 3 === 0) color = '#DBEAFE';
        else if (idx % 2 === 0) color = '#60A5FA';
        else color = '#2563EB';
      }
      return {
        ...slot,
        color,
        label: item ? `${item.name} (${item.detail})` : `Standby Worker #${idx + 1}`,
      };
    });
  }, [containers, k8sPods]);

  // 3. Live Single Metric: Active Workloads / Latency depending on template
  const totalHealthyWorkloads =
    (liveTelemetry?.k8s.readyPods ?? k8sPods.filter((p) => p.status === 'Running').length) +
    containers.filter((c) => c.status === 'healthy').length;
  const singleMetricValue =
    templateMode === 'api'
      ? Math.max(1, (liveTelemetry?.shop.latencyMs ?? 42) + metricOffset)
      : Math.max(1, totalHealthyWorkloads + metricOffset);

  // 4. Live Radial Gauge: Cluster Availability / Readiness Score
  const readyPods = liveTelemetry?.k8s.readyPods ?? 9;
  const totalPods = Math.max(1, liveTelemetry?.k8s.totalPods ?? 9);
  const healthyContainers = containers.filter((c) => c.status === 'healthy').length;
  const totalContainers = Math.max(1, containers.length);
  const liveScore = Number(
    Math.max(
      15,
      Math.min(
        100,
        ((readyPods / totalPods) * 55 +
          (healthyContainers / totalContainers) * 35 +
          (liveTelemetry?.shop.healthy !== false ? 10 : 0) -
          activeIncidentsCount * 2.5 +
          metricOffset * 1.2)
      )
    ).toFixed(1)
  );

  const startDeg = -110;
  const totalSweep = 220;
  const progressEndDeg = startDeg + (totalSweep * liveScore) / 100;

  // 5. Live 32-bar sparkline driven by telemetryHistory
  const sparkBars = useMemo(() => {
    const base = [18, 20, 19, 22, 24, 21, 23, 25, 22, 26, 28, 25, 29, 31, 27, 30];
    const livePts = telemetryHistory.map((snap) =>
      templateMode === 'api'
        ? Math.max(5, Math.min(120, snap.shop.latencyMs ?? 45))
        : Math.max(5, Math.min(120, Math.round(snap.host.cpuPct * 1.6 + snap.docker.runningCount * 8)))
    );
    const merged = [...base, ...livePts].slice(-32);
    while (merged.length < 32) {
      merged.unshift(16);
    }
    return merged;
  }, [telemetryHistory, templateMode]);

  const sparkMax = Math.max(100, ...sparkBars);
  const sparkMin = Math.min(...sparkBars);
  const sparkHeadline = liveTelemetry
    ? templateMode === 'api'
      ? `${liveTelemetry.shop.latencyMs ?? 48}.0`
      : Number(
          Math.max(0, Math.min(99.9, 100 - activeIncidentsCount * 0.1 - (liveTelemetry.shop.healthy ? 0 : 4.2)))
        ).toFixed(1)
    : Number(99.9 + metricOffset * 0.1).toFixed(1);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {/* 1. 4-Segment Pie Chart Card */}
      <SelectableWidgetCard
        id="kpi-pie"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['kpi-pie'] ? '8 × 3' : '4 × 3'}
        onToggleExpand={onToggleExpand}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className={`flex h-[142px] items-center justify-center p-2.5 ${
          wideCardIds['kpi-pie'] ? 'sm:col-span-2' : ''
        }`}
      >
        <div className="relative flex h-full w-full items-center justify-center">
          <svg viewBox="0 0 120 120" className="h-[118px] w-[118px] overflow-visible">
            {pieQuadrants.map((q) => {
              const isHover = hoveredPie === q.id;
              return (
                <g
                  key={q.id}
                  onMouseEnter={() => setHoveredPie(q.id)}
                  onMouseLeave={() => setHoveredPie(null)}
                  className="cursor-pointer"
                >
                  <path
                    d={q.d}
                    fill={q.color}
                    opacity={hoveredPie && !isHover ? 0.72 : 1}
                    className="transition-all duration-300"
                  />
                  <text
                    x={q.tx}
                    y={q.ty}
                    textAnchor={q.anchor}
                    fill="#D4D4E0"
                    className="font-mono text-[10px] font-medium tabular-nums select-none"
                  >
                    {q.pctText}
                  </text>
                </g>
              );
            })}
          </svg>
          {hoveredPie && (
            <div className="pointer-events-none absolute bottom-1 rounded border border-[#343440] bg-[#141418]/95 px-2 py-0.5 font-mono text-[10px] text-white shadow">
              {pieQuadrants.find((q) => q.id === hoveredPie)?.label}:{' '}
              {pieQuadrants.find((q) => q.id === hoveredPie)?.pctText}
            </div>
          )}
        </div>
      </SelectableWidgetCard>

      {/* 2. Waving Hand Emoji Card (with live status tooltip) */}
      <SelectableWidgetCard
        id="kpi-wave"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['kpi-wave'] ? '8 × 3' : '4 × 3'}
        onToggleExpand={onToggleExpand}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className={`flex h-[142px] items-center justify-center p-3 ${
          wideCardIds['kpi-wave'] ? 'sm:col-span-2' : ''
        }`}
      >
        <div className="relative flex items-center justify-center">
          <svg viewBox="0 0 28 56" className="mr-1 h-12 w-5 text-[#3B82F6]/75" fill="none">
            <path d="M20 10C14 17 14 39 20 46" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path
              d="M12 16C7.5 22 7.5 34 12 40"
              stroke="#60A5FA"
              strokeOpacity="0.65"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <span
            role="img"
            aria-label="Waving hand"
            className={`text-[56px] leading-none select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] ${
              opsAgentConnected ? 'animate-pulse' : ''
            }`}
          >
            👋
          </span>
          <svg viewBox="0 0 28 56" className="ml-1 h-12 w-5 text-[#3B82F6]/75" fill="none">
            <path d="M8 10C14 17 14 39 8 46" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path
              d="M16 16C20.5 22 20.5 34 16 40"
              stroke="#60A5FA"
              strokeOpacity="0.65"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <span
            title={opsAgentConnected ? 'Ops Agent LIVE' : 'Ops Agent Offline'}
            className={`absolute -bottom-3 rounded-full px-1.5 py-0.5 font-mono text-[9px] ${
              opsAgentConnected
                ? 'bg-[#10B981]/15 text-[#2DD4BF]'
                : 'bg-[#F43F5E]/15 text-[#F43F5E]'
            }`}
          >
            {opsAgentConnected ? 'LIVE AGENT' : 'OFFLINE'}
          </span>
        </div>
      </SelectableWidgetCard>

      {/* 3. Honeycomb Hexagon Cluster Card (live containers + K8s pods) */}
      <SelectableWidgetCard
        id="kpi-honeycomb"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['kpi-honeycomb'] ? '8 × 3' : '4 × 3'}
        onToggleExpand={onToggleExpand}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className={`flex h-[142px] items-center justify-center p-2 ${
          wideCardIds['kpi-honeycomb'] ? 'sm:col-span-2' : ''
        }`}
      >
        <div className="relative flex h-full w-full items-center justify-center">
          <svg viewBox="0 0 156 122" className="h-[118px] w-[150px]">
            {honeycombNodes.map((cell) => {
              const rowShift = cell.row % 2 === 1 ? HEX_DX * 0.5 : 0;
              const cx = 24 + cell.col * HEX_DX + rowShift;
              const cy = 22 + cell.row * HEX_DY;
              const isHover = hoveredHex === cell.id;
              return (
                <polygon
                  key={cell.id}
                  points={hexPoints(cx, cy, HEX_RADIUS)}
                  fill={cell.color}
                  stroke={isHover ? '#FFFFFF' : '#121216'}
                  strokeWidth={isHover ? 1.4 : 0.8}
                  onMouseEnter={() => setHoveredHex(cell.id)}
                  onMouseLeave={() => setHoveredHex(null)}
                  className="cursor-pointer transition-all duration-150"
                />
              );
            })}
          </svg>
          {hoveredHex && (
            <div className="pointer-events-none absolute bottom-1 z-20 max-w-[190px] truncate rounded border border-[#343440] bg-[#141418]/95 px-2 py-0.5 font-mono text-[9px] text-white shadow">
              {honeycombNodes.find((c) => c.id === hoveredHex)?.label}
            </div>
          )}
        </div>
      </SelectableWidgetCard>

      {/* 4. Big Single Metric Card (Live Workloads / Latency) */}
      <SelectableWidgetCard
        id="kpi-metric"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['kpi-metric'] ? '8 × 3' : '4 × 3'}
        onToggleExpand={onToggleExpand}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className={`flex h-[142px] flex-col items-center justify-center p-3 ${
          wideCardIds['kpi-metric'] ? 'sm:col-span-2' : ''
        }`}
      >
        <span className="font-mono text-[56px] font-bold leading-none tracking-tight tabular-nums text-white select-none">
          {singleMetricValue}
        </span>
        <span className="mt-1 font-mono text-[10px] text-[#A0A0B0]">
          {templateMode === 'api' ? 'API ms (live)' : 'Active workloads'}
        </span>
      </SelectableWidgetCard>

      {/* 5. Semi-Circular Radial Gauge Card (Live Availability %) */}
      <SelectableWidgetCard
        id="kpi-gauge"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['kpi-gauge'] ? '8 × 3' : '4 × 3'}
        onToggleExpand={onToggleExpand}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className={`flex h-[142px] items-center justify-center p-2.5 ${
          wideCardIds['kpi-gauge'] ? 'sm:col-span-2' : ''
        }`}
      >
        <div className="relative flex h-full w-full flex-col items-center justify-center">
          <svg viewBox="0 0 150 116" className="h-[112px] w-[144px]">
            <path
              d={describeArc(75, 62, 43, startDeg, startDeg + totalSweep)}
              fill="none"
              stroke="#262632"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d={describeArc(75, 62, 43, startDeg, progressEndDeg)}
              fill="none"
              stroke="#2DD4BF"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <g transform="translate(67, 36)" opacity="0.7">
              <Gauge className="h-4 w-4 text-[#A0A0B0]" />
            </g>
            <text
              x="75"
              y="66"
              textAnchor="middle"
              fill="#FFFFFF"
              className="font-mono text-[15px] font-bold tabular-nums"
            >
              {liveScore.toFixed(1)}%
            </text>
            <text
              x="75"
              y="81"
              textAnchor="middle"
              fill="#A0A0B0"
              className="font-mono text-[10px] tabular-nums"
            >
              of 100
            </text>
            <text
              x="31"
              y="108"
              textAnchor="middle"
              fill="#D0D0DC"
              className="font-mono text-[10px] font-semibold tabular-nums"
            >
              0.0%
            </text>
            <text
              x="118"
              y="108"
              textAnchor="middle"
              fill="#D0D0DC"
              className="font-mono text-[10px] font-semibold tabular-nums"
            >
              100.0
            </text>
          </svg>
        </div>
      </SelectableWidgetCard>

      {/* 6. Sparkline KPI Card (Live Rolling Bar Telemetry) */}
      <SelectableWidgetCard
        id="kpi-sparkline"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['kpi-sparkline'] ? '8 × 3' : '4 × 3'}
        onToggleExpand={onToggleExpand}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className={`flex h-[142px] flex-col justify-between px-3.5 py-2.5 ${
          wideCardIds['kpi-sparkline'] ? 'sm:col-span-2' : ''
        }`}
      >
        <div className="flex items-start justify-between">
          <span className="font-mono text-[36px] font-bold leading-none tracking-tight tabular-nums text-[#EC4899]">
            {sparkHeadline}
          </span>
          {liveTelemetry && (
            <span className="font-mono text-[9px] text-[#A0A0B0]">
              CPU {liveTelemetry.host.cpuPct}%
            </span>
          )}
        </div>

        <div className="mt-1 flex items-end gap-2">
          <div className="flex-1">
            <div className="flex h-[54px] items-end gap-[2px] border-b border-[#2A2A34]">
              {sparkBars.map((val, idx) => (
                <div
                  key={idx}
                  style={{ height: `${Math.max(4, Math.round((val / sparkMax) * 52))}px` }}
                  className="flex-1 rounded-t-[1px] bg-[#EC4899] transition-all duration-300"
                />
              ))}
            </div>
            <div className="mt-1 text-center font-mono text-[10px] tabular-nums text-[#A0A0B0]">
              {liveTelemetry?.timeLabel ?? '2020'}
            </div>
          </div>
          <div className="flex h-[54px] flex-col justify-between pb-0.5 text-right font-mono text-[10px] tabular-nums text-[#D0D0DC]">
            <span>{sparkMax.toFixed(1)}</span>
            <span>{sparkMin.toFixed(1)}</span>
          </div>
        </div>
      </SelectableWidgetCard>
    </div>
  );
};
