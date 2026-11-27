import { Link } from 'react-router-dom';
import { Logo } from '@/components/ui/Logo';
import { buildMutualistTheme } from '@/lib/branding/mutualistTheme';
import type { Mutuelle } from '@/lib/types';

interface MutualistBrandMarkProps {
  mutuelle: Pick<Mutuelle, 'name' | 'primary_color' | 'secondary_color'> | null;
  logoUrl?: string | null;
  homeHref: string;
}

/** Dynamic mutuelle identity (logo/name/colors) shown in the authenticated mutualist portal header. */
export function MutualistBrandMark({ mutuelle, logoUrl, homeHref }: MutualistBrandMarkProps) {
  const theme = buildMutualistTheme(mutuelle?.primary_color, mutuelle?.secondary_color);

  return (
    <Link to={homeHref} className="flex items-center gap-2.5 min-w-0">
      {logoUrl ? (
        <div
          className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
          style={{ backgroundColor: theme.primaryPale, border: `1.5px solid ${theme.primaryBorder}` }}
        >
          <img src={logoUrl} alt={`Logo ${mutuelle?.name ?? ''}`} className="h-full w-full object-cover" />
        </div>
      ) : (
        <Logo size="sm" withWordmark={false} />
      )}
      {mutuelle?.name && (
        <span className="hidden sm:block text-sm font-semibold text-ink-900 truncate">{mutuelle.name}</span>
      )}
    </Link>
  );
}

