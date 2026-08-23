import { motion } from 'framer-motion'
import Reveal from './ui/Reveal'
import Pill from './ui/Pill'
import { FEATURES } from '../lib/content'

const VISUALS = [
  // 01 concept-level detection: gaze dot locking onto one of several lines
  function VisualOne() {
    return (
      <div className="flex flex-col gap-2">
        {[0.9, 1, 0.6].map((w, i) => (
          <div key={i} className="relative">
            <div style={{ width: `${w * 100}%` }} className="h-2 rounded-full bg-border" />
            {i === 1 && (
              <motion.span
                className="absolute -right-1 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-card bg-accent"
                animate={{ scale: [1, 1.3, 1] }}
                transition={{ duration: 1.6, repeat: Infinity }}
              />
            )}
          </div>
        ))}
      </div>
    )
  },
  // 02 real-time on-device: pulsing local waveform
  function VisualTwo() {
    return (
      <div className="flex h-8 items-end gap-1">
        {[6, 14, 9, 18, 11, 16, 7].map((h, i) => (
          <motion.span
            key={i}
            className="w-1.5 rounded-full bg-accent/60"
            style={{ height: h }}
            animate={{ scaleY: [1, 1.6, 0.8, 1] }}
            transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.08, ease: 'easeInOut' }}
          />
        ))}
      </div>
    )
  },
  // 03 personalized explanations: term chip -> definition line
  function VisualThree() {
    return (
      <div className="flex items-center gap-2">
        <span className="rounded-pill bg-accent-soft px-3 py-1 text-[11px] font-medium text-accent-ink">mitochondria</span>
        <span className="text-muted">→</span>
        <div className="h-2 w-16 rounded-full bg-border" />
      </div>
    )
  },
  // 04 manual safety net: a simple button toggle
  function VisualFour() {
    return (
      <motion.div
        whileHover={{ scale: 1.04 }}
        className="inline-flex items-center gap-2 rounded-pill border border-border bg-paper px-4 py-2 text-[12px] font-medium"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-accent" /> I'm stuck
      </motion.div>
    )
  },
]

export default function Features() {
  return (
    <section id="features" className="px-6 py-28 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <Pill>FEATURES</Pill>
          <h2 className="font-display mt-6 max-w-lg text-[38px] leading-[1.05] sm:text-[52px]">
            Built around one idea: notice, don’t guess.
          </h2>
        </Reveal>

        <div className="mt-16 grid gap-5 md:grid-cols-2">
          {FEATURES.map((f, i) => {
            const Visual = VISUALS[i]
            return (
              <Reveal key={f.number} delay={i * 0.06}>
                <div className="group h-full rounded-card border border-border bg-card p-8 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(23,22,15,0.08)]">
                  <span className="font-display text-[15px] text-muted">{f.number}</span>
                  <h3 className="mt-3 text-[13px] font-semibold tracking-[0.06em]">{f.title}</h3>
                  <p className="mt-3 max-w-sm text-[14.5px] leading-relaxed text-ink-soft">{f.body}</p>
                  <div className="mt-8 flex h-16 items-center rounded-lg bg-paper-2 px-5">
                    <Visual />
                  </div>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
