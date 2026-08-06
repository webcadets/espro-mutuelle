import { type ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-[900px]',
};

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className={`relative flex max-h-[90vh] w-[95vw] ${SIZES[size]} flex-col rounded-2xl bg-white shadow-card-lg animate-fade-in`}>
        {(title || description) && (
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-ink-100 p-4 sm:p-5">
            <div className="min-w-0">
              {title && <h3 className="font-display font-semibold text-lg text-ink-900">{title}</h3>}
              {description && <p className="text-sm text-ink-500 mt-1">{description}</p>}
            </div>
            <button
              onClick={onClose}
              className="shrink-0 h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-400 hover:bg-ink-100 hover:text-ink-700 transition"
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-col-reverse justify-end gap-2 rounded-b-2xl border-t border-ink-100 bg-ink-50/50 p-4 [&>button]:w-full sm:flex-row sm:items-center sm:gap-3 sm:p-5 sm:[&>button]:w-auto">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
