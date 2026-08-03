import { getCategoryIcon } from '@/lib/documentCategories';

interface CategoryIconProps {
  name: string;
  color?: string;
  size?: number;
  className?: string;
}

export function CategoryIcon({ name, color = '#14b8a6', size = 18, className = '' }: CategoryIconProps) {
  const Icon = getCategoryIcon(name);
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl shrink-0 ${className}`}
      style={{ backgroundColor: `${color}20`, color }}
    >
      <Icon size={size} className="m-2" />
    </span>
  );
}

export function CategoryIconSmall({ name, color = '#14b8a6', size = 16 }: CategoryIconProps) {
  const Icon = getCategoryIcon(name);
  return <Icon size={size} style={{ color }} className="shrink-0" />;
}
