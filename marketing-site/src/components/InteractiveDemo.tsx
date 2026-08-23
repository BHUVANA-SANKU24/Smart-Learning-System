import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, RotateCcw } from 'lucide-react'
import Reveal from './ui/Reveal'
import Button from './ui/Button'

const SAMPLE_PARAGRAPH =
  'Mitochondria are membrane-bound organelles that generate most of a cell’s supply of adenosine triphosphate (ATP), used as a source of chemical energy. Because of this role, mitochondria are often called the powerhouse of the cell.'

const SAMPLE_RESULT = {
  summary:
    'Mitochondria are cell structures that produce ATP, the cell’s main energy source — which is why they’re nicknamed the "powerhouse of the cell."',
  terms: ['mitochondria', 'ATP', 'organelle'],
  quiz: { q: 'Mitochondria are often called the _____ of the cell.', a: 'powerhouse' },
}

type Stage = 'idle' | 'processing' | 'done'

export default function InteractiveDemo() {
  const [stage, setStage] = useState<Stage>('idle')

  function run() {
    setStage('processing')
    setTimeout(() => setStage('done'), 1500)
  }

  return (
    <section className="px-6 pb-28 sm:px-10">
      <div className="mx-auto max-w-3xl">
        <Reveal>
          <div className="rounded-lg border border-border bg-card p-8 sm:p-10">
            <div className="text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Try the detection loop
            </div>

            <div className="mx-auto mt-8 max-w-xl">
              <Label>User input</Label>
              <p className="mt-3 rounded-lg border border-border bg-paper-2 p-4 text-[14.5px] leading-relaxed text-ink-soft">
                {SAMPLE_PARAGRAPH}
              </p>
            </div>

            <div className="my-6 flex justify-center text-muted">
              <ArrowDown size={18} />
            </div>

            <div className="mx-auto max-w-xl text-center">
              <Label>AI processing</Label>
              <div className="mt-4 flex justify-center">
                {stage === 'idle' && (
                  <Button onClick={run} variant="primary">Run demo</Button>
                )}
                {stage === 'processing' && (
                  <div className="flex items-center gap-3 text-[13px] text-ink-soft">
                    <motion.span
                      className="h-4 w-4 rounded-full border-2 border-accent border-t-transparent"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                    />
                    scoring dwell time, revisits, regressions…
                  </div>
                )}
                {stage === 'done' && (
                  <button
                    onClick={() => setStage('idle')}
                    data-cursor="interactive"
                    className="flex items-center gap-2 text-[13px] font-medium text-ink-soft hover:text-ink"
                  >
                    <RotateCcw size={14} /> Run again
                  </button>
                )}
              </div>
            </div>

            <AnimatePresence>
              {stage === 'done' && (
                <motion.div
                  initial={{ opacity: 0, y: 12, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-6 overflow-hidden"
                >
                  <div className="my-6 flex justify-center text-muted">
                    <ArrowDown size={18} />
                  </div>
                  <Label className="text-center block">Result</Label>
                  <div className="mx-auto mt-4 max-w-xl rounded-lg border border-border bg-paper-2 p-5 text-left">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">Summary</div>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{SAMPLE_RESULT.summary}</p>

                    <div className="mt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">Key terms</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {SAMPLE_RESULT.terms.map((t) => (
                        <span key={t} className="rounded-pill bg-accent-soft px-3 py-1 text-[12px] text-accent-ink">{t}</span>
                      ))}
                    </div>

                    <div className="mt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">Quick check</div>
                    <p className="mt-2 text-[14px] text-ink-soft">{SAMPLE_RESULT.quiz.q}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`text-[11px] font-semibold uppercase tracking-[0.12em] text-muted ${className}`}>{children}</div>
}
