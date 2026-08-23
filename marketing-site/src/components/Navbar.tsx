import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import Logo from './Logo'
import Button from './ui/Button'
import { NAV_LINKS, SITE } from '../lib/content'
import { cn } from '../lib/cn'
import { launchApp } from '../lib/launch'

type NavbarProps = {
  variant?: 'full' | 'minimal'
}

export default function Navbar({ variant = 'full' }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4 sm:px-6 sm:pt-5">
      <motion.div
        initial={false}
        animate={{
          backgroundColor: scrolled ? 'rgba(247,247,244,0.72)' : 'rgba(247,247,244,0)',
          boxShadow: scrolled ? '0 8px 30px rgba(23,22,15,0.08)' : '0 0 0 rgba(0,0,0,0)',
          borderColor: scrolled ? 'var(--color-border)' : 'transparent',
        }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="flex w-full max-w-6xl items-center justify-between rounded-pill border px-4 py-2.5 backdrop-blur-md sm:px-5"
      >
        <Link to="/" className="flex items-center gap-2.5" data-cursor="interactive">
          <Logo size={24} />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[19px] leading-none">{SITE.name}</span>
            <span className="hidden text-[10px] font-medium tracking-[0.03em] text-muted sm:block">
              {SITE.officialTitle}
            </span>
          </span>
        </Link>

        {variant === 'full' && (
          <nav className="hidden items-center gap-8 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-[13px] font-medium text-ink-soft transition-colors hover:text-ink"
                data-cursor="interactive"
              >
                {link.label}
              </a>
            ))}
          </nav>
        )}

        <div className="hidden items-center gap-3 md:flex">
          {variant === 'full' ? (
            <>
              <a
                href={SITE.appUrl}
                onClick={(e) => { e.preventDefault(); launchApp(SITE.appUrl) }}
                className="text-[13px] font-medium text-ink-soft hover:text-ink"
                data-cursor="interactive"
              >
                Log in
              </a>
              <Button href={SITE.appUrl} variant="primary" launch className="!px-5 !py-2.5">
                Try {SITE.name}
              </Button>
            </>
          ) : (
            <Link to="/" className="text-[13px] font-medium text-ink-soft hover:text-ink" data-cursor="interactive">
              &larr; Back to home
            </Link>
          )}
        </div>

        <button
          className="flex items-center justify-center rounded-full p-1.5 text-ink md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
          data-cursor="interactive"
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </motion.div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className={cn(
              'absolute left-4 right-4 top-[72px] rounded-card border border-border bg-card p-5 shadow-lg md:hidden',
            )}
          >
            {variant === 'full' && (
              <nav className="flex flex-col gap-4">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className="text-[15px] font-medium text-ink-soft hover:text-ink"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
            )}
            <div className="mt-5 flex flex-col gap-3 border-t border-border pt-5">
              <a
                href={SITE.appUrl}
                onClick={(e) => { e.preventDefault(); setMenuOpen(false); launchApp(SITE.appUrl) }}
                className="text-[14px] font-medium text-ink-soft"
              >
                Log in
              </a>
              <Button href={SITE.appUrl} variant="primary" launch className="w-full justify-center">
                Try {SITE.name}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
