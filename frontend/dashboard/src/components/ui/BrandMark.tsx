interface BrandMarkProps {
  size?: number;
}

/** Crisp geometric original Shelf squircle mark (stacked media shelves). */
export function BrandMark({ size = 28 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="9"
        fill="var(--inverse-bg)"
      />
      <rect x="7" y="9" width="18" height="3.2" rx="1.6" fill="var(--inverse-ink)" />
      <rect x="7" y="14.4" width="12.5" height="3.2" rx="1.6" fill="var(--inverse-ink)" opacity="0.82" />
      <rect x="21" y="14.4" width="4" height="3.2" rx="1.6" fill="var(--focus-accent)" />
      <rect x="7" y="19.8" width="18" height="3.2" rx="1.6" fill="var(--inverse-ink)" opacity="0.58" />
    </svg>
  );
}
