import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './Button.tsx';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'md',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  }[maxWidth];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#222B52]/40 backdrop-blur-xs transition-opacity duration-200"
        aria-hidden="true"
      />

      {/* Dialog Sheet */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal_title' : undefined}
        className={`relative w-full ${widthClasses} overflow-hidden rounded-3xl border border-[#E6E8F0] bg-white p-6 shadow-2xl transition duration-200 dark:border-slate-800 dark:bg-slate-900 sm:p-8`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            {title && (
              <h3
                id="modal_title"
                className="font-extrabold text-lg text-[#222B52] dark:text-white sm:text-xl"
              >
                {title}
              </h3>
            )}
            {description && (
              <p className="mt-1 text-xs text-[#69718B] dark:text-slate-400 sm:text-sm">
                {description}
              </p>
            )}
          </div>
          <IconButton
            variant="ghost"
            size="sm"
            ariaLabel="إغلاق"
            onClick={onClose}
            className="text-[#69718B] hover:text-[#222B52]"
          >
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="mt-5">{children}</div>

        {footer && (
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#E6E8F0] pt-4 dark:border-slate-800">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export interface ProgressBarProps {
  value: number; // 0 to 100
  max?: number;
  label?: string;
  showPercent?: boolean;
  variant?: 'primary' | 'mint' | 'amber';
  size?: 'sm' | 'md';
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  max = 100,
  label,
  showPercent = false,
  variant = 'primary',
  size = 'md',
  className = '',
}) => {
  const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)));

  const heightClasses = {
    sm: 'h-1.5',
    md: 'h-2.5',
  }[size];

  const fillColors = {
    primary: 'bg-[#6657E8]',
    mint: 'bg-[#23B99A]',
    amber: 'bg-[#FFB84D]',
  }[variant];

  return (
    <div className={`w-full ${className}`}>
      {(label || showPercent) && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#69718B]">
          {label && <span>{label}</span>}
          {showPercent && <span className="font-mono tabular-nums">{percentage}%</span>}
        </div>
      )}
      <div
        className={`w-full overflow-hidden rounded-full bg-[#EEEAFE] dark:bg-slate-800 ${heightClasses}`}
      >
        <div
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
          className={`h-full rounded-full transition-all duration-300 ${fillColors}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
