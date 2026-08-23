import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Reveal from './ui/Reveal'
import Pill from './ui/Pill'
import { STEPS } from '../lib/content'

const EASE = [0.16, 1, 0.3, 1] as const

export default function HowItWorks() {
  const [active, setActive] = useState(0)
  const refs = useRef<Array<HTMLDivElement | null>>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.index)
            setActive(idx)
          }
        })
      },
      { rootMargin: '-40% 0px -40% 0px', threshold: 0 },
    )
    refs.current.forEach((el) => el && observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <section id="how-it-works" className="px-6 py-28 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <Pill>HOW IT WORKS</Pill>
          <h2 className="font-display mt-6 max-w-xl text-[38px] leading-[1.05] sm:text-[52px]">
            From an open document to real understanding.
          </h2>
        </Reveal>

        <div className="mt-16 grid gap-14 lg:grid-cols-2">
          <div className="flex flex-col gap-24">
            {STEPS.map((step, i) => (
              <div
                key={step.number}
                ref={(el) => { refs.current[i] = el }}
                data-index={i}
                className="min-h-[30vh]"
              >
                <Reveal>
                  <span className="font-display text-[15px] text-muted">{step.number}</span>
                  <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
                    {step.label}
                  </div>
                  <h3 className="font-display mt-4 text-[28px] leading-tight sm:text-[32px]">{step.title}</h3>
                  <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-ink-soft">{step.body}</p>
                </Reveal>
              </div>
            ))}
          </div>

          <div className="hidden lg:block">
            <div className="sticky top-32 h-[440px] overflow-hidden rounded-card border border-border bg-card shadow-[0_20px_60px_rgba(23,22,15,0.08)]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="flex h-full items-center justify-center p-10"
                >
                  <StepVisual index={active} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function StepVisual({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="w-full max-w-xs rounded-lg border border-border bg-paper-2 p-5">
        <div className="flex gap-2 text-[11px] text-muted">
          <span className="rounded-full bg-card px-2.5 py-1 border border-border">.pdf</span>
          <span className="rounded-full bg-card px-2.5 py-1 border border-border">.docx</span>
          <span className="rounded-full bg-card px-2.5 py-1 border border-border">.txt</span>
        </div>
        <div className="mt-4 flex flex-col gap-2.5">
          {[1, 1, 0.7, 0.9, 0.5].map((w, i) => (
            <div key={i} style={{ width: `${w * 100}%` }} className="h-2.5 rounded-full bg-border" />
          ))}
        </div>
      </div>
    )
  }
  if (index === 1) {
    return (
      <div className="relative flex h-40 w-40 items-center justify-center rounded-full border border-border">
        <div className="absolute inset-4 rounded-full border border-dashed border-accent/50" />
        <motion.div
          className="h-4 w-4 rounded-full bg-accent"
          animate={{ x: [0, 24, -18, 10, 0], y: [0, -20, 14, 18, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
    )
  }
  if (index === 2) {
    return (
      <div className="w-full max-w-xs space-y-3">
        {[
          { label: 'Dwell time', v: '82%' },
          { label: 'Revisit count', v: '3×' },
          { label: 'Regression ratio', v: '0.41' },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between rounded-lg border border-border bg-paper-2 px-4 py-3 text-[12.5px]">
            <span className="text-ink-soft">{row.label}</span>
            <span className="font-display text-[17px]">{row.v}</span>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="w-full max-w-xs rounded-lg border border-border bg-paper-2 p-5">
      <div className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">Ready</div>
      <div className="mt-2.5 space-y-2">
        <div className="h-2.5 w-full rounded-full bg-border" />
        <div className="h-2.5 w-3/4 rounded-full bg-border" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {['photosynthesis', 'chlorophyll'].map((t) => (
          <span key={t} className="rounded-pill bg-accent-soft px-2.5 py-1 text-[11px] text-accent-ink">{t}</span>
        ))}
      </div>
    </div>
  )
}
