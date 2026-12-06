import React, { useState } from 'react';
import type { LiveTelemetrySnapshot } from '../../context/sentinelHooks';
import { SelectableWidgetCard } from './SelectableWidgetCard';

interface ObservabilityHeatmapProps {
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

const HEATMAP_ROWS: Array<{ industry: string; bias: number }> = [
  { industry: 'Finance', bias: 0.04 },
  { industry: 'Healthcare', bias: 0.01 },
  { industry: 'Tech', bias: 0.14 },
  { industry: 'Retail', bias: -0.02 },
  { industry: 'Government', bias: -0.05 },
  { industry: 'Education', bias: -0.06 },
  { industry: 'Energy', bias: 0.03 },
];

const COLUMNS = 12;

const HEAT_SCALE = [
  '#064E3B',
  '#065F46',
  '#047857',
  '#059669',
  '#0A8F6E',
  '#0D9488',
  '#10A38A',
  '#14B8A6',
  '#1DC4B1',
  '#24CEBC',
  '#2DD4BF',
  '#5EEAD4',
];

export const ObservabilityHeatmap: React.FC<ObservabilityHeatmapProps> = ({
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
  const [hoveredCell, setHoveredCell] = useState<{
    industry: string;
    col: number;
    spend: string;
  } | null>(null);

  const cardTitle = titleOverride ?? 'Observability spent (in Billion USD) by industry';

  return (
    <SelectableWidgetCard
      id="chart-heatmap"
      selectedId={selectedId}
      onSelect={onSelect}
      gridSize={isWide ? '16 × 5' : '8 × 5'}
      title={cardTitle}
      onToggleExpand={onToggleExpand}
      onRename={onRename}
      onDuplicate={onDuplicate}
      onReset={onReset}
      className="flex h-[260px] flex-col justify-between p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="truncate text-[13px] font-semibold text-white">{cardTitle}</h3>
        {liveTelemetry && (
          <span className="shrink-0 font-mono text-[9px] text-[#A0A0B0]">
            {liveTelemetry.timeLabel}
          </span>
        )}
      </div>

      <div className="relative mt-2.5 flex flex-1 flex-col justify-between py-0.5">
        {HEATMAP_ROWS.map((row, rIdx) => (
          <div key={row.industry} className="flex flex-1 items-center gap-2.5 py-[1.5px]">
            <span className="w-[68px] shrink-0 text-right text-[11px] text-[#A0A0B0]">
              {row.industry}
            </span>
            <div className="grid h-full flex-1 grid-cols-12 gap-[2px]">
              {Array.from({ length: COLUMNS }).map((_, cIdx) => {
                const sample = telemetryHistory[telemetryHistory.length - 1 - (COLUMNS - 1 - cIdx)];
                const liveMod = sample ? (sample.host.cpuPct - 20) / 220 : 0;
                const rawScore = cIdx / (COLUMNS - 1) + row.bias + liveMod;
                const clamped = Math.max(0, Math.min(1, rawScore));
                const colorIdx = Math.min(
                  HEAT_SCALE.length - 1,
                  Math.floor(clamped * (HEAT_SCALE.length - 1))
                );
                const spendVal = (
                  0.8 +
                  cIdx * 1.15 +
                  (row.bias + 0.08 + liveMod) * 6.5 +
                  (rIdx % 2) * 0.25
                ).toFixed(1);
                const isHover =
                  hoveredCell?.industry === row.industry && hoveredCell?.col === cIdx;

                return (
                  <div
                    key={cIdx}
                    onMouseEnter={() =>
                      setHoveredCell({ industry: row.industry, col: cIdx, spend: spendVal })
                    }
                    onMouseLeave={() => setHoveredCell(null)}
                    style={{ backgroundColor: HEAT_SCALE[colorIdx] }}
                    className={`h-full w-full cursor-pointer rounded-[2px] transition-all duration-300 ${
                      isHover ? 'z-10 scale-[1.06] ring-1 ring-white' : ''
                    }`}
                  />
                );
              })}
            </div>
          </div>
        ))}

        {hoveredCell && (
          <div className="pointer-events-none absolute right-1 top-0 z-20 rounded border border-[#32323E] bg-[#141418]/95 px-2.5 py-1 font-mono text-[10px] tabular-nums text-[#E4E4EC] shadow-lg">
            <span className="font-sans font-semibold text-white">{hoveredCell.industry}</span> (T
            {hoveredCell.col + 1}): ${hoveredCell.spend}B
          </div>
        )}
      </div>
    </SelectableWidgetCard>
  );
};
