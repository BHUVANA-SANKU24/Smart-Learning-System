type LogoProps = {
  className?: string
  size?: number
}

// Minimal abstract mark: an aperture/iris — a ring with an off-center
// focal point. Uses currentColor so it drops onto light or dark
// backgrounds without a separate asset.
export default function Logo({ className = '', size = 26 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
      <circle cx="16" cy="16" r="8.5" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="18.3" cy="13.6" r="3.1" fill="currentColor" />
    </svg>
  )
}
