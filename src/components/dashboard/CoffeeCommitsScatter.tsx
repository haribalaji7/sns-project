import React, { useMemo, useState } from 'react';
import type { LiveTelemetrySnapshot } from '../../context/sentinelHooks';
import { SelectableWidgetCard } from './SelectableWidgetCard';

interface CoffeeCommitsScatterProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  liveTelemetry: LiveTelemetrySnapshot | null;
  telemetryHistory: LiveTelemetrySnapshot[];
  titleOverride?: string;
  isWide?: boolean;
  onToggleExpand?: (id: string) => void;
  onRename?: (id: string, nextTitle: string) => void;
  onDuplicate?: (id: string) => void;
  onReset?: (id: string) => void;
}

interface CountryLegendItem {
  name: string;
  color: string;
}

const COUNTRIES: CountryLegendItem[] = [
  { name: 'Finland', color: '#2DD4BF' },
  { name: 'Norway', color: '#8B5CF6' },
  { name: 'Sweden', color: '#F43F5E' },
  { name: 'Denmark', color: '#FACC15' },
  { name: 'Switzerland', color: '#3B82F6' },
  { name: 'Israel', color: '#EC4899' },
];

interface ScatterPoint {
  id: string;
  country: string;
  color: string;
  coffee: number;
  commits: number;
}

const BASE_SCATTER_POINTS: ScatterPoint[] = [
  { id: 'p1', country: 'Israel', color: '#EC4899', coffee: 0.45, commits: 162 },
  { id: 'p2', country: 'Denmark', color: '#FACC15', coffee: 0.62, commits: 175 },
  { id: 'p3', country: 'Sweden', color: '#F43F5E', coffee: 0.78, commits: 192 },
  { id: 'p4', country: 'Norway', color: '#8B5CF6', coffee: 0.91, commits: 186 },
  { id: 'p5', country: 'Switzerland', color: '#3B82F6', coffee: 1.08, commits: 214 },
  { id: 'p6', country: 'Finland', color: '#2DD4BF', coffee: 1.24, commits: 205 },
  { id: 'p7', country: 'Israel', color: '#EC4899', coffee: 1.38, commits: 236 },
  { id: 'p8', country: 'Denmark', color: '#FACC15', coffee: 1.52, commits: 229 },
  { id: 'p9', country: 'Norway', color: '#8B5CF6', coffee: 1.68, commits: 258 },
  { id: 'p10', country: 'Sweden', color: '#F43F5E', coffee: 1.81, commits: 249 },
  { id: 'p11', country: 'Finland', color: '#2DD4BF', coffee: 1.96, commits: 282 },
  { id: 'p12', country: 'Switzerland', color: '#3B82F6', coffee: 2.11, commits: 274 },
  { id: 'p13', country: 'Denmark', color: '#FACC15', coffee: 2.26, commits: 308 },
  { id: 'p14', country: 'Israel', color: '#EC4899', coffee: 2.42, commits: 318 },
  { id: 'p15', country: 'Sweden', color: '#F43F5E', coffee: 2.55, commits: 334 },
  { id: 'p16', country: 'Norway', color: '#8B5CF6', coffee: 2.71, commits: 342 },
  { id: 'p17', country: 'Finland', color: '#2DD4BF', coffee: 2.86, commits: 368 },
  { id: 'p18', country: 'Switzerland', color: '#3B82F6', coffee: 3.02, commits: 356 },
  { id: 'p19', country: 'Denmark', color: '#FACC15', coffee: 3.16, commits: 392 },
  { id: 'p20', country: 'Israel', color: '#EC4899', coffee: 3.31, commits: 405 },
  { id: 'p21', country: 'Norway', color: '#8B5CF6', coffee: 3.45, commits: 416 },
  { id: 'p22', country: 'Sweden', color: '#F43F5E', coffee: 3.59, commits: 438 },
  { id: 'p23', country: 'Switzerland', color: '#3B82F6', coffee: 3.74, commits: 452 },
  { id: 'p24', country: 'Finland', color: '#2DD4BF', coffee: 3.92, commits: 472 },
  { id: 'p25', country: 'Finland', color: '#2DD4BF', coffee: 4.18, commits: 484 },
];

