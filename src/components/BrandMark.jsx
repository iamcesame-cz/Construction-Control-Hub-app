import { cn } from "@/lib/utils";

// The company mark: a navy tile holding a roofline over three rising columns.
// `inverted` is for navy backgrounds, where the tile turns translucent white.
export default function BrandMark({ className, inverted = false }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("shrink-0", className)} aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={inverted ? "rgba(255,255,255,0.09)" : "hsl(var(--brand-navy))"}
      />
      {inverted ? (
        <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      ) : null}
      <path
        d="M10 14.9 20 9l10 5.9"
        fill="none"
        stroke={inverted ? "hsl(205 100% 68%)" : "hsl(var(--brand-blue))"}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="11.6" y="18" width="4.7" height="12.5" rx="1.4" fill="#ffffff" opacity="0.55" />
      <rect x="17.65" y="15.4" width="4.7" height="15.1" rx="1.4" fill="#ffffff" />
      <rect x="23.7" y="20.6" width="4.7" height="9.9" rx="1.4" fill="#ffffff" opacity="0.55" />
    </svg>
  );
}