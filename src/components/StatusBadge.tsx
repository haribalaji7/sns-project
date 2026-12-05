import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  HelpCircle,
  PauseCircle,
  XCircle,
} from 'lucide-react';
import type { HealthStatus, Severity } from '../types/sentinel';

export const HealthBadge: React.FC<{ status: HealthStatus; size?: 'sm' | 'md' }> = ({
  status,
  size = 'sm',
}) => {
  const config: Record<HealthStatus, { label: string; cls: string; Icon: React.ElementType }> = {
    healthy: {
      label: 'Healthy',
      cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
      Icon: CheckCircle2,
    },
    degraded: {
      label: 'Degraded',
      cls: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      Icon: AlertTriangle,
    },
    critical: {
      label: 'Critical',
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/40',
      Icon: XCircle,
    },
    unknown: {
      label: 'Unknown',
      cls: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
      Icon: HelpCircle,
    },
    inactive: {
      label: 'Inactive',
      cls: 'bg-slate-500/10 text-slate-500 border-slate-600/30',
      Icon: PauseCircle,
    },
  };

  const { label, cls, Icon } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium ${cls} ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{label}</span>
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: Severity }> = ({ severity }) => {
  const config: Record<Severity, { label: string; cls: string }> = {
    critical: { label: 'CRITICAL', cls: 'bg-rose-500/15 text-rose-400 border-rose-500/40' },
    high: { label: 'HIGH', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/40' },
    medium: { label: 'MEDIUM', cls: 'bg-yellow-500/10 text-yellow-300 border-yellow-500/30' },
    low: { label: 'LOW', cls: 'bg-sky-500/10 text-sky-400 border-sky-500/30' },
    info: { label: 'INFO', cls: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30' },
  };
  const { label, cls } = config[severity];
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider ${cls}`}>
      <CircleDot className="h-2.5 w-2.5" />
      {label}
    </span>
  );
};