export const CoffeeCommitsScatter: React.FC<CoffeeCommitsScatterProps> = ({
  selectedId,
  onSelect,
  liveTelemetry,
  telemetryHistory,
  titleOverride,
  isWide = false,
  onToggleExpand,
  onRename,
  onDuplicate,
  onReset,
}) => {
  const [activeCountry, setActiveCountry] = useState<string | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<ScatterPoint | null>(null);

  const cardTitle = titleOverride ?? 'Coffee cups vs. Git commits per day';

  const points = useMemo(() => {
    const cpuMod = liveTelemetry ? (liveTelemetry.host.cpuPct - 20) * 0.45 : 0;
    const tickCount = telemetryHistory.length;
    return BASE_SCATTER_POINTS.map((pt, idx) => {
      const wave = Math.sin(tickCount * 0.6 + idx * 0.9) * 8;
      return {
        ...pt,
        commits: Math.round(Math.max(135, Math.min(500, pt.commits + cpuMod + wave))),
      };
    });
  }, [liveTelemetry, telemetryHistory.length]);

  const plotLeft = 58;
  const plotRight = 418;
  const plotTop = 12;
  const plotBottom = 132;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const mapX = (coffee: number) => plotLeft + (coffee / 4.35) * plotW;
  const mapY = (commits: number) => plotBottom - ((commits - 120) / (510 - 120)) * plotH;

  return (
    <SelectableWidgetCard
      id="chart-scatter"
      selectedId={selectedId}
      onSelect={onSelect}
      gridSize={isWide ? '24 × 6' : '12 × 6'}
      title={cardTitle}
      onToggleExpand={onToggleExpand}
      onRename={onRename}
      onDuplicate={onDuplicate}
      onReset={() => {
        setActiveCountry(null);
        onReset?.('chart-scatter');
      }}
      className="flex h-[228px] flex-col justify-between p-3.5"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-white">{cardTitle}</h3>
        {liveTelemetry?.shop.latencyMs !== null && liveTelemetry?.shop.latencyMs !== undefined && (
          <span className="font-mono text-[9px] text-[#A0A0B0]">
            Sample rate: {liveTelemetry.shop.latencyMs}ms
          </span>
        )}
      </div>

      <div className="mt-1 flex flex-1 items-stretch gap-3 overflow-hidden">
        <div className="relative flex-1">
          <svg viewBox="0 0 432 162" className="h-full w-full overflow-visible">
            {[200, 400].map((val) => {
              const y = mapY(val);
              return (
                <g key={val}>
                  <line x1={plotLeft} y1={y} x2={plotRight} y2={y} stroke="#2A2A34" strokeWidth="1" />
                  <text
                    x={plotLeft - 7}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#A0A0B0"
                    className="font-mono text-[10px] tabular-nums"
                  >
                    {val.toFixed(2)}
                  </text>
                </g>
              );
            })}

            <line x1={plotLeft} y1={plotTop} x2={plotLeft} y2={plotBottom} stroke="#343440" strokeWidth="1" />
            <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} stroke="#343440" strokeWidth="1" />

            <text
              x={11}
              y={(plotTop + plotBottom) / 2}
              textAnchor="middle"
              transform={`rotate(-90 11 ${(plotTop + plotBottom) / 2})`}
              fill="#A0A0B0"
              className="text-[10px] font-medium"
            >
              Commits
            </text>

            {[0, 2, 4].map((xVal) => {
              const x = mapX(xVal);
              return (
                <g key={xVal}>
                  <line x1={x} y1={plotBottom} x2={x} y2={plotBottom + 4} stroke="#343440" strokeWidth="1" />
                  <text
                    x={x}
                    y={plotBottom + 14}
                    textAnchor="middle"
                    fill="#A0A0B0"
                    className="font-mono text-[10px] tabular-nums"
                  >
                    {xVal.toFixed(2)}
                  </text>
                </g>
              );
            })}

            <text
              x={(plotLeft + plotRight) / 2}
              y={159}
              textAnchor="middle"
              fill="#A0A0B0"
              className="text-[10px] font-medium"
            >
              Coffee cups
            </text>

            {points.map((pt) => {
              const cx = mapX(pt.coffee);
              const cy = mapY(pt.commits);
              const dimmed = activeCountry !== null && activeCountry !== pt.country;
              const isHover = hoveredPoint?.id === pt.id;
              return (
                <circle
                  key={pt.id}
                  cx={cx}
                  cy={cy}
                  r={isHover ? 4.8 : 3.2}
                  fill={pt.color}
                  opacity={dimmed ? 0.22 : 0.95}
                  stroke={isHover ? '#FFFFFF' : 'none'}
                  strokeWidth={isHover ? 1.2 : 0}
                  onMouseEnter={() => setHoveredPoint(pt)}
                  onMouseLeave={() => setHoveredPoint(null)}
                  className="cursor-pointer transition-all duration-200"
                />
              );
            })}
          </svg>

          {hoveredPoint && (
            <div className="pointer-events-none absolute left-16 top-1 z-20 rounded border border-[#32323E] bg-[#141418]/95 px-2 py-1 font-mono text-[10px] text-[#E4E4EC] shadow-lg">
              <span className="font-semibold text-white">{hoveredPoint.country}</span>: {hoveredPoint.coffee.toFixed(2)} cups / {hoveredPoint.commits} commits
            </div>
          )}
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className="w-[104px] shrink-0 overflow-y-auto border-l border-[#262630] pl-2.5 pr-1 py-1"
        >
          <div className="space-y-1.5">
            {COUNTRIES.map((country) => {
              const isActive = activeCountry === country.name;
              return (
                <button
                  key={country.name}
                  type="button"
                  onClick={() =>
                    setActiveCountry((prev) => (prev === country.name ? null : country.name))
                  }
                  className={`flex w-full items-center gap-2 rounded px-1.5 py-0.5 text-left text-[11px] transition-colors ${
                    isActive
                      ? 'bg-[#242838] text-white'
                      : activeCountry && !isActive
                      ? 'text-[#6E6E80] hover:text-[#D0D0DC]'
                      : 'text-[#C8C8D4] hover:bg-[#222229] hover:text-white'
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: country.color }}
                  />
                  <span className="truncate">{country.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </SelectableWidgetCard>
  );
};
