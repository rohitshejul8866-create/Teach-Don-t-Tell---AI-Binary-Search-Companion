'use client';

import React from 'react';

interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={compact ? 28 : 32}
        height={compact ? 28 : 32}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="4"
          fill="#13151a"
          stroke="#f4f1ea"
          strokeOpacity="0.2"
          strokeWidth="1"
        />
        {/* Full search span */}
        <line
          x1="6"
          y1="10"
          x2="26"
          y2="10"
          stroke="#7c7a74"
          strokeWidth="1.5"
          strokeLinecap="square"
        />
        {/* Halved span */}
        <line
          x1="14"
          y1="16"
          x2="26"
          y2="16"
          stroke="#b8b3a8"
          strokeWidth="1.75"
          strokeLinecap="square"
        />
        {/* Converged midpoint */}
        <line
          x1="17"
          y1="22"
          x2="22"
          y2="22"
          stroke="#e2a03f"
          strokeWidth="2"
          strokeLinecap="square"
        />
        <rect x="18.25" y="20.25" width="3.5" height="3.5" fill="#e2a03f" />
      </svg>

      <div className="flex items-baseline gap-2.5 leading-none">
        <span className="text-sm sm:text-[15px] font-semibold tracking-[0.18em] text-[#f4f1ea]">
          MINDSTEP
        </span>
        {!compact && (
          <>
            <span className="hidden sm:inline text-[#7c7a74]" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-xs font-normal tracking-wide text-[#b8b3a8]">
              Teach, Don&apos;t Tell.
            </span>
          </>
        )}
      </div>
    </div>
  );
}
