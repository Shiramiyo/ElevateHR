import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  change?: string;
  isPositive?: boolean;
  icon?: LucideIcon;
  iconBgColor?: string;
  iconColor?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  change,
  isPositive = true,
  icon: Icon,
}) => {
  return (
    <div className="bg-white p-5 border border-stone-200 rounded-lg">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-500">{title}</p>
        {Icon && <Icon className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl font-semibold text-zinc-900 tracking-tight tabular-nums">{value}</span>
        {change && (
          <span className={`text-xs font-medium tabular-nums ${isPositive ? 'text-accent-600' : 'text-rose-600'}`}>
            {change}
          </span>
        )}
      </div>
      {subtitle && <p className="text-xs text-zinc-500 mt-1">{subtitle}</p>}
    </div>
  );
};
