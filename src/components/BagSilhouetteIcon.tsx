import type { SilhouetteType } from '../data/collections';

interface BagSilhouetteIconProps {
  silhouette: SilhouetteType;
  swatchColor?: string;
  className?: string;
}

export function BagSilhouetteIcon({
  silhouette,
  swatchColor = '#9E7B42',
  className = 'w-12 h-12',
}: BagSilhouetteIconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="8" fill="#EFE8DC" stroke="#DFD5C5" strokeWidth="1" />
      {silhouette === 'Sac à main' && (
        <g stroke="#1A1410" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M22 23V18C22 14 25 11.5 32 11.5C39 11.5 42 14 42 18V23" />
          <path d="M16 23H48L45 49H19L16 23Z" fill={swatchColor} fillOpacity="0.26" />
          <path d="M17 31H47" />
          <path d="M40 40C38.5 40 37.5 41.2 37.5 42.5C37.5 43.8 38.5 45 40 45" stroke="#9E7B42" strokeWidth="1.8" />
        </g>
      )}
      {silhouette === 'Sac ordinateur' && (
        <g stroke="#1A1410" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M25 22V17C25 15 27 14 32 14C37 14 39 15 39 17V22" />
          <rect x="13" y="22" width="38" height="26" rx="4" fill={swatchColor} fillOpacity="0.26" />
          <path d="M26 22V48M38 22V48" strokeOpacity="0.45" />
          <path d="M32 32L35 35L32 38L29 35Z" stroke="#9E7B42" fill="#9E7B42" fillOpacity="0.45" />
        </g>
      )}
    </svg>
  );
}
