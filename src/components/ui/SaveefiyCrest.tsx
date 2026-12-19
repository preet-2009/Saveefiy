interface SaveefiyCrestProps {
  size?: number;
  variant?: 'topbar' | 'hero' | 'avatar';
  className?: string;
}

/**
 * Sculpted octagonal obsidian & chrome Saveefiy crest emblem
 * featuring a point-symmetric split-blade "S" monogram and subtle savings ticks.
 */
export function SaveefiyCrest({ size = 24, variant = 'topbar', className = '' }: SaveefiyCrestProps) {
  if (variant === 'hero') {
    return (
      <div className={`welcome-hero-graphic ${className}`} aria-hidden="true">
        <div className="hero-halo halo-outer" />
        <svg
          className="welcome-dial"
          width="152"
          height="152"
          viewBox="0 0 152 152"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="76"
            cy="76"
            r="71"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
            strokeDasharray="2 6"
          />
          <circle cx="76" cy="76" r="63" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
          <line x1="76" y1="2" x2="76" y2="9" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="76" y1="143" x2="76" y2="150" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="2" y1="76" x2="9" y2="76" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="143" y1="76" x2="150" y2="76" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <svg
          className="welcome-robot"
          width="128"
          height="128"
          viewBox="0 0 140 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="saveefiyBorderHero" x1="16" y1="16" x2="124" y2="124" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#D4D4D8" />
              <stop offset="75%" stopColor="#52525B" />
              <stop offset="100%" stopColor="#FFFFFF" />
            </linearGradient>
            <linearGradient id="saveefiyBodyHero" x1="20" y1="16" x2="120" y2="124" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#18181B" />
              <stop offset="55%" stopColor="#09090B" />
              <stop offset="100%" stopColor="#141418" />
            </linearGradient>
            <linearGradient id="saveefiyBladeHero" x1="42" y1="62" x2="98" y2="104" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#E4E4E7" />
              <stop offset="100%" stopColor="#9CA3AF" />
            </linearGradient>
          </defs>
          {/* Outer chamfered obsidian & chrome shield */}
          <path d="M48 16H92L124 48V92L92 124H48L16 92V48L48 16Z" fill="url(#saveefiyBodyHero)" stroke="url(#saveefiyBorderHero)" strokeWidth="2.4" />
          {/* Inner engraved hairline frame */}
          <path d="M51 23H89L117 51V89L89 117H51L23 89V51L51 23Z" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
          {/* Corner precision accents */}
          <path d="M29 49L49 29" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M91 111L111 91" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" strokeLinecap="round" />
          {/* Subtle top & bottom savings ticks */}
          <rect x="67.5" y="31" width="5" height="9" rx="2.5" fill="rgba(255,255,255,0.8)" />
          <rect x="67.5" y="100" width="5" height="9" rx="2.5" fill="rgba(212,212,216,0.75)" />
          {/* Point-symmetric split-blade architectural "S" monogram */}
          <path
            d="M92 42H59C47 42 41 48.5 41 57.5C41 65.5 46.5 71 58 72.8L67.5 74.2V62.8L60 61.6C55.5 60.8 53.5 59.1 53.5 56.8C53.5 54.2 55.8 52.8 60 52.8H92V42Z"
            fill="#FFFFFF"
          />
          <path
            d="M48 98H81C93 98 99 91.5 99 82.5C99 74.5 93.5 69 82 67.2L72.5 65.8V77.2L80 78.4C84.5 79.2 86.5 80.9 86.5 83.2C86.5 85.8 84.2 87.2 80 87.2H48V98Z"
            fill="url(#saveefiyBladeHero)"
          />
          {/* North-star glint */}
          <path className="logo-star" d="M104 26L106.2 32.8L113 35L106.2 37.2L104 44L101.8 37.2L95 35L101.8 32.8L104 26Z" fill="#FFFFFF" />
        </svg>
      </div>
    );
  }

  const gradId = `saveefiyChrome-${variant}`;
  return (
    <svg
      className={`robot-logo shrink-0 ${className}`}
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="18" y1="18" x2="122" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#D4D4D8" />
          <stop offset="100%" stopColor="#71717A" />
        </linearGradient>
      </defs>
      <path d="M48 14H92L126 48V92L92 126H48L14 92V48L48 14Z" fill="#0B0B0D" stroke={`url(#${gradId})`} strokeWidth="6" />
      <rect x="66.5" y="29" width="7" height="10" rx="3.5" fill="#FFFFFF" fillOpacity="0.9" />
      <rect x="66.5" y="101" width="7" height="10" rx="3.5" fill="#D4D4D8" fillOpacity="0.85" />
      <path
        d="M95 40H58C45 40 38 47.5 38 57.5C38 66.5 44 72.5 57 74.5L67 76V62.5L59.5 61.3C54.5 60.5 52.5 58.6 52.5 56.2C52.5 53.5 55 52 59.8 52H95V40Z"
        fill="#FFFFFF"
      />
      <path
        d="M45 100H82C95 100 102 92.5 102 82.5C102 73.5 96 67.5 83 65.5L73 64V77.5L80.5 78.7C85.5 79.5 87.5 81.4 87.5 83.8C87.5 86.5 85 88 80.2 88H45V100Z"
        fill={`url(#${gradId})`}
      />
      <path d="M104 28L106.5 34.5L113 37L106.5 39.5L104 46L101.5 39.5L95 37L101.5 34.5L104 28Z" fill="#FFFFFF" />
    </svg>
  );
}
