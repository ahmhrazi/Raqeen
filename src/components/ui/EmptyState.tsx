import React from 'react';
import { RaqenMascot, type MascotPose } from '../Brand/RaqenMascot.tsx';
import { Button } from './Button.tsx';

export interface EmptyStateProps {
  title: string;
  description?: string;
  mascotPose?: MascotPose;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  mascotPose = 'empty_state',
  actionLabel,
  onAction,
  actionIcon,
  secondaryActionLabel,
  onSecondaryAction,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#E6E8F0] bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900/50 sm:p-12 ${className}`}
    >
      <RaqenMascot pose={mascotPose} size={110} ariaLabel={title} className="mb-4" />

      <h3 className="font-extrabold text-lg text-[#222B52] dark:text-white sm:text-xl">
        {title}
      </h3>

      {description && (
        <p className="mt-2 max-w-md text-xs leading-relaxed text-[#69718B] dark:text-slate-400 sm:text-sm">
          {description}
        </p>
      )}

      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <Button variant="primary" onClick={onAction} leftIcon={actionIcon}>
              {actionLabel}
            </Button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="outline" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
