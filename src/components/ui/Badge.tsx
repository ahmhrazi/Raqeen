import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'mint' | 'amber' | 'coral' | 'navy' | 'neutral';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'primary',
  size = 'md',
  dot = false,
  children,
  className = '',
  ...props
}) => {
  const sizeClasses = {
    sm: 'text-[11px] px-2 py-0.5 rounded-md gap-1 font-medium',
    md: 'text-xs px-2.5 py-1 rounded-lg gap-1.5 font-semibold',
  }[size];

  const variantClasses = {
    primary: 'bg-[#EEEAFE] text-[#6657E8] dark:bg-purple-950/40 dark:text-purple-300',
    mint: 'bg-[#E3FAF4] text-[#1E9E82] dark:bg-emerald-950/40 dark:text-emerald-300',
    amber: 'bg-[#FFF7E8] text-[#B87A14] dark:bg-amber-950/40 dark:text-amber-300',
    coral: 'bg-[#FFF0F2] text-[#D9455B] dark:bg-rose-950/40 dark:text-rose-300',
    navy: 'bg-[#EAECEF] text-[#222B52] dark:bg-slate-800 dark:text-slate-200',
    neutral: 'bg-[#F4F5FA] text-[#69718B] border border-[#E6E8F0] dark:bg-slate-800/60 dark:border-slate-800 dark:text-slate-300',
  }[variant];

  const dotColors = {
    primary: 'bg-[#6657E8]',
    mint: 'bg-[#23B99A]',
    amber: 'bg-[#FFB84D]',
    coral: 'bg-[#FF7185]',
    navy: 'bg-[#222B52]',
    neutral: 'bg-[#69718B]',
  }[variant];

  return (
    <span
      className={`inline-flex items-center shrink-0 leading-none select-none ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotColors}`} />}
      {children}
    </span>
  );
};

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  variant?: 'segmented' | 'underline';
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  activeId,
  onChange,
  variant = 'segmented',
  className = '',
}: TabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div className={`flex items-center gap-2 border-b border-[#E6E8F0] dark:border-slate-800 ${className}`}>
        {items.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`relative flex items-center gap-2 px-4 py-3 text-sm font-semibold transition ${
                isActive
                  ? 'text-[#6657E8] dark:text-[#A79CFC]'
                  : 'text-[#69718B] hover:text-[#222B52] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono text-xs tabular-nums text-[#69718B]">
                  ({tab.count})
                </span>
              )}
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#6657E8] dark:bg-[#A79CFC]" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-[#E6E8F0] bg-white p-1.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      {items.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition duration-150 ${
              isActive
                ? 'bg-[#6657E8] text-white shadow-xs'
                : 'text-[#69718B] hover:bg-[#F4F5FA] hover:text-[#222B52] dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  isActive ? 'text-white/80' : 'text-[#69718B]'
                }`}
              >
                ({tab.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
