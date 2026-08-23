import Reveal from './ui/Reveal'
import Pill from './ui/Pill'
import { METRICS } from '../lib/content'

// No fabricated accuracy/speed numbers here — this is a college research
// project, not a benchmarked product, so the "impact" is expressed as
// what the system actually does rather than invented statistics.
export default function Metrics() {
  return (
    <section className="border-y border-border bg-paper-2 px-6 py-28 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <Pill>IMPACT</Pill>
        </Reveal>
        <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {METRICS.map((m, i) => (
            <Reveal key={m.value} delay={i * 0.08}>
              <div className="font-display text-[30px] leading-none sm:text-[36px]">{m.value}</div>
              <p className="mt-3 max-w-[22ch] text-[13px] leading-relaxed text-muted">{m.label}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
