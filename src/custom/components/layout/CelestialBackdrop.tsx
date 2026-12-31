// CelestialBackdrop — subtle fixed monochrome orbital atmosphere rendered
// behind the entire shell so navigation and content share one seamless canvas.
// Kept deliberately whisper-quiet so lines and mist never compete with cards,
// charts, or controls on any route or scroll position.
import type { JSX } from '@solidjs/web'

export default function CelestialBackdrop(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      class="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Subtle monochrome atmospheric silver-mist glow zones */}
      <div
        class="absolute inset-0"
        style={{
          background: [
            'radial-gradient(60% 50% at 86% 10%, oklch(1 0 0 / 0.06) 0%, oklch(1 0 0 / 0.015) 44%, transparent 74%)',
            'radial-gradient(46% 42% at 14% 24%, oklch(1 0 0 / 0.03) 0%, transparent 68%)',
            'radial-gradient(56% 46% at 20% 94%, oklch(1 0 0 / 0.03) 0%, transparent 72%)',
            'radial-gradient(40% 36% at 88% 82%, oklch(1 0 0 / 0.02) 0%, transparent 70%)',
          ].join(', '),
        }}
      />

      {/* Sculptural eclipsed lunar sphere silhouette tucked into the upper-right edge */}
      <div
        class="hidden md:block absolute -right-[170px] -top-[185px] size-[540px] rounded-full opacity-80"
        style={{
          background:
            'radial-gradient(circle at 38% 62%, oklch(0.085 0 0) 0%, oklch(0.078 0 0) 58%, oklch(0.115 0 0) 76%, transparent 78%)',
          'box-shadow':
            'inset 18px -14px 48px oklch(1 0 0 / 0.075), -14px 12px 64px oklch(1 0 0 / 0.035)',
        }}
      />

      {/* Whisper-fine sweeping orbital arcs */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        class="absolute inset-0 h-full w-full"
        fill="none"
      >
        <ellipse
          cx="1140"
          cy="320"
          rx="520"
          ry="210"
          transform="rotate(-14 1140 320)"
          stroke="oklch(1 0 0 / 0.048)"
          stroke-width="0.85"
        />
        <path
          d="M -80 120 C 260 440, 740 500, 1480 180"
          stroke="oklch(1 0 0 / 0.04)"
          stroke-width="0.8"
        />
        <path
          d="M 180 420 C 480 80, 980 40, 1340 280"
          stroke="oklch(1 0 0 / 0.036)"
          stroke-width="0.75"
        />
        <ellipse
          cx="1285"
          cy="130"
          rx="250"
          ry="92"
          transform="rotate(24 1285 130)"
          stroke="oklch(1 0 0 / 0.055)"
          stroke-width="0.8"
        />

        {/* Quiet distant starfield dust points */}
        <g fill="oklch(1 0 0 / 0.16)">
          <circle cx="290" cy="148" r="1.1" />
          <circle cx="486" cy="212" r="0.9" opacity="0.65" />
          <circle cx="718" cy="126" r="1" opacity="0.55" />
          <circle cx="1064" cy="272" r="1.2" opacity="0.7" />
          <circle cx="888" cy="496" r="1" opacity="0.45" />
          <circle cx="1220" cy="610" r="1.1" opacity="0.5" />
          <circle cx="348" cy="708" r="1.2" opacity="0.35" />
        </g>
      </svg>
    </div>
  )
}
