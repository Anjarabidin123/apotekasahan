import React from 'react';

function SparkleDot({ x, y, color, delay = '0s', scale = 1 }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <path
        d="M0 -4 L1.1 -1.1 L4 0 L1.1 1.1 L0 4 L-1.1 1.1 L-4 0 L-1.1 -1.1 Z"
        fill={color}
        className="animate-qa-sparkle"
        style={{ animationDelay: delay }}
      />
    </g>
  );
}

export function FakturQuickArtwork({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="qaFakturBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="100%" stopColor="#C6F6DC" />
        </linearGradient>
        <linearGradient id="qaFakturSheet" x1="16" y1="14" x2="46" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F0FDF4" />
        </linearGradient>
        <linearGradient id="qaFakturHeader" x1="16" y1="14" x2="46" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="qaFakturBadge" x1="-9" y1="-9" x2="9" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="17" fill="url(#qaFakturBg)" stroke="#A7F3D0" strokeWidth="1.2" />
      <ellipse cx="22" cy="12" rx="13" ry="4.5" fill="#FFFFFF" fillOpacity="0.5" />
      <ellipse cx="30" cy="51.5" rx="15" ry="2.6" fill="#065F46" fillOpacity="0.14" />

      <rect
        x="13"
        y="16"
        width="28"
        height="32"
        rx="6.5"
        transform="rotate(-6 27 32)"
        fill="#A7F3D0"
        fillOpacity="0.85"
      />

      <rect
        x="16"
        y="14"
        width="30"
        height="36"
        rx="7"
        fill="url(#qaFakturSheet)"
        stroke="#6EE7B7"
        strokeWidth="1.2"
      />
      <path d="M16 21 C16 17.13 19.13 14 23 14 H39 C42.87 14 46 17.13 46 21 V23.5 H16 V21 Z" fill="url(#qaFakturHeader)" />
      <rect x="20.5" y="17.8" width="13" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.92" />

      <g transform="translate(20, 28)">
        <rect x="0" y="0" width="11" height="5" rx="2.5" fill="#10B981" />
        <rect x="5.5" y="0" width="5.5" height="5" rx="2.5" fill="#A7F3D0" />
      </g>
      <rect x="33.5" y="29" width="8.5" height="2.6" rx="1.3" fill="#94A3B8" fillOpacity="0.65" />
      <rect x="20" y="37" width="22" height="2.6" rx="1.3" fill="#CBD5E1" />
      <rect x="20" y="42.5" width="15" height="2.6" rx="1.3" fill="#6EE7B7" />

      <g transform="translate(46, 18)">
        <g className="animate-qa-float">
          <circle cx="0" cy="1.8" r="9.5" fill="#047857" fillOpacity="0.22" />
          <circle cx="0" cy="0" r="9.5" fill="url(#qaFakturBadge)" stroke="#FFFFFF" strokeWidth="2" />
          <ellipse cx="-2.2" cy="-3.2" rx="3.4" ry="1.8" fill="#FFFFFF" fillOpacity="0.35" />
          <path d="M0 -3.8 V3.8 M-3.8 0 H3.8" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </g>

      <SparkleDot x={13} y={46} color="#059669" delay="0.3s" scale={0.95} />
    </svg>
  );
}

