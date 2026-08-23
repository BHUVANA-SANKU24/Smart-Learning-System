import { type ReactNode, useRef, type MouseEvent } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'
import { cn } from '../../lib/cn'
import { launchApp } from '../../lib/launch'

type ButtonProps = {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost'
  className?: string
  onClick?: () => void
  href?: string
  type?: 'button' | 'submit'
  magnetic?: boolean
  /** Use the fade-transition hand-off instead of a hard navigation — for
   * links that leave the SPA and land on the separate Focal app server. */
  launch?: boolean
}

const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-ink text-paper hover:bg-charcoal-2',
  secondary: 'bg-transparent text-ink border border-border hover:border-ink',
  ghost: 'bg-transparent text-ink-soft hover:text-ink',
}

// Buttons have a very subtle magnetic pull toward the cursor when hovered —
// part of the "tactile, premium" interaction spec. Disabled implicitly on
// touch devices since there's no hover/mousemove there.
export default function Button({
  children,
  variant = 'primary',
  className,
  onClick,
  href,
  type = 'button',
  magnetic = true,
  launch = false,
}: ButtonProps) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 200, damping: 15, mass: 0.4 })
  const sy = useSpring(y, { stiffness: 200, damping: 15, mass: 0.4 })

  function handleMouseMove(e: MouseEvent) {
    if (!magnetic || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const relX = e.clientX - (rect.left + rect.width / 2)
    const relY = e.clientY - (rect.top + rect.height / 2)
    x.set(relX * 0.25)
    y.set(relY * 0.25)
  }
  function handleMouseLeave() {
    x.set(0)
    y.set(0)
  }

  const classes = cn(
    'inline-flex items-center gap-2 rounded-pill px-6 py-3 text-[13px] font-medium tracking-wide transition-colors duration-300',
    variants[variant],
    className,
  )

  const content = (
    <motion.span
      ref={ref}
      style={{ x: sx, y: sy }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileTap={{ scale: 0.96 }}
      className={classes}
      data-cursor="interactive"
    >
      {children}
    </motion.span>
  )

  if (href) {
    const handleClick = launch
      ? (e: MouseEvent) => {
          e.preventDefault()
          onClick?.()
          launchApp(href)
        }
      : onClick
    return (
      <a href={href} onClick={handleClick} className="inline-block">
        {content}
      </a>
    )
  }
  return (
    <button type={type} onClick={onClick} className="inline-block">
      {content}
    </button>
  )
}
