import { motion } from 'framer-motion'
import Reveal from './ui/Reveal'
import Pill from './ui/Pill'

export default function About() {
  return (
    <section id="about" className="px-6 py-28 sm:px-10">
      <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-2">
        <Reveal>
          <div className="relative aspect-square overflow-hidden rounded-lg border border-border bg-paper-2">
            <svg viewBox="0 0 400 400" className="h-full w-full">
              <circle cx="200" cy="200" r="150" fill="none" stroke="var(--color-border)" strokeWidth="1" />
              <circle cx="200" cy="200" r="110" fill="none" stroke="var(--color-border)" strokeWidth="1" />
              <circle cx="200" cy="200" r="70" fill="none" stroke="var(--color-accent)" strokeWidth="1.4" opacity="0.5" />
              <circle cx="230" cy="175" r="26" fill="var(--color-accent)" opacity="0.85" />
            </svg>
            <motion.div
              className="absolute h-2.5 w-2.5 rounded-full bg-ink"
              style={{ top: '30%', left: '35%' }}
              animate={{ top: ['30%', '55%', '42%', '30%'], left: ['35%', '60%', '48%', '35%'] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <Pill>ABOUT</Pill>
          <h2 className="font-display mt-6 text-[34px] leading-[1.1] sm:text-[46px]">
            Built to make complex technology feel simple.
          </h2>
          <p className="mt-6 text-[15.5px] leading-relaxed text-ink-soft">
            Focal began as a research question: can a reader's eyes tell us where they got lost, in
            real time, without a lab, without special hardware, without waiting for a test score?
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-ink-soft">
            It combines computer vision (webcam-based gaze estimation), natural language
            processing (summarization, key-term extraction, quiz generation), and learning
            analytics into one closed loop — read, struggle, detect, assist, learn — running
            entirely in the browser.
          </p>
          <p className="mt-4 text-[15.5px] leading-relaxed text-ink-soft">
            The long-term vision is a reading experience that adapts to the person reading it,
            instead of asking every learner to adapt to the same static page.
          </p>
        </Reveal>
      </div>
    </section>
  )
}
