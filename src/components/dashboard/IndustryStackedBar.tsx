import React, { useMemo, useState } from 'react';
import type { LiveTelemetrySnapshot } from '../../context/sentinelHooks';
import { SelectableWidgetCard } from './SelectableWidgetCard';

interface IndustryStackedBarProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  liveTelemetry: LiveTelemetrySnapshot | null;
  templateMode: 'all' | 'k8s' | 'api';
  titleOverride?: string;
  gridSize?: string;
  onRename?: (id: string, nextTitle: string) => void;
  onDuplicate?: (id: string) => void;
  onToggleExpand?: (id: string) => void;
  onReset?: (id: string) => void;
}

interface IndustryMigrationRow {
  industry: string;
  teal: number;
  purple: number;
  coral: number;
}

const BASE_ROWS: IndustryMigrationRow[] = [
  { industry: 'Finance', teal: 78, purple: 268, coral: 44 },
  { industry: 'Healthcare', teal: 70, purple: 248, coral: 38 },
  { industry: 'Tech', teal: 92, purple: 306, coral: 52 },
  { industry: 'Retail', teal: 56, purple: 176, coral: 32 },
  { industry: 'Government', teal: 48, purple: 158, coral: 28 },
  { industry: 'Education', teal: 52, purple: 142, coral: 24 },
  { industry: 'Energy', teal: 60, purple: 212, coral: 46 },
];

const MAX_DOMAIN = 460;

export const IndustryStackedBar: React.FC<IndustryStackedBarProps> = ({
  selectedId,
  onSelect,
  liveTelemetry,
  templateMode,
  titleOverride,
  gridSize = '8 × 5',
  onRename,
  onDuplicate,
  onToggleExpand,
  onReset,
}) => {
  const [hoveredRow, setHoveredRow] = useState<IndustryMigrationRow | null>(null);
  const cardTitle = titleOverride ?? 'Cloud migration statistics by industry';

  const rows = useMemo(() => {
    const cpuDelta = liveTelemetry ? Math.round((liveTelemetry.host.cpuPct - 18) * 0.4) : 0;
    const memDelta = liveTelemetry ? Math.round((liveTelemetry.host.memoryPct - 55) * 0.25) : 0;
    const modeBias = templateMode === 'k8s' ? 14 : templateMode === 'api' ? -10 : 0;

    return BASE_ROWS.map((r, idx) => ({
      industry: r.industry,
      teal: Math.max(24, r.teal + cpuDelta + (idx % 2 === 0 ? 4 : -2)),
      purple: Math.max(80, r.purple + memDelta + modeBias),
      coral: Math.max(18, r.coral + Math.round(cpuDelta * 0.3)),
    }));
  }, [liveTelemetry, templateMode]);

  return (
    <SelectableWidgetCard
      id="chart-cloud-migration"
      selectedId={selectedId}
      onSelect={onSelect}
      gridSize={gridSize}
      title={cardTitle}
      onRename={onRename}
      onDuplicate={onDuplicate}
      onToggleExpand={onToggleExpand}
      onReset={onReset}
      className="flex h-[260px] flex-col justify-between p-3.5"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-white">{cardTitle}</h3>
        {liveTelemetry && (
          <span className="font-mono text-[9px] text-[#2DD4BF]">
            {liveTelemetry.docker.runningCount} containers live
          </span>
        )}
      </div>

      <div className="relative mt-2 flex-1">
        <div className="pointer-events-none absolute inset-y-0 left-[78px] right-2">
          {[0, 200, 400].map((tick) => (
            <div
              key={tick}
              style={{ left: `${(tick / MAX_DOMAIN) * 100}%` }}
              className="absolute inset-y-0 w-px bg-[#2A2A34]"
            />
          ))}
        </div>

        <div className="relative z-10 flex h-full flex-col justify-between py-0.5">
          {rows.map((row) => {
            const tealPct = (row.teal / MAX_DOMAIN) * 100;
            const purplePct = (row.purple / MAX_DOMAIN) * 100;
            const coralPct = (row.coral / MAX_DOMAIN) * 100;
            const isHover = hoveredRow?.industry === row.industry;

            return (
              <div
                key={row.industry}
                onMouseEnter={() => setHoveredRow(row)}
                onMouseLeave={() => setHoveredRow(null)}
                className="flex items-center gap-2.5"
              >
                <span
                  className={`w-[68px] shrink-0 text-right text-[11px] transition-colors ${
                    isHover ? 'font-medium text-white' : 'text-[#A0A0B0]'
                  }`}
                >
                  {row.industry}
                </span>

                <div className="flex h-[15px] flex-1 items-center pr-2">
                  <div className="flex h-full w-full items-center gap-[1.5px]">
                    <div
                      style={{ width: `${tealPct}%` }}
                      className="h-full rounded-l-[2px] bg-[#2DD4BF] transition-all duration-500"
                    />
                    <div
                      style={{ width: `${purplePct}%` }}
                      className="h-full bg-[#8B5CF6] transition-all duration-500"
                    />
                    <div
                      style={{ width: `${coralPct}%` }}
                      className="h-full rounded-r-[2px] bg-[#F43F5E] transition-all duration-500"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {hoveredRow && (
          <div className="pointer-events-none absolute right-2 top-0 z-20 rounded border border-[#32323E] bg-[#141418]/95 px-2.5 py-1.5 font-mono text-[10px] text-[#E4E4EC] shadow-lg">
            <div className="mb-0.5 font-sans font-semibold text-white">{hoveredRow.industry}</div>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="text-[#2DD4BF]">Cloud {hoveredRow.teal}%</span>
              <span className="text-[#8B5CF6]">Mesh {hoveredRow.purple}%</span>
              <span className="text-[#F43F5E]">Legacy {hoveredRow.coral}%</span>
            </div>
          </div>
        )}
      </div>

      <div className="relative mt-1.5 h-4">
        <div className="relative ml-[78px] mr-2 h-full">
          {[0, 200, 400].map((tick) => (
            <span
              key={tick}
              style={{ left: `${(tick / MAX_DOMAIN) * 100}%` }}
              className={`absolute font-mono text-[10px] tabular-nums text-[#A0A0B0] ${
                tick === 0 ? 'translate-x-0' : '-translate-x-1/2'
              }`}
            >
              {tick}%
            </span>
          ))}
        </div>
      </div>
    </SelectableWidgetCard>
  );
};
