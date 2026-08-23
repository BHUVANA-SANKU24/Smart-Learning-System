import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import Pill from './ui/Pill'
import Button from './ui/Button'
import Reveal from './ui/Reveal'
import { SITE } from '../lib/content'

const EASE = [0.16, 1, 0.3, 1] as const

export default function Hero() {
  return (
    <section className="relative overflow-hidden px-6 pb-24 pt-40 sm:px-10 sm:pt-48">
      {/* faint editorial backdrop: one soft radial wash, nothing garish */}
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 0%, color-mix(in srgb, var(--color-accent-soft) 55%, transparent), transparent 70%)',
        }}
      />

      <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <Reveal>
            <Pill>{SITE.eyebrow}</Pill>
          </Reveal>

          <Reveal delay={0.08}>
            <h1 className="font-display mt-7 text-[42px] leading-[0.98] tracking-tight sm:text-[64px] lg:text-[76px]">
              {SITE.tagline.split('\n').map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </h1>
          </Reveal>

          <Reveal delay={0.16}>
            <p className="mt-7 max-w-md text-[16.5px] leading-relaxed text-ink-soft">
              {SITE.description}
            </p>
          </Reveal>

          <Reveal delay={0.24}>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Button href={SITE.appUrl} variant="primary" launch>
                Try {SITE.name}
              </Button>
              <Button href="#demo" variant="secondary">
                <Play size={14} /> Watch demo
              </Button>
            </div>
          </Reveal>
        </div>

        <div className="relative">
          <motion.div
            initial={{ opacity: 0, y: 30, rotate: -2 }}
            animate={{ opacity: 1, y: 0, rotate: -2 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.2 }}
            className="relative rounded-card border border-border bg-card p-6 shadow-[0_30px_80px_rgba(23,22,15,0.10)]"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-border" />
                <span className="h-2.5 w-2.5 rounded-full bg-border" />
                <span className="h-2.5 w-2.5 rounded-full bg-border" />
              </div>
              <span className="text-[11px] uppercase tracking-[0.1em] text-muted">reading.pdf</span>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <div className="h-3 w-2/3 rounded-full bg-paper-2" />
              <div className="h-3 w-full rounded-full bg-paper-2" />
              <div className="h-3 w-5/6 rounded-full bg-paper-2" />

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.9, duration: 0.6 }}
                className="relative mt-2 rounded-lg border-l-[3px] border-accent bg-accent-soft/60 p-3"
              >
                <div className="h-2.5 w-full rounded-full bg-accent/20" />
                <div className="mt-2 h-2.5 w-4/5 rounded-full bg-accent/20" />
                <motion.span
                  className="absolute -right-3 -top-3 h-4 w-4 rounded-full border-2 border-white bg-accent shadow-md"
                  animate={{ scale: [1, 1.25, 1] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                />
              </motion.div>

              <div className="h-3 w-1/2 rounded-full bg-paper-2" />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.1, duration: 0.6, ease: EASE }}
            className="absolute -left-6 top-10 hidden rounded-pill border border-border bg-card px-4 py-2 text-[12px] font-medium shadow-lg sm:block"
          >
            <motion.span animate={{ y: [0, -5, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Struggle detected — para. 4
            </motion.span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.3, duration: 0.6, ease: EASE }}
            className="absolute -bottom-6 -right-4 hidden rounded-pill border border-border bg-card px-4 py-2 text-[12px] font-medium shadow-lg sm:block"
          >
            <motion.span animate={{ y: [0, -5, 0] }} transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ink" /> Summary ready
            </motion.span>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