export function EksporQuickArtwork({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="qaEksporBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="100%" stopColor="#C6F6F0" />
        </linearGradient>
        <linearGradient id="qaEksporHeader" x1="15" y1="14" x2="48" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
        <linearGradient id="qaEksporBadge" x1="-9" y1="-9" x2="9" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="17" fill="url(#qaEksporBg)" stroke="#99F6E4" strokeWidth="1.2" />
      <ellipse cx="22" cy="12" rx="13" ry="4.5" fill="#FFFFFF" fillOpacity="0.52" />
      <ellipse cx="30" cy="51.5" rx="16" ry="2.6" fill="#0F766E" fillOpacity="0.14" />

      <rect
        x="13"
        y="15"
        width="31"
        height="31"
        rx="7"
        transform="rotate(-5 28 30)"
        fill="#99F6E4"
        fillOpacity="0.85"
      />

      <rect x="15" y="14" width="33" height="33" rx="7.5" fill="#FFFFFF" stroke="#5EEAD4" strokeWidth="1.2" />
      <path d="M15 21.5 C15 17.36 18.36 14 22.5 14 H40.5 C44.64 14 48 17.36 48 21.5 V24 H15 V21.5 Z" fill="url(#qaEksporHeader)" />
      <rect x="19.5" y="17.8" width="9" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.95" />
      <rect x="31" y="17.8" width="11" height="2.4" rx="1.2" fill="#CCFBF1" fillOpacity="0.85" />

      <rect x="19.5" y="27.5" width="11" height="6.2" rx="2" fill="#CCFBF1" />
      <rect x="32.5" y="27.5" width="11" height="6.2" rx="2" fill="#E0F2FE" />
      <rect x="19.5" y="36" width="11" height="6.2" rx="2" fill="#E0F2FE" />
      <rect x="32.5" y="36" width="11" height="6.2" rx="2" fill="#99F6E4" />

      <g transform="translate(46, 43)">
        <circle cx="0" cy="1.8" r="10" fill="#0F766E" fillOpacity="0.22" />
        <circle cx="0" cy="0" r="10" fill="url(#qaEksporBadge)" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M-4.2 4.6 H4.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        <g className="animate-qa-arrow-drop">
          <path
            d="M0 -4.8 V1.8 M-3.2 -1 L0 2.2 L3.2 -1"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <SparkleDot x={50} y={14} color="#0D9488" delay="0.6s" scale={0.95} />
    </svg>
  );
}

export function LaporanQuickArtwork({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="qaLapBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="100%" stopColor="#CFFAFE" />
        </linearGradient>
        <linearGradient id="qaLapHeader" x1="15" y1="14" x2="48" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="qaLapBadge" x1="-9" y1="-9" x2="9" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="17" fill="url(#qaLapBg)" stroke="#A5F3FC" strokeWidth="1.2" />
      <ellipse cx="22" cy="12" rx="13" ry="4.5" fill="#FFFFFF" fillOpacity="0.55" />
      <ellipse cx="30" cy="51.5" rx="16" ry="2.6" fill="#0369A1" fillOpacity="0.14" />

      <rect
        x="13"
        y="15"
        width="31"
        height="31"
        rx="7"
        transform="rotate(-5 28 30)"
        fill="#BAE6FD"
        fillOpacity="0.85"
      />

      <rect x="15" y="14" width="33" height="33" rx="7.5" fill="#FFFFFF" stroke="#7DD3FC" strokeWidth="1.2" />
      <path d="M15 21.5 C15 17.36 18.36 14 22.5 14 H40.5 C44.64 14 48 17.36 48 21.5 V24 H15 V21.5 Z" fill="url(#qaLapHeader)" />
      <rect x="19.5" y="17.8" width="14" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.95" />

      <rect x="20.5" y="34" width="4.5" height="9" rx="1.5" fill="#7DD3FC" />
      <rect x="27.5" y="29" width="4.5" height="14" rx="1.5" fill="#0EA5E9" />
      <rect x="34.5" y="31.5" width="4.5" height="11.5" rx="1.5" fill="#38BDF8" />

      <g transform="translate(46, 43)">
        <g className="animate-qa-float">
          <circle cx="0" cy="1.8" r="9.5" fill="#0369A1" fillOpacity="0.22" />
          <circle cx="0" cy="0" r="9.5" fill="url(#qaLapBadge)" stroke="#FFFFFF" strokeWidth="2" />
          <path
            d="M-3.5 0.5 L-1 3 L3.8 -2.4"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>

      <SparkleDot x={50} y={14} color="#0284C7" delay="0.6s" scale={0.95} />
    </svg>
  );
}

