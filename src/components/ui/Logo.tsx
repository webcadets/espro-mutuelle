import { Shield } from 'lucide-react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  withWordmark?: boolean;
  light?: boolean;
}

const SIZES = {
  sm: { box: 'h-8 w-8', icon: 16, text: 'text-lg' },
  md: { box: 'h-10 w-10', icon: 20, text: 'text-xl' },
  lg: { box: 'h-12 w-12', icon: 24, text: 'text-2xl' },
};

export function Logo({ size = 'md', withWordmark = true, light = false }: LogoProps) {
  const s = SIZES[size];
  return (
    <div className="flex items-center gap-2.5">
      <div className={`${s.box} rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-sm`}>
        <Shield size={s.icon} className="text-white" strokeWidth={2.5} />
      </div>
      {withWordmark && (
        <span className={`font-display font-extrabold tracking-tight ${s.text} ${light ? 'text-white' : 'text-ink-900'}`}>
          Espro
        </span>
      )}
    </div>
  );
}
