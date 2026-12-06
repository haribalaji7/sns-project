import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import type { LiveTelemetrySnapshot } from '../../context/sentinelHooks';
import { SelectableWidgetCard } from './SelectableWidgetCard';

interface TrendsInMotionCardProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  telemetryHistory: LiveTelemetrySnapshot[];
  liveTelemetry: LiveTelemetrySnapshot | null;
  titleOverride?: string;
  isWide?: boolean;
  onToggleExpand?: (id: string) => void;
  onRename?: (id: string, nextTitle: string) => void;
  onDuplicate?: (id: string) => void;
  onReset?: (id: string) => void;
}

const WAVE_SERIES = [
  { id: 'cpu', name: 'Host CPU', color: '#2DD4BF', phase: 0.0, freq: 2.35 },
  { id: 'mem', name: 'Host Mem', color: '#10B981', phase: 0.36, freq: 2.35 },
  { id: 'api', name: 'API Latency', color: '#3B82F6', phase: 0.72, freq: 2.35 },
  { id: 'docker', name: 'Docker Load', color: '#6366F1', phase: 1.08, freq: 2.35 },
  { id: 'k8s', name: 'K8s Pods', color: '#8B5CF6', phase: 1.44, freq: 2.35 },
  { id: 'events', name: 'Event Rate', color: '#EC4899', phase: 1.80, freq: 2.35 },
];

const SAMPLE_COUNT = 96;

