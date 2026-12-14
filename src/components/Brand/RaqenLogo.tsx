import React from 'react';

export interface RaqenLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'full' | 'horizontal' | 'icon_only' | 'badge';
  withTagline?: boolean;
  className?: string;
  uiLang?: 'ar' | 'en';
}

export const RaqenLogo: React.FC<RaqenLogoProps> = ({
  size = 'md',
  variant = 'horizontal',
  withTagline = false,
  className = '',
  uiLang = 'ar',
}) => {
  const isAr = uiLang === 'ar';

  const sizeDims = {
    sm: { icon: 28, text: 'text-base', sub: 'text-[9px]', gap: 'gap-2' },
    md: { icon: 36, text: 'text-xl', sub: 'text-[10px]', gap: 'gap-2.5' },
    lg: { icon: 44, text: 'text-2xl', sub: 'text-xs', gap: 'gap-3' },
    xl: { icon: 56, text: 'text-3xl', sub: 'text-sm', gap: 'gap-3.5' },
  }[size];

  // Distinctive brand mark: Use official extracted symbol asset with fallback to vector mark
  const SymbolIcon = (
    <div
      style={{ width: sizeDims.icon, height: sizeDims.icon }}
      className="shrink-0 flex items-center justify-center rounded-xl bg-[#EEEAFE] p-1 shadow-xs overflow-hidden"
    >
      <img
        src="/assets/mascot/brand_symbol.png"
        alt="شعار راقين"
        className="w-full h-full object-contain"
        onError={(e) => {
          (e.currentTarget as HTMLElement).style.display = 'none';
        }}
      />
    </div>
  );

  if (variant === 'icon_only') {
    return <div className={`inline-flex items-center justify-center ${className}`}>{SymbolIcon}</div>;
  }

  return (
    <div className={`inline-flex items-center ${sizeDims.gap} ${className}`}>
      {SymbolIcon}
      <div className="flex flex-col text-start">
        <div className="flex items-baseline gap-1.5 leading-none">
          <span className={`font-extrabold tracking-tight text-[#222B52] dark:text-white ${sizeDims.text}`}>
            {isAr ? 'راقين' : 'RAQEN'}
          </span>
          <span className="font-semibold text-xs tracking-wider text-[#6657E8] uppercase dark:text-[#A79CFC]">
            {isAr ? 'RAQEN' : 'راقين'}
          </span>
        </div>
        {withTagline && (
          <span className={`mt-0.5 font-medium text-[#69718B] dark:text-slate-400 ${sizeDims.sub}`}>
            {isAr ? 'ارتقِ بالتعلّم، وأطلق الإبداع' : 'RISE · LEARN · CREATE'}
          </span>
        )}
      </div>
    </div>
  );
};
