import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'mint' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-45 disabled:pointer-events-none shrink-0 whitespace-nowrap active:scale-[0.98] select-none';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 rounded-xl gap-1.5 h-8',
    md: 'text-sm px-4 py-2 rounded-xl gap-2 h-10',
    lg: 'text-base px-5 py-2.5 rounded-2xl gap-2.5 h-12 font-semibold',
  }[size];

  const variantClasses = {
    primary:
      'bg-[#6657E8] text-white hover:bg-[#5748D6] active:bg-[#4A3BC2] focus-visible:ring-[#6657E8] shadow-xs',
    secondary:
      'bg-[#EEEAFE] text-[#6657E8] hover:bg-[#E2DCFD] active:bg-[#D5CCFC] focus-visible:ring-[#6657E8] font-semibold',
    mint:
      'bg-[#23B99A] text-white hover:bg-[#1DA084] active:bg-[#188B73] focus-visible:ring-[#23B99A] shadow-xs',
    outline:
      'border border-[#E6E8F0] bg-white text-[#222B52] hover:bg-[#F4F5FA] hover:border-[#D1D5E4] focus-visible:ring-[#6657E8] dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100 dark:hover:bg-slate-800',
    ghost:
      'text-[#222B52] hover:bg-[#EEEAFE]/60 hover:text-[#6657E8] active:bg-[#EEEAFE] focus-visible:ring-[#6657E8] dark:text-slate-200 dark:hover:bg-slate-800',
    danger:
      'bg-[#D95365] text-white hover:bg-[#C44354] active:bg-[#B03444] focus-visible:ring-[#D95365] shadow-xs',
  }[variant];

  return (
    <button
      disabled={disabled || isLoading}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin text-current" />
      ) : (
        <>
          {leftIcon && <span className="shrink-0">{leftIcon}</span>}
          {children}
          {rightIcon && <span className="shrink-0">{rightIcon}</span>}
        </>
      )}
    </button>
  );
};

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  ariaLabel: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  variant = 'outline',
  size = 'md',
  isLoading = false,
  ariaLabel,
  children,
  className = '',
  disabled,
  ...props
}) => {
  const sizeClasses = {
    sm: 'h-8 w-8 rounded-lg p-1.5',
    md: 'h-10 w-10 rounded-xl p-2',
    lg: 'h-12 w-12 rounded-2xl p-2.5',
  }[size];

  const variantClasses = {
    primary: 'bg-[#6657E8] text-white hover:bg-[#5748D6] shadow-xs focus-visible:ring-[#6657E8]',
    secondary: 'bg-[#EEEAFE] text-[#6657E8] hover:bg-[#E2DCFD] focus-visible:ring-[#6657E8]',
    outline: 'border border-[#E6E8F0] bg-white text-[#222B52] hover:bg-[#F4F5FA] hover:text-[#6657E8] hover:border-[#D1D5E4] focus-visible:ring-[#6657E8] dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800',
    ghost: 'text-[#69718B] hover:text-[#6657E8] hover:bg-[#EEEAFE]/60 focus-visible:ring-[#6657E8] dark:hover:bg-slate-800 dark:text-slate-300',
    danger: 'text-[#D95365] hover:bg-rose-50 hover:border-rose-200 focus-visible:ring-[#D95365]',
  }[variant];

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center transition duration-150 focus-visible:outline-none focus-visible:ring-2 disabled:opacity-40 disabled:pointer-events-none shrink-0 ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
    </button>
  );
};
