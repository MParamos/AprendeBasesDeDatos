/**
 * Generic inline SVG artwork for the stick-figure character and the breaking
 * padlock animation used across the serpentine map and level transitions.
 */

export interface StickFigureOptions {
  readonly className?: string;
  readonly variant?: "walker" | "mini";
}

/**
 * Renders a generic inline SVG stick figure with separable arms and legs
 * suitable for CSS walking and celebration animations.
 */
export function renderStickFigureSvg(options: StickFigureOptions = {}): string {
  const variant = options.variant ?? "walker";
  const cls = ["stickman-svg", `stickman-svg--${variant}`, options.className ?? ""]
    .filter(Boolean)
    .join(" ");

  return `<svg class="${cls}" viewBox="0 0 48 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g class="stickman-body">
      <circle class="stickman-head" cx="24" cy="12" r="8" stroke="currentColor" stroke-width="3.2" fill="#0f172a" />
      <circle cx="21.2" cy="11" r="1.2" fill="currentColor" />
      <circle cx="26.8" cy="11" r="1.2" fill="currentColor" />
      <path d="M21 15 Q24 17.5 27 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      <line class="stickman-torso" x1="24" y1="20" x2="24" y2="40" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" />
      <line class="stickman-arm-left" x1="24" y1="25" x2="12" y2="35" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
      <line class="stickman-arm-right" x1="24" y1="25" x2="36" y2="35" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
      <line class="stickman-leg-left" x1="24" y1="40" x2="14" y2="59" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" />
      <line class="stickman-leg-right" x1="24" y1="40" x2="34" y2="59" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" />
    </g>
  </svg>`;
}

/**
 * Renders a layered padlock SVG split into independent shackle, left/right
 * fractured body halves, lightning crack, and radial spark elements.
 */
export function renderBreakingPadlockSvg(): string {
  return `<svg class="breaking-padlock-svg" viewBox="0 0 80 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g class="padlock-sparks">
      <line class="padlock-spark padlock-spark--1" x1="40" y1="46" x2="40" y2="28" stroke="#fef08a" stroke-width="3" stroke-linecap="round" />
      <line class="padlock-spark padlock-spark--2" x1="40" y1="46" x2="58" y2="34" stroke="#34d399" stroke-width="3" stroke-linecap="round" />
      <line class="padlock-spark padlock-spark--3" x1="40" y1="46" x2="62" y2="54" stroke="#fbbf24" stroke-width="3" stroke-linecap="round" />
      <line class="padlock-spark padlock-spark--4" x1="40" y1="46" x2="40" y2="68" stroke="#34d399" stroke-width="3" stroke-linecap="round" />
      <line class="padlock-spark padlock-spark--5" x1="40" y1="46" x2="18" y2="54" stroke="#fbbf24" stroke-width="3" stroke-linecap="round" />
      <line class="padlock-spark padlock-spark--6" x1="40" y1="46" x2="22" y2="34" stroke="#fef08a" stroke-width="3" stroke-linecap="round" />
    </g>
    <path class="padlock-shackle" d="M25 38 V24 C25 14 55 14 55 24 V38" stroke="#cbd5e1" stroke-width="6.5" stroke-linecap="round" />
    <g class="padlock-half-left">
      <path d="M16 38 H40 L35 48 L42 56 L36 66 L40 74 H16 C12.5 74 10 71.5 10 68 V44 C10 40.5 12.5 38 16 38 Z" fill="#f59e0b" stroke="#92400e" stroke-width="2" />
      <path d="M40 50 A5.5 5.5 0 0 0 36 58.5 L35 66 H40 Z" fill="#1e293b" />
    </g>
    <g class="padlock-half-right">
      <path d="M40 38 H64 C67.5 38 70 40.5 70 44 V68 C70 71.5 67.5 74 64 74 H40 L36 66 L42 56 L35 48 Z" fill="#fbbf24" stroke="#92400e" stroke-width="2" />
      <path d="M40 50 A5.5 5.5 0 0 1 44 58.5 L45 66 H40 Z" fill="#1e293b" />
    </g>
    <path class="padlock-crack" d="M40 36 L34 48 L43 56 L35 67 L41 76" stroke="#fef9c3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`;
}
