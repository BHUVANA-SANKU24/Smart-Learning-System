import { GithubGlyph, XGlyph, LinkedInGlyph } from './BrandIcons'
import Logo from './Logo'
import { SITE } from '../lib/content'

const COLUMNS = [
  {
    heading: 'PRODUCT',
    links: [
      { label: 'Features', href: '#features' },
      { label: 'How it works', href: '#how-it-works' },
      { label: 'Demo', href: '#demo' },
    ],
  },
  {
    heading: 'COMPANY',
    links: [
      { label: 'About', href: '#about' },
      { label: 'Contact', href: 'mailto:hello@example.com' },
      { label: 'Careers', href: '#' },
    ],
  },
  {
    heading: 'RESOURCES',
    links: [
      { label: 'Documentation', href: '#' },
      { label: 'GitHub', href: '#' },
      { label: 'FAQ', href: '#' },
    ],
  },
  {
    heading: 'LEGAL',
    links: [
      { label: 'Privacy', href: '#' },
      { label: 'Terms', href: '#' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="border-t border-border bg-paper-2 px-6 pb-10 pt-20 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 gap-14 md:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div>
            <div className="flex items-center gap-2.5">
              <Logo size={24} />
              <span className="font-display text-[19px]">{SITE.name}</span>
            </div>
            <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-muted">
              {SITE.description}
            </p>
            <div className="mt-6 flex items-center gap-4 text-ink-soft">
              <a href="#" aria-label="X (Twitter)" className="hover:text-ink" data-cursor="interactive"><XGlyph /></a>
              <a href="#" aria-label="GitHub" className="hover:text-ink" data-cursor="interactive"><GithubGlyph /></a>
              <a href="#" aria-label="LinkedIn" className="hover:text-ink" data-cursor="interactive"><LinkedInGlyph /></a>
            </div>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.heading}>
              <div className="text-[11px] font-semibold tracking-[0.12em] text-muted">{col.heading}</div>
              <ul className="mt-4 flex flex-col gap-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href} className="text-[13.5px] text-ink-soft hover:text-ink" data-cursor="interactive">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col-reverse items-center justify-between gap-4 border-t border-border pt-6 text-[12px] text-muted sm:flex-row">
          <span>© 2026 {SITE.name}. All rights reserved.</span>
          <span>Built as a college major project · Eye-tracking research references in README</span>
        </div>
      </div>
    </footer>
  )
}
