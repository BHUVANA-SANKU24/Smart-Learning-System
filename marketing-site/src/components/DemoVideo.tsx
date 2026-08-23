import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Play, Pause, RotateCcw } from 'lucide-react'
import Reveal from './ui/Reveal'
import Pill from './ui/Pill'

// Drop a real recording here when one exists — the player below will use
// it automatically instead of the animated mock-UI placeholder.
const DEMO_VIDEO_SRC = ''

const STAGE_COUNT = 4
const STAGE_MS = 1800

export default function DemoVideo() {
  const [playing, setPlaying] = useState(false)
  const [stage, setStage] = useState(0)
  const [finished, setFinished] = useState(false)

  // Auto-advances through the mock playback stages while "playing" — this
  // is what makes the demo actually look like something is happening,
  // instead of a play icon that silently flips to pause.
  useEffect(() => {
    if (!playing) return
    if (stage >= STAGE_COUNT - 1) {
      const t = setTimeout(() => {
        setPlaying(false)
        setFinished(true)
      }, STAGE_MS)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setStage((s) => s + 1), STAGE_MS)
    return () => clearTimeout(t)
  }, [playing, stage])

  function handlePrimaryClick() {
    if (finished) {
      setStage(0)
      setFinished(false)
      setPlaying(true)
      return
    }
    setPlaying((p) => !p)
  }

  const progress = ((stage + (playing || finished ? 1 : 0)) / STAGE_COUNT) * 100

  return (
    <section id="demo" className="px-6 py-28 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <Pill>DEMO</Pill>
          <h2 className="font-display mt-6 max-w-lg text-[38px] leading-[1.05] sm:text-[52px]">
            See it in action.
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-soft">
            From an open paragraph to a struggle, a summary, and a video — in one continuous read.
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="group relative mt-12 aspect-video overflow-hidden rounded-lg border border-border bg-charcoal shadow-[0_40px_100px_rgba(23,22,15,0.2)]">
            <span className="absolute left-5 top-5 z-10 rounded-pill bg-black/40 px-3 py-1.5 text-[11px] font-medium tracking-wide text-paper backdrop-blur-sm">
              2:14 DEMO
            </span>

            {DEMO_VIDEO_SRC ? (
              <video
                src={DEMO_VIDEO_SRC}
                controls
                className="h-full w-full object-cover"
                poster="/demo-poster.jpg"
              />
            ) : (
              <>
                <MockPlayback stage={stage} playing={playing} />

                <button
                  onClick={handlePrimaryClick}
                  data-cursor="interactive"
                  aria-label={playing ? 'Pause demo' : finished ? 'Replay demo' : 'Play demo'}
                  className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${
                    playing ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
                  }`}
                >
                  <motion.span
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.94 }}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-paper/95 text-ink shadow-xl"
                  >
                    {playing ? (
                      <Pause size={22} />
                    ) : finished ? (
                      <RotateCcw size={20} />
                    ) : (
                      <Play size={22} className="ml-1" />
                    )}
                  </motion.span>
                </button>

                {/* progress bar - only meaningful once playback has started at least once */}
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
                  <motion.div
                    className="h-full bg-accent"
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                  />
                </div>
              </>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

const STAGE_LABEL = ['Reading…', 'Struggle detected', 'Generating summary…', 'Ready']

function MockPlayback({ stage, playing }: { stage: number; playing: boolean }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center bg-[radial-gradient(60%_60%_at_50%_30%,rgba(181,101,45,0.18),transparent_70%)]">
      <div className="w-[70%] max-w-md rounded-card border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
        <div className="mb-4 flex items-center gap-2 text-[11px] text-paper/60">
          <motion.span
            className="h-1.5 w-1.5 rounded-full bg-emerald-400"
            animate={playing ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
            transition={{ duration: 1, repeat: Infinity }}
          />
          {STAGE_LABEL[stage]}
        </div>

        <div className="flex flex-col gap-3">
          {[1, 0.9, 0.7].map((w, i) => (
            <div key={i} style={{ width: `${w * 100}%` }} className="h-2.5 rounded-full bg-white/15" />
          ))}

          <motion.div
            animate={{
              borderColor: stage >= 1 ? 'var(--color-accent)' : 'rgba(255,255,255,0.15)',
              backgroundColor: stage >= 1 ? 'rgba(181,101,45,0.14)' : 'rgba(255,255,255,0.03)',
            }}
            className="relative mt-1 rounded-lg border-l-[3px] p-3"
          >
            <div className="h-2.5 w-full rounded-full bg-white/20" />
            <div className="mt-2 h-2.5 w-2/3 rounded-full bg-white/20" />
            {stage >= 1 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: [0, 1.3, 1] }}
                transition={{ duration: 0.5 }}
                className="absolute -right-2 -top-2 h-3.5 w-3.5 rounded-full border-2 border-charcoal bg-accent"
              />
            )}
          </motion.div>

          <AnimatePresence mode="wait">
            {stage >= 2 && (
              <motion.div
                key={stage >= 3 ? 'result' : 'processing'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-1 rounded-lg border border-white/10 bg-white/5 p-3"
              >
                {stage >= 3 ? (
                  <div className="flex flex-wrap gap-2">
                    {['summary ready', 'key terms', '▶ video'].map((t) => (
                      <span key={t} className="rounded-pill bg-white/10 px-2.5 py-1 text-[11px] text-paper/80">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[11px] text-paper/70">
                    <motion.span
                      className="h-3 w-3 rounded-full border-2 border-accent border-t-transparent"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
                    />
                    summarizing paragraph…
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
