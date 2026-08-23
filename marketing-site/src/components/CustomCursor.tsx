import { useEffect, useState } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'

// Subtle, editorial cursor: a small solid dot with a soft trailing ring
// slightly behind it (two springs at different stiffness = organic lag,
// not a gaming-style particle trail). Expands on interactive elements.
// Fully disabled on touch devices per spec.
export default function CustomCursor() {
  const [isTouch, setIsTouch] = useState(true)
  const [isHovering, setIsHovering] = useState(false)
  const [isVisible, setIsVisible] = useState(false)

  const x = useMotionValue(-100)
  const y = useMotionValue(-100)

  // The dot tracks the real pointer with zero lag (bound straight to the
  // raw motion value) — only the outer ring trails behind, via a fairly
  // stiff spring, for a quick, non-mushy "organic" follow instead of a
  // slow drift.
  const ringX = useSpring(x, { stiffness: 500, damping: 32, mass: 0.4 })
  const ringY = useSpring(y, { stiffness: 500, damping: 32, mass: 0.4 })

  useEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)').matches
    setIsTouch(coarse)
    if (coarse) return

    document.body.classList.add('cursor-none-desktop')

    const move = (e: MouseEvent) => {
      x.set(e.clientX)
      y.set(e.clientY)
      setIsVisible(true)
    }
    const leave = () => setIsVisible(false)
    const over = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('[data-cursor="interactive"], a, button, input, textarea')) {
        setIsHovering(true)
      }
    }
    const out = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('[data-cursor="interactive"], a, button, input, textarea')) {
        setIsHovering(false)
      }
    }

    window.addEventListener('mousemove', move)
    document.addEventListener('mouseleave', leave)
    document.addEventListener('mouseover', over)
    document.addEventListener('mouseout', out)
    return () => {
      document.body.classList.remove('cursor-none-desktop')
      window.removeEventListener('mousemove', move)
      document.removeEventListener('mouseleave', leave)
      document.removeEventListener('mouseover', over)
      document.removeEventListener('mouseout', out)
    }
  }, [x, y])

  if (isTouch) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-[200]" aria-hidden="true">
      <motion.div
        className="fixed left-0 top-0 rounded-full border border-ink/25"
        style={{
          x: ringX,
          y: ringY,
          translateX: '-50%',
          translateY: '-50%',
          width: isHovering ? 56 : 30,
          height: isHovering ? 56 : 30,
          opacity: isVisible ? (isHovering ? 0.5 : 0.28) : 0,
        }}
        transition={{
          width: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
          height: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
          opacity: { duration: 0.25 },
        }}
      />
      <motion.div
        className="fixed left-0 top-0 rounded-full bg-ink"
        style={{
          x,
          y,
          translateX: '-50%',
          translateY: '-50%',
          width: isHovering ? 6 : 5,
          height: isHovering ? 6 : 5,
          opacity: isVisible ? 0.85 : 0,
        }}
        transition={{ opacity: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } }}
      />
    </div>
  )
}
