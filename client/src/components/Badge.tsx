import React from 'react';

interface BadgeProps {
  status: string;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ status, className = '' }) => {
  const getDotAndText = (st: string) => {
    const s = st.toLowerCase();
    if (s === 'active' || s === 'approved' || s === 'verified' || s === 'paid' || s === 'present' || s === 'valid') {
      return { dot: 'bg-emerald-600', text: 'text-zinc-800', surface: 'bg-white border-stone-200' };
    }
    if (s === 'pending' || s === 'pending verification' || s === 'pending renewal' || s === 'probation' || s === 'late' || s === 'draft' || s === 'expiring soon') {
      return { dot: 'bg-amber-500', text: 'text-zinc-800', surface: 'bg-white border-stone-200' };
    }
    if (s === 'rejected' || s === 'archived' || s === 'terminated' || s === 'absent' || s === 'expired') {
      return { dot: 'bg-rose-600', text: 'text-rose-800', surface: 'bg-rose-50/60 border-rose-200/80' };
    }
    if (s === 'on leave' || s === 'half-day' || s === 'finalized') {
      return { dot: 'bg-zinc-600', text: 'text-zinc-800', surface: 'bg-stone-100 border-stone-200' };
    }
    return { dot: 'bg-zinc-400', text: 'text-zinc-700', surface: 'bg-stone-50 border-stone-200' };
  };

  const styles = getDotAndText(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border ${styles.surface} ${styles.text} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
};
