/**
 * Organic snowdrift cap resting along the top edge of the input box
 * plus crystalline corner frost texture clipped inside the right side.
 */
export function SnowInputDecor() {
  return (
    <>
      <svg className="snow-cap" viewBox="0 0 780 18" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="snowCapGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#E5E9F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>
        <path
          d="M10,17 C36,9 68,14 102,10 C138,6 174,13 214,9 C252,5 288,12 332,9 C374,6 410,13 456,8 C502,4 542,12 588,9 C632,6 672,13 716,9 C742,7 762,11 772,17 Z"
          fill="url(#snowCapGrad)"
        />
      </svg>

      <div className="input-frost-layer" aria-hidden="true">
        <svg className="frost-corner" viewBox="0 0 220 96" preserveAspectRatio="xMaxYMid slice">
          <defs>
            <radialGradient id="frostGlow" cx="92%" cy="50%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="48%" stopColor="#E2E8F0" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="220" height="96" fill="url(#frostGlow)" />
          <g stroke="#FFFFFF" strokeOpacity="0.34" strokeWidth="0.7" fill="none">
            <path d="M214,12 L192,26 M205,18 L207,8 M199,22 L189,18 M214,34 L182,42 M198,38 L194,28 M190,40 L184,49" />
            <path d="M216,84 L190,68 M204,77 L207,88 M197,72 L185,76 M182,88 L168,78 M175,83 L176,92" />
            <path d="M168,10 L152,22 M160,16 L160,7 M155,20 L146,18" />
          </g>
          <g fill="#FFFFFF" fillOpacity="0.55">
            <circle cx="198" cy="14" r="0.9" />
            <circle cx="186" cy="24" r="0.7" />
            <circle cx="206" cy="30" r="1.1" />
            <circle cx="176" cy="36" r="0.8" />
            <circle cx="194" cy="48" r="0.7" />
            <circle cx="208" cy="58" r="0.9" />
            <circle cx="184" cy="64" r="1.0" />
            <circle cx="199" cy="74" r="0.8" />
            <circle cx="172" cy="78" r="0.9" />
            <circle cx="162" cy="26" r="0.7" />
            <circle cx="154" cy="52" r="0.6" />
            <circle cx="148" cy="70" r="0.7" />
            <circle cx="166" cy="86" r="0.8" />
            <circle cx="211" cy="44" r="0.7" />
            <circle cx="140" cy="20" r="0.6" />
          </g>
        </svg>
      </div>
    </>
  );
}
