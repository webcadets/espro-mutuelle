import { type ReactNode } from 'react';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'brand' | 'info';

interface BadgeProps {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}

const TONES: Record<Tone, { bg: string; text: string; dot: string }> = {
  success: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  warning: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  danger: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  neutral: { bg: 'bg-ink-100', text: 'text-ink-600', dot: 'bg-ink-400' },
  brand: { bg: 'bg-brand-50', text: 'text-brand-700', dot: 'bg-brand-500' },
  info: { bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500' },
};

export function Badge({ children, tone = 'neutral', dot = false, className = '' }: BadgeProps) {
  const t = TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${t.bg} ${t.text} ${className}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />}
      {children}
    </span>
  );
}
