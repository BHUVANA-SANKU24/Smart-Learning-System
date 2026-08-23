import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import Reveal from './ui/Reveal'
import { SITE } from '../lib/content'
import { launchApp } from '../lib/launch'

const LINES = [
  { w: '92%' }, { w: '100%' }, { w: '74%' }, { w: '86%' }, { w: '60%' },
]

export default function ProductShowcase() {
  return (
    <section id="product" className="px-6 py-24 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div
            className="relative overflow-hidden rounded-lg border border-border bg-charcoal p-6 text-paper shadow-[0_40px_100px_rgba(23,22,15,0.25)] sm:p-10"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-40"
              style={{
                background:
                  'radial-gradient(50% 60% at 15% 0%, color-mix(in srgb, var(--color-accent) 35%, transparent), transparent 70%)',
              }}
            />

            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 rounded-pill border border-white/15 bg-white/5 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-paper/80">
                AI PLATFORM
              </span>
              <a
                href={SITE.appUrl}
                onClick={(e) => { e.preventDefault(); launchApp(SITE.appUrl) }}
                data-cursor="interactive"
                className="group inline-flex items-center gap-1.5 rounded-pill border border-white/15 px-4 py-2 text-[12.5px] font-medium text-paper/90 transition-colors hover:bg-white/10"
              >
                Open the live app
                <ArrowUpRight size={14} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>

            <div className="relative mt-10 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
              {/* reading pane mock */}
              <div className="rounded-card border border-white/10 bg-white/5 p-6">
                <div className="mb-5 flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-paper/50">
                  <span>Page 1 / 4</span>
                  <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> reading paragraph 3 — 6.2s</span>
                </div>
                <div className="flex flex-col gap-3.5">
                  {LINES.map((l, i) => (
                    <div key={i} style={{ width: l.w }} className="h-2.5 rounded-full bg-white/12" />
                  ))}
                  <div className="relative mt-2 rounded-lg border-l-[3px] border-accent bg-accent/10 p-3.5">
                    <div className="h-2.5 w-full rounded-full bg-white/20" />
                    <div className="mt-2 h-2.5 w-3/4 rounded-full bg-white/20" />
                  </div>
                  <div className="h-2.5 w-2/3 rounded-full bg-white/12" />
                </div>
              </div>

              {/* assistance panel mock */}
              <div className="flex flex-col gap-4 rounded-card border border-white/10 bg-white/5 p-6">
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-accent-soft/90">Simplified summary</div>
                  <div className="mt-2.5 flex flex-col gap-2">
                    <div className="h-2 w-full rounded-full bg-white/12" />
                    <div className="h-2 w-4/5 rounded-full bg-white/12" />
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-accent-soft/90">Key terms</div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {['fixation', 'regression', 'dwell time'].map((t) => (
                      <span key={t} className="rounded-pill bg-white/10 px-2.5 py-1 text-[11px] text-paper/80">{t}</span>
                    ))}
                  </div>
                </div>
                <motion.div
                  animate={{ opacity: [0.6, 1, 0.6] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="mt-1 rounded-lg border border-white/10 bg-white/5 p-3 text-[11.5px] text-paper/70"
                >
                  ▶ Related video ready
                </motion.div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