export const TrendsInMotionCard: React.FC<TrendsInMotionCardProps> = ({
  selectedId,
  onSelect,
  telemetryHistory,
  liveTelemetry,
  titleOverride,
  isWide = false,
  onToggleExpand,
  onRename,
  onDuplicate,
  onReset,
}) => {
  const [dayOffset, setDayOffset] = useState(0);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const cardTitle = titleOverride ?? 'Trends in motion';

  // Use live sample timestamps when streaming, otherwise stepped labels
  const xTickLabels = useMemo(() => {
    if (telemetryHistory.length >= 4 && dayOffset === 0) {
      const step = Math.max(1, Math.floor((telemetryHistory.length - 1) / 3));
      return [
        telemetryHistory[0]?.timeLabel ?? 'T-3',
        telemetryHistory[Math.min(telemetryHistory.length - 1, step)]?.timeLabel ?? 'T-2',
        telemetryHistory[Math.min(telemetryHistory.length - 1, step * 2)]?.timeLabel ?? 'T-1',
        telemetryHistory[telemetryHistory.length - 1]?.timeLabel ?? 'Now',
      ];
    }
    const baseDay = 3 + dayOffset;
    return [0, 1, 2, 3].map((idx) => `Feb ${Math.max(1, baseDay + idx)}`);
  }, [dayOffset, telemetryHistory]);

  const chartLeft = 32;
  const chartRight = 546;
  const chartTop = 14;
  const chartBottom = 148;
  const plotW = chartRight - chartLeft;
  const plotH = chartBottom - chartTop;
  const midY = chartTop + plotH / 2;
  const ampY = plotH * 0.44;

  // Modulate live waveforms with real telemetry deltas + history length
  const livePhaseShift = telemetryHistory.length * 0.22;
  const cpuAmpFactor = liveTelemetry ? 0.78 + Math.min(0.22, liveTelemetry.host.cpuPct / 200) : 1;

  const paths = useMemo(() => {
    return WAVE_SERIES.map((series, sIdx) => {
      const points: { x: number; y: number; val: number }[] = [];
      const histLen = telemetryHistory.length;
      for (let i = 0; i < SAMPLE_COUNT; i += 1) {
        const t = i / (SAMPLE_COUNT - 1);
        let liveJitter = 0;
        if (histLen > 0) {
          const sample = telemetryHistory[Math.min(histLen - 1, Math.floor(t * histLen))];
          if (sample) {
            if (sIdx === 0) liveJitter = (sample.host.cpuPct - 25) / 140;
            else if (sIdx === 1) liveJitter = (sample.host.memoryPct - 55) / 180;
            else if (sIdx === 2 && sample.shop.latencyMs !== null) {
              liveJitter = (sample.shop.latencyMs - 40) / 160;
            }
          }
        }
        const angle = t * Math.PI * 2 * series.freq - series.phase + dayOffset * 0.45 + livePhaseShift;
        const val = Math.max(-1, Math.min(1, Math.sin(angle) * cpuAmpFactor + liveJitter * 0.18));
        const x = chartLeft + t * plotW;
        const y = midY - val * ampY;
        points.push({ x, y, val });
      }
      const d = points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
        .join(' ');
      return { ...series, d, points };
    });
  }, [ampY, chartLeft, cpuAmpFactor, dayOffset, livePhaseShift, midY, plotW, telemetryHistory]);

  const hoverX = hoverIdx !== null ? chartLeft + (hoverIdx / (SAMPLE_COUNT - 1)) * plotW : null;

  return (
    <SelectableWidgetCard
      id="chart-trends"
      selectedId={selectedId}
      onSelect={onSelect}
      gridSize={isWide ? '24 × 6' : '12 × 6'}
      title={cardTitle}
      onToggleExpand={onToggleExpand}
      onRename={onRename}
      onDuplicate={onDuplicate}
      onReset={() => {
        setDayOffset(0);
        onReset?.('chart-trends');
      }}
      className="flex h-[228px] flex-col justify-between p-3.5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-[13px] font-semibold text-white">{cardTitle}</h3>
          {liveTelemetry && (
            <span className="rounded bg-[#2DD4BF]/10 px-1.5 py-0.5 font-mono text-[9px] text-[#2DD4BF]">
              CPU {liveTelemetry.host.cpuPct}% • MEM {liveTelemetry.host.memoryPct}%
            </span>
          )}
        </div>
        <span
          title="Live time-series window"
          className="flex h-6 w-6 items-center justify-center rounded border border-[#2C2C36] bg-[#1F1F26] text-[#A0A0B0]"
        >
          <Clock className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="relative flex-1 pt-1">
        <svg
          viewBox="0 0 560 162"
          className="h-full w-full overflow-visible"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * 560;
            const norm = Math.max(0, Math.min(1, (relX - chartLeft) / plotW));
            setHoverIdx(Math.round(norm * (SAMPLE_COUNT - 1)));
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {[
            { label: '1', y: midY - ampY },
            { label: '0', y: midY },
            { label: '-1', y: midY + ampY },
          ].map((tick) => (
            <g key={tick.label}>
              <line
                x1={chartLeft}
                y1={tick.y}
                x2={chartRight}
                y2={tick.y}
                stroke="#2A2A34"
                strokeWidth="1"
              />
              <text
                x={chartLeft - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fill="#A0A0B0"
                className="font-mono text-[10px] tabular-nums"
              >
                {tick.label}
              </text>
            </g>
          ))}

          <line x1={chartLeft} y1={chartTop} x2={chartLeft} y2={chartBottom} stroke="#30303C" strokeWidth="1" />

          {paths.map((curve) => (
            <path
              key={curve.id}
              d={curve.d}
              fill="none"
              stroke={curve.color}
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={0.92}
            />
          ))}

          {hoverIdx !== null && hoverX !== null && (
            <g>
              <line
                x1={hoverX}
                y1={chartTop}
                x2={hoverX}
                y2={chartBottom}
                stroke="#60A5FA"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              {paths.map((curve) => {
                const pt = curve.points[hoverIdx];
                return (
                  <circle
                    key={curve.id}
                    cx={pt.x}
                    cy={pt.y}
                    r="3"
                    fill={curve.color}
                    stroke="#19191E"
                    strokeWidth="1.2"
                  />
                );
              })}
            </g>
          )}
        </svg>

        {hoverIdx !== null && (
          <div className="pointer-events-none absolute right-2 top-1 z-20 rounded border border-[#32323E] bg-[#141418]/95 px-2 py-1 font-mono text-[10px] text-[#E4E4EC] shadow-lg">
            <div className="grid grid-cols-3 gap-x-2.5 gap-y-0.5 tabular-nums">
              {paths.map((curve) => (
                <span key={curve.id} className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: curve.color }} />
                  {curve.name.split(' ')[1] ?? curve.name}: {curve.points[hoverIdx].val.toFixed(2)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-0.5 flex items-center justify-between px-1 text-[#A0A0B0]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDayOffset((d) => d - 1);
          }}
          title="Previous window"
          className="flex h-5 w-5 items-center justify-center rounded text-[#A0A0B0] hover:bg-[#24242E] hover:text-white"
        >
          <ArrowLeft className="h-3 w-3" />
        </button>

        <div className="grid flex-1 grid-cols-4 text-center font-mono text-[10px] tabular-nums text-[#A0A0B0]">
          {xTickLabels.map((lbl, idx) => (
            <span key={`${lbl}-${idx}`}>{lbl}</span>
          ))}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDayOffset((d) => d + 1);
          }}
          title="Next window"
          className="flex h-5 w-5 items-center justify-center rounded text-[#A0A0B0] hover:bg-[#24242E] hover:text-white"
        >
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </SelectableWidgetCard>
  );
};
