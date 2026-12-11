import { useId } from 'react';

interface Props {
  compact?: boolean;
  size?: 'sm' | 'lg';
}

export function ToledoLogo({ compact = false, size = 'sm' }: Props) {
  const maskId = useId();
  const isLg = size === 'lg';

  return (
    <div
      className={`toledo-brand inline-flex items-center select-none ${
        isLg ? 'gap-3' : 'gap-2'
      }`}
    >
      {/* Isotipo T */}
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${isLg ? 'w-12 h-12' : 'w-8 h-8'}`}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100" height="100" rx="12" fill="white" />
            <rect x="22" y="20" width="22.5" height="14" fill="black" />
            <polygon
              points="39.5,36.5 44.5,36.5 44.5,80.5 39.5,84"
              fill="black"
            />
            <polygon
              points="47,20 78,20 78,34 61.5,34 61.5,68.8 47,78.8"
              fill="black"
            />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          rx="12"
          fill="currentColor"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Texto INGENIERÍA TOLEDO */}
      {!compact && (
        <div className="flex flex-col leading-none text-left">
          <span
            className={`font-semibold uppercase opacity-90 pl-0.5 ${
              isLg
                ? 'text-[11px] tracking-[0.38em]'
                : 'text-[8px] tracking-[0.34em]'
            }`}
          >
            Ingeniería
          </span>
          <span
            className={`font-black tracking-[0.06em] uppercase -mt-0.5 ${
              isLg ? 'text-[32px]' : 'text-[21px]'
            }`}
          >
            TOLEDO
          </span>
        </div>
      )}
    </div>
  );
}