import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'surface' | 'flat' | 'elevated' | 'interactive';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  variant = 'surface',
  padding = 'md',
  children,
  className = '',
  ...props
}) => {
  const paddingClasses = {
    none: 'p-0',
    sm: 'p-3.5 sm:p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  }[padding];

  const variantClasses = {
    surface:
      'bg-white border border-[#E6E8F0] shadow-[0_2px_8px_rgba(34,43,82,0.04)] dark:bg-slate-900 dark:border-slate-800',
    flat: 'bg-[#F4F5FA] border border-[#E6E8F0] dark:bg-slate-800/60 dark:border-slate-800',
    elevated:
      'bg-white border border-[#E6E8F0] shadow-[0_8px_24px_rgba(34,43,82,0.06)] dark:bg-slate-900 dark:border-slate-800',
    interactive:
      'bg-white border border-[#E6E8F0] shadow-[0_2px_8px_rgba(34,43,82,0.04)] hover:border-[#6657E8]/50 hover:shadow-[0_8px_20px_rgba(102,87,232,0.08)] hover:-translate-y-0.5 transition duration-200 cursor-pointer dark:bg-slate-900 dark:border-slate-800 dark:hover:border-[#6657E8]',
  }[variant];

  return (
    <div
      className={`rounded-2xl transition ${paddingClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export interface StatCardProps {
  title: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  iconColor?: string; // hex or tailwind text class
  trend?: {
    value: string;
    positive?: boolean;
  };
  className?: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  sublabel,
  icon,
  iconColor = 'text-[#6657E8]',
  trend,
  className = '',
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={`flex items-start justify-between gap-4 rounded-2xl border border-[#E6E8F0] bg-white p-5 shadow-[0_2px_8px_rgba(34,43,82,0.04)] transition ${
        onClick
          ? 'cursor-pointer hover:border-[#6657E8]/50 hover:shadow-md hover:-translate-y-0.5'
          : ''
      } dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <div className="flex-1">
        <p className="text-xs font-semibold text-[#69718B] dark:text-slate-400">{title}</p>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-extrabold text-2xl tracking-tight text-[#222B52] dark:text-white tabular-nums sm:text-3xl">
            {value}
          </span>
          {trend && (
            <span
              className={`text-xs font-bold tabular-nums ${
                trend.positive ? 'text-[#209B76]' : 'text-[#D95365]'
              }`}
            >
              {trend.positive ? '+' : ''}
              {trend.value}
            </span>
          )}
        </div>
        {sublabel && (
          <p className="mt-1 text-[11px] font-medium text-[#69718B] dark:text-slate-400">
            {sublabel}
          </p>
        )}
      </div>

      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEEAFE] dark:bg-slate-800 ${iconColor}`}
      >
        {icon}
      </div>
    </div>
  );
};
