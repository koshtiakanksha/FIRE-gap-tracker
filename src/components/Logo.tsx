/**
 * FIRE Tracker mark: a small flame inside a rounded square.
 * The same shape is used for the browser tab icon (public/favicon.svg).
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0f1b2d" />
      <path
        d="M16 5.5c.6 3.3 3 5 4.7 7.3 1.5 2 2.3 3.9 2.3 6.2A7 7 0 0 1 16 26a7 7 0 0 1-7-7c0-2.6 1.3-4.6 3-6.2.2 1.7.9 2.9 2.1 3.6-.3-3.8.4-7.6 1.9-10.9Z"
        fill="#e8784a"
      />
      <path d="M16 15.5c1.9 1.9 3.2 3.3 3.2 5.2a3.2 3.2 0 1 1-6.4 0c0-1.9 1.3-3.3 3.2-5.2Z" fill="#faf7f0" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={30} />
      <span className="font-display text-lg font-semibold tracking-tight text-ink">FIRE Tracker</span>
    </span>
  );
}
