import React from 'react';
import { AlertCircle } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftElement, rightElement, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? `input_${label.replace(/\s+/g, '_')}` : undefined);

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-xs font-bold text-[#222B52] dark:text-slate-200"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {leftElement && (
            <div className="pointer-events-none absolute start-3.5 flex items-center text-[#69718B]">
              {leftElement}
            </div>
          )}

          <input
            id={inputId}
            ref={ref}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm font-medium text-[#222B52] placeholder:text-[#69718B]/60 transition focus:outline-none focus:ring-2 disabled:bg-[#F4F5FA] disabled:opacity-60 dark:bg-slate-900 dark:text-white ${
              error
                ? 'border-[#D95365] focus:border-[#D95365] focus:ring-[#D95365]/20'
                : 'border-[#E6E8F0] focus:border-[#6657E8] focus:ring-[#6657E8]/15 dark:border-slate-800'
            } ${leftElement ? 'ps-10' : ''} ${rightElement ? 'pe-10' : ''} ${className}`}
            {...props}
          />

          {rightElement && (
            <div className="absolute end-3.5 flex items-center text-[#69718B]">
              {rightElement}
            </div>
          )}
        </div>

        {error && (
          <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#D95365]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!error && hint && (
          <p className="mt-1.5 text-[11px] font-medium text-[#69718B] dark:text-slate-400">
            {hint}
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
