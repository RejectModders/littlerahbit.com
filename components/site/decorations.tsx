import { cn } from "@/lib/utils";

type Props = { className?: string };

export function Blossom({ className }: Props) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <g fill="#C9B6F0">
        {[0, 72, 144, 216, 288].map((angle) => (
          <ellipse
            key={angle}
            cx="50"
            cy="26"
            rx="13"
            ry="22"
            transform={`rotate(${angle} 50 50)`}
          />
        ))}
      </g>
      <circle cx="50" cy="50" r="11" fill="#FFE8B8" />
    </svg>
  );
}

export function Posy({ className }: Props) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <g fill="#F5B8D0">
        <circle cx="50" cy="28" r="18" />
        <circle cx="71" cy="43" r="18" />
        <circle cx="63" cy="68" r="18" />
        <circle cx="37" cy="68" r="18" />
        <circle cx="29" cy="43" r="18" />
      </g>
      <circle cx="50" cy="50" r="12" fill="#FFFAF5" />
    </svg>
  );
}

export function Sparkle({ className }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="#9C7BD0"
      className={cn("size-7", className)}
    >
      <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12C7 11 11 7 12 0z" />
    </svg>
  );
}
