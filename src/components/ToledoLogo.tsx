import { useId } from 'react';

interface Props {
  compact?: boolean;
}

export function ToledoLogo({ compact = false }: Props) {
  const maskId = useId();

  return (
    <div className="toledo-brand inline-flex items-center gap-2 select-none">
      {/* Isotipo T */}
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-8 h-8 shrink-0"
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
          <span className="text-[8px] font-semibold tracking-[0.34em] uppercase opacity-90 pl-0.5">
            Ingeniería
          </span>
          <span className="text-[21px] font-black tracking-[0.06em] uppercase -mt-0.5">
            TOLEDO
          </span>
        </div>
      )}
    </div>
  );
}