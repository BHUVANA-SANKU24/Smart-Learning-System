import Reveal from './ui/Reveal'
import Pill from './ui/Pill'
import { CASE_STUDY } from '../lib/content'

export default function CaseStudy() {
  return (
    <section className="px-6 py-28 sm:px-10">
      <div className="mx-auto flex max-w-2xl flex-col gap-24">
        {CASE_STUDY.map((section) => (
          <Reveal key={section.pill}>
            <Pill>{section.pill}</Pill>
            <h3 className="font-display mt-6 text-[30px] leading-[1.15] sm:text-[38px]">
              {section.heading}
            </h3>
            <p className="mt-5 text-[15.5px] leading-relaxed text-ink-soft">{section.body}</p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
