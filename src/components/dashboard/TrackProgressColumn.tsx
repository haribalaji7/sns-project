import React, { useMemo, useState } from 'react';
import { Columns3 } from 'lucide-react';
import type { Container, K8sPod } from '../../types/sentinel';
import type { LiveTelemetrySnapshot } from '../../context/sentinelHooks';
import { SelectableWidgetCard } from './SelectableWidgetCard';

interface TrackProgressColumnProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  liveTelemetry: LiveTelemetrySnapshot | null;
  containers: Container[];
  k8sPods: K8sPod[];
  titleOverrides?: Record<string, string>;
  wideCardIds?: Record<string, boolean>;
  onToggleExpand?: (id: string) => void;
  onRename?: (id: string, nextTitle: string) => void;
  onDuplicate?: (id: string) => void;
  onReset?: (id: string) => void;
}

interface RaceMarker {
  id: string;
  label: string;
  region: string;
  x: number;
  y: number;
}

const RACE_MARKERS: RaceMarker[] = [
  { id: 'na-west', label: 'US-West Node Cluster', region: 'North America', x: 64, y: 54 },
  { id: 'na-east', label: 'US-East Primary Edge', region: 'North America', x: 90, y: 48 },
  { id: 'sa', label: 'SA-East Ingress', region: 'South America', x: 112, y: 102 },
  { id: 'eu', label: 'EU-West Mesh Hub', region: 'Europe', x: 175, y: 44 },
  { id: 'me', label: 'ME-Central Gateway', region: 'Middle East', x: 215, y: 66 },
  { id: 'asia', label: 'AP-South Telemetry POP', region: 'Asia', x: 266, y: 58 },
  { id: 'aus', label: 'AP-Southeast Edge', region: 'Australia', x: 288, y: 104 },
];

const CONTINENT_RECTS: Array<[number, number, number, number]> = [
  [28, 22, 92, 46],
  [44, 46, 86, 66],
  [62, 66, 84, 78],
  [112, 14, 134, 28],
  [92, 80, 118, 96],
  [98, 96, 124, 112],
  [104, 112, 116, 128],
  [158, 26, 200, 46],
  [162, 46, 196, 54],
  [162, 58, 204, 76],
  [172, 76, 202, 96],
  [180, 96, 196, 112],
  [200, 32, 268, 56],
  [208, 56, 276, 74],
  [244, 74, 276, 86],
  [268, 24, 308, 46],
  [284, 52, 294, 68],
  [268, 94, 304, 114],
];

export const TrackProgressColumn: React.FC<TrackProgressColumnProps> = ({
  selectedId,
  onSelect,
  liveTelemetry,
  containers,
  k8sPods,
  titleOverrides = {},
  wideCardIds = {},
  onToggleExpand,
  onRename,
  onDuplicate,
  onReset,
}) => {
  const [hoveredMarker, setHoveredMarker] = useState<RaceMarker | null>(null);
  const progressTitle = titleOverrides['progress-races'] ?? 'Finished races in season';
  const mapTitle = titleOverrides['map-f1'] ?? 'F1 races';

  const readyPods = liveTelemetry?.k8s.readyPods ?? k8sPods.filter((p) => p.status === 'Running').length;
  const totalPods = liveTelemetry?.k8s.totalPods ?? Math.max(1, k8sPods.length);
  const healthyContainers = containers.filter((c) => c.status === 'healthy').length;
  const totalContainers = Math.max(1, containers.length);

  const completedCount = readyPods + healthyContainers;
  const totalCount = Math.max(completedCount, totalPods + totalContainers);
  const pct = Math.max(8, Math.min(100, Math.round((completedCount / totalCount) * 100)));

  const worldDots = useMemo(() => {
    const dots: Array<{ x: number; y: number; key: string }> = [];
    const step = 6;
    for (let x = 24; x <= 316; x += step) {
      for (let y = 14; y <= 130; y += step) {
        const inside = CONTINENT_RECTS.some(
          ([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2
        );
        if (inside && (x * 7 + y * 13) % 11 !== 0) {
          dots.push({ x, y, key: `${x}-${y}` });
        }
      }
    }
    return dots;
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* Card 1: Live Progress Meter Card */}
      <SelectableWidgetCard
        id="progress-races"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['progress-races'] ? '16 × 2' : '8 × 2'}
        title={progressTitle}
        onToggleExpand={onToggleExpand}
        onRename={onRename}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className="flex h-[74px] flex-col justify-between p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 truncate">
            <Columns3 className="h-3.5 w-3.5 shrink-0 text-[#A0A0B0]" />
            <span className="truncate text-[12px] font-medium text-[#E4E4EC]">{progressTitle}</span>
          </div>
          <span
            title={`${completedCount}/${totalCount} ready pods & healthy containers`}
            className="font-mono text-[13px] font-bold tabular-nums text-white"
          >
            {completedCount}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-[#262630]">
          <div
            className="h-full rounded-full bg-[#3B82F6] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </SelectableWidgetCard>

      {/* Card 2: Dot-Matrix World Map Card */}
      <SelectableWidgetCard
        id="map-f1"
        selectedId={selectedId}
        onSelect={onSelect}
        gridSize={wideCardIds['map-f1'] ? '16 × 4' : '8 × 4'}
        title={mapTitle}
        onToggleExpand={onToggleExpand}
        onRename={onRename}
        onDuplicate={onDuplicate}
        onReset={onReset}
        className="flex h-[174px] flex-col justify-between p-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-white">{mapTitle}</h3>
          {hoveredMarker ? (
            <span className="font-mono text-[10px] text-[#93C5FD]">
              {hoveredMarker.region} • {liveTelemetry?.shop.latencyMs ?? 45}ms
            </span>
          ) : (
            <span className="font-mono text-[9px] text-[#A0A0B0]">
              {readyPods}/{totalPods} pods live
            </span>
          )}
        </div>

        <div className="relative flex-1 overflow-hidden pt-1">
          <svg viewBox="0 0 340 136" className="h-full w-full">
            {worldDots.map((dot) => (
              <rect
                key={dot.key}
                x={dot.x}
                y={dot.y}
                width="2.6"
                height="2.6"
                rx="0.5"
                transform={`rotate(45 ${dot.x + 1.3} ${dot.y + 1.3})`}
                fill="#5A5A6A"
                opacity="0.72"
              />
            ))}

            {RACE_MARKERS.map((m) => {
              const isHover = hoveredMarker?.id === m.id;
              return (
                <g
                  key={m.id}
                  onMouseEnter={() => setHoveredMarker(m)}
                  onMouseLeave={() => setHoveredMarker(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={m.x - 9}
                    y={m.y - 6}
                    width="18"
                    height="12"
                    rx="3"
                    fill="#141418"
                    stroke={isHover ? '#60A5FA' : '#A0A0B0'}
                    strokeWidth="0.9"
                  />
                  {[0, 1, 2, 3].map((cx) =>
                    [0, 1].map((cy) => (
                      <rect
                        key={`${cx}-${cy}`}
                        x={m.x - 6.5 + cx * 3.2}
                        y={m.y - 3.3 + cy * 3.2}
                        width="3.2"
                        height="3.2"
                        fill={(cx + cy) % 2 === 0 ? '#FFFFFF' : '#262630'}
                      />
                    ))
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </SelectableWidgetCard>
    </div>
  );
};
