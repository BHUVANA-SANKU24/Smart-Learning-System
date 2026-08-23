import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export default function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-pill border border-border bg-card px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-soft',
        className,
      )}
    >
      {children}
    </span>
  )
}