export function KalenderQuickArtwork({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="qaKalBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
        <linearGradient id="qaKalHeader" x1="13" y1="15" x2="48" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="qaKalBadge" x1="-9" y1="-9" x2="9" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="17" fill="url(#qaKalBg)" stroke="#FCD34D" strokeWidth="1.2" />
      <ellipse cx="22" cy="12" rx="13" ry="4.5" fill="#FFFFFF" fillOpacity="0.55" />
      <ellipse cx="30" cy="52" rx="16" ry="2.6" fill="#B45309" fillOpacity="0.14" />

      <rect x="14.5" y="18.5" width="34" height="30.5" rx="8" fill="#FDBA74" />
      <rect x="13" y="15" width="35" height="32.5" rx="8" fill="#FFFFFF" stroke="#FCD34D" strokeWidth="1.2" />
      <path d="M13 23 C13 18.58 16.58 15 21 15 H40 C44.42 15 48 18.58 48 23 V26 H13 V23 Z" fill="url(#qaKalHeader)" />

      <rect x="20.5" y="10.5" width="4.4" height="8.5" rx="2.2" fill="#FFFFFF" stroke="#EA580C" strokeWidth="1.3" />
      <rect x="36" y="10.5" width="4.4" height="8.5" rx="2.2" fill="#FFFFFF" stroke="#EA580C" strokeWidth="1.3" />

      <rect x="18.5" y="29.5" width="6.2" height="5" rx="1.6" fill="#FEF3C7" />
      <rect x="27.4" y="29.5" width="6.2" height="5" rx="1.6" fill="#FEF3C7" />
      <rect x="36.3" y="29.5" width="6.2" height="5" rx="1.6" fill="#F59E0B" />
      <rect x="18.5" y="37" width="6.2" height="5" rx="1.6" fill="#E2E8F0" />
      <rect x="27.4" y="37" width="6.2" height="5" rx="1.6" fill="#FECDD3" />

      <g transform="translate(46, 43)">
        <g className="animate-qa-wiggle">
          <circle cx="0" cy="1.8" r="9.5" fill="#9F1239" fillOpacity="0.2" />
          <circle cx="0" cy="0" r="9.5" fill="url(#qaKalBadge)" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="0" cy="0" r="5.6" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.3" />
          <path d="M0 -3.2 V0.4 L2.6 2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>

      <SparkleDot x={50} y={14} color="#EA580C" delay="0.9s" scale={0.95} />
    </svg>
  );
}

export function PengaturanQuickArtwork({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="qaSetBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EFF6FF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
        <linearGradient id="qaSetGearBlue" x1="-12" y1="-12" x2="12" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="qaSetGearTeal" x1="-9" y1="-9" x2="9" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="17" fill="url(#qaSetBg)" stroke="#BFDBFE" strokeWidth="1.2" />
      <ellipse cx="22" cy="12" rx="13" ry="4.5" fill="#FFFFFF" fillOpacity="0.55" />
      <ellipse cx="32" cy="51.5" rx="16" ry="2.6" fill="#1E40AF" fillOpacity="0.12" />

      <rect x="11" y="18" width="41" height="30.5" rx="8" fill="#FFFFFF" fillOpacity="0.9" stroke="#C7D2FE" strokeWidth="1.2" />
      <rect x="16" y="41.5" width="18" height="4" rx="2" fill="#DBEAFE" />
      <circle cx="31" cy="43.5" r="2.7" fill="#3B82F6" />

      <g transform="translate(42, 20)">
        <g className="animate-qa-gear-ccw">
          <rect x="-2.1" y="-8.4" width="4.2" height="16.8" rx="1.6" fill="url(#qaSetGearTeal)" />
          <rect x="-2.1" y="-8.4" width="4.2" height="16.8" rx="1.6" transform="rotate(60)" fill="url(#qaSetGearTeal)" />
          <rect x="-2.1" y="-8.4" width="4.2" height="16.8" rx="1.6" transform="rotate(120)" fill="url(#qaSetGearTeal)" />
          <circle cx="0" cy="0" r="5.8" fill="url(#qaSetGearTeal)" />
          <circle cx="0" cy="0" r="2.4" fill="#FFFFFF" />
        </g>
      </g>

      <g transform="translate(25, 28)">
        <g className="animate-qa-gear-cw">
          <rect x="-2.6" y="-11.2" width="5.2" height="22.4" rx="1.9" fill="url(#qaSetGearBlue)" />
          <rect x="-2.6" y="-11.2" width="5.2" height="22.4" rx="1.9" transform="rotate(45)" fill="url(#qaSetGearBlue)" />
          <rect x="-2.6" y="-11.2" width="5.2" height="22.4" rx="1.9" transform="rotate(90)" fill="url(#qaSetGearBlue)" />
          <rect x="-2.6" y="-11.2" width="5.2" height="22.4" rx="1.9" transform="rotate(135)" fill="url(#qaSetGearBlue)" />
          <circle cx="0" cy="0" r="8.2" fill="url(#qaSetGearBlue)" />
          <circle cx="0" cy="0" r="4.1" fill="#FFFFFF" />
          <circle cx="0" cy="0" r="2" fill="#3B82F6" />
        </g>
      </g>

      <SparkleDot x={13} y={14} color="#4F46E5" delay="0.2s" scale={0.95} />
    </svg>
  );
}
