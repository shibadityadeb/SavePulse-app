import { UrgencyLevel } from '../../types';
import { URGENCY_CONFIG } from '../../utils';

interface Props {
  level: UrgencyLevel;
  pulse?: boolean;
  size?: 'sm' | 'md';
}

export const UrgencyBadge = ({ level, pulse, size = 'md' }: Props) => {
  const cfg = URGENCY_CONFIG[level];
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full text-white font-semibold ${sizeClass} ${cfg.bg}`}>
      <span className={`h-1.5 w-1.5 rounded-full bg-white ${pulse ? 'animate-pulse-fast' : ''}`} />
      {cfg.label}
    </span>
  );
};
