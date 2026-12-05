import React, { useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut, X } from 'lucide-react';
import { useSentinel } from '../context/SentinelContext';
import { HealthBadge } from '../components/StatusBadge';
import type { TopologyEdge, TopologyNode } from '../types/sentinel';

export const ServiceTopology: React.FC = () => {
  const { activeEnvironment, topologyNodes, topologyEdges, setActivePage } = useSentinel();
  const [zoom, setZoom] = useState(1);
  const [selectedNode, setSelectedNode] = useState<TopologyNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<TopologyEdge | null>(null);
  const [healthFilter, setHealthFilter] = useState<'all' | 'degraded'>('all');

  const envNodes = topologyNodes.filter(
    (n) => n.environmentId === activeEnvironment && (healthFilter === 'all' || n.status !== 'healthy')
  );
  const nodeIds = new Set(envNodes.map((n) => n.id));
  const envEdges = topologyEdges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));

  const statusStroke = (status: string) => {
    if (status === 'critical') return '#F43F5E';
    if (status === 'degraded') return '#F59E0B';
    return '#10B981';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-white">Service Topology & Dependency Map</h1>
          <p className="text-xs text-slate-400">
            Interactive dependency graph showing causal health, downstream impact paths, and verified connections.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value as 'all' | 'degraded')}
            className="rounded border border-[#242C3A] bg-[#131822] px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All Services</option>
            <option value="degraded">Degraded / Critical Only</option>
          </select>
          <button
            onClick={() => setZoom((z) => Math.min(z + 0.15, 1.5))}
            className="rounded border border-[#242C3A] bg-[#131822] p-1.5 text-slate-300 hover:text-white"
            title="Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(z - 0.15, 0.7))}
            className="rounded border border-[#242C3A] bg-[#131822] p-1.5 text-slate-300 hover:text-white"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="rounded border border-[#242C3A] bg-[#131822] p-1.5 text-slate-300 hover:text-white"
            title="Fit to Screen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive SVG Canvas */}
        <div className="sentinel-panel relative overflow-hidden p-4 lg:col-span-9 min-h-[420px] flex items-center justify-center bg-[#090B10]">
          {envNodes.length === 0 ? (
            <div className="text-xs text-slate-500">No services match the current filter in this environment.</div>
          ) : (
            <svg
              viewBox="0 0 900 360"
              className="w-full h-full transition-transform duration-200"
              style={{ transform: `scale(${zoom})` }}
            >
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
                </marker>
              </defs>

              {/* Edges */}
              {envEdges.map((edge) => {
                const src = envNodes.find((n) => n.id === edge.source);
                const tgt = envNodes.find((n) => n.id === edge.target);
                if (!src || !tgt) return null;
                const isDegraded = edge.status === 'degraded';
                return (
                  <g
                    key={edge.id}
                    onClick={() => {
                      setSelectedEdge(edge);
                      setSelectedNode(null);
                    }}
                    className="cursor-pointer"
                  >
                    <line
                      x1={src.x + 70}
                      y1={src.y + 24}
                      x2={tgt.x - 6}
                      y2={tgt.y + 24}
                      stroke={isDegraded ? '#F59E0B' : '#334155'}
                      strokeWidth={isDegraded ? 2.5 : 1.5}
                      strokeDasharray={edge.status === 'unobserved' ? '4 4' : undefined}
                      markerEnd="url(#arrow)"
                    />
                  </g>
                );
              })}

              {/* Nodes */}
              {envNodes.map((node) => (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => {
                    setSelectedNode(node);
                    setSelectedEdge(null);
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    width="145"
                    height="48"
                    rx="6"
                    fill="#11151E"
                    stroke={selectedNode?.id === node.id ? '#6366F1' : statusStroke(node.status)}
                    strokeWidth={selectedNode?.id === node.id ? 2.5 : 1.5}
                  />
                  <text x="10" y="20" fill="#F8FAFC" fontSize="11" fontWeight="600">
                    {node.label}
                  </text>
                  <text x="10" y="36" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    {node.rps ?? 0} rps · {node.latencyMs ?? 0}ms
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>

        {/* Contextual Detail Drawer */}
        <div className="sentinel-panel p-4 lg:col-span-3">
          <div className="flex items-center justify-between border-b border-[#1E2430] pb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {selectedNode ? 'Service Details' : selectedEdge ? 'Dependency Details' : 'Inspector'}
            </h3>
            {(selectedNode || selectedEdge) && (
              <button
                onClick={() => {
                  setSelectedNode(null);
                  setSelectedEdge(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {!selectedNode && !selectedEdge && (
            <p className="mt-6 text-xs text-slate-500 text-center">
              Click any service node or dependency edge to inspect health, latency, and ownership.
            </p>
          )}

          {selectedNode && (
            <div className="mt-3 space-y-3 text-xs">
              <div className="font-semibold text-white text-sm">{selectedNode.label}</div>
              <HealthBadge status={selectedNode.status} size="md" />
              <div className="space-y-1.5 pt-2 border-t border-[#1E2430]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Kind:</span>
                  <span className="font-mono text-slate-200 uppercase">{selectedNode.kind}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Throughput:</span>
                  <span className="font-mono text-slate-200">{selectedNode.rps ?? 0} rps</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Latency:</span>
                  <span className="font-mono text-slate-200">{selectedNode.latencyMs ?? 0} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Error Rate:</span>
                  <span className="font-mono text-slate-200">{selectedNode.errorRatePct ?? 0}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Owner:</span>
                  <span className="text-slate-200">{selectedNode.owner}</span>
                </div>
              </div>
              <button
                onClick={() => setActivePage('observability')}
                className="w-full rounded border border-indigo-500/40 bg-indigo-500/15 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25"
              >
                Inspect Metrics & Logs
              </button>
            </div>
          )}

          {selectedEdge && (
            <div className="mt-3 space-y-2 text-xs">
              <div className="font-semibold text-white">Dependency Link</div>
              <div className="flex justify-between">
                <span className="text-slate-400">Protocol:</span>
                <span className="font-mono text-slate-200">{selectedEdge.protocol}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="font-mono text-slate-200 uppercase">{selectedEdge.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Latency:</span>
                <span className="font-mono text-slate-200">{selectedEdge.latencyMs ?? 0} ms</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
