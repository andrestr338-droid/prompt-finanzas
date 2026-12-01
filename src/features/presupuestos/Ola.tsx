export interface OlaProps {
  className?: string
}

// Ola de la superficie del agua (el <symbol id="ola"> del mockup). El color sale de `currentColor`.
export default function Ola({ className = '' }: OlaProps) {
  return (
    <svg
      viewBox="0 0 1200 12"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
      className={className}
    >
      <path d="M0 7 C 100 0, 200 0, 300 7 S 500 14, 600 7 S 800 0, 900 7 S 1100 14, 1200 7 V 12 H 0 Z" />
    </svg>
  )
}
