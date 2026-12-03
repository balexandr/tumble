// Tumble mark: a tile mid-slide, two fading motion trails behind it.
// Same 48px drawing lives in the hub as TumbleIcon.
export function GameLogo({ size = 26 }) {
  const red = '#ef4444';
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="4" y="16" width="12" height="16" rx="3" fill={red} opacity="0.22" />
      <rect x="11" y="15" width="14" height="18" rx="3.5" fill={red} opacity="0.45" />
      <rect x="20" y="12" width="24" height="24" rx="6" fill={red} />
      <rect x="20" y="31" width="24" height="5" rx="2.5" fill="#000" opacity="0.18" />
    </svg>
  );
}
