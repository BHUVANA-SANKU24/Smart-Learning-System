import { useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import Navbar from '../components/Navbar'
import Logo from '../components/Logo'
import Button from '../components/ui/Button'
import { SITE } from '../lib/content'
import { launchApp } from '../lib/launch'

export default function Login() {
  const [loading, setLoading] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    // Focal's real sign-in (role + name + ID, no password) lives in the
    // app itself, not in this marketing site - hand off there instead of
    // pretending this form authenticates anything on its own.
    launchApp(SITE.appUrl)
  }

  return (
    <div className="min-h-screen">
      <Navbar variant="minimal" />
      <div className="grid min-h-screen lg:grid-cols-2">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-charcoal p-12 text-paper lg:flex">
          <div
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              background:
                'radial-gradient(60% 60% at 20% 20%, color-mix(in srgb, var(--color-accent) 35%, transparent), transparent 70%)',
            }}
          />
          <Link to="/" className="relative flex items-center gap-2.5">
            <Logo size={24} />
            <span className="font-display text-[19px]">{SITE.name}</span>
          </Link>

          <div className="relative max-w-md pt-40">
            <h1 className="font-display text-[42px] leading-[1.08]">
              Reading that notices when you’re lost.
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-paper/70">
              {SITE.description}
            </p>
          </div>

          <motion.div
            className="relative h-2 w-2 rounded-full bg-accent"
            animate={{ x: [0, 60, 30, 90, 0], y: [0, 20, 50, 10, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        <div className="flex items-center justify-center px-6 py-32">
          <div className="w-full max-w-sm">
            <h2 className="font-display text-[30px]">Welcome back</h2>
            <p className="mt-2 text-[14px] text-muted">
              Continuing takes you to the Focal app, where students and teachers sign in with just a name and ID.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
              <Field label="Email" type="email" placeholder="you@example.com" />
              <Field label="Password" type="password" placeholder="••••••••" />
              <div className="-mt-1 text-right">
                <a href="#" className="text-[12.5px] text-ink-soft hover:text-ink" data-cursor="interactive">
                  Forgot password?
                </a>
              </div>
              <Button type="submit" variant="primary" className="mt-2 w-full justify-center" magnetic={false}>
                {loading ? 'Logging in…' : 'Log in'}
              </Button>
            </form>

            <div className="my-6 flex items-center gap-4">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[12px] text-muted">or</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <button
              className="flex w-full items-center justify-center gap-2.5 rounded-pill border border-border py-3 text-[13.5px] font-medium transition-colors hover:border-ink"
              data-cursor="interactive"
            >
              <GoogleG /> Continue with Google
            </button>

            <p className="mt-8 text-center text-[13.5px] text-ink-soft">
              Don’t have an account?{' '}
              <Link to="/signup" className="font-medium text-ink hover:underline" data-cursor="interactive">
                Sign up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-[13px] font-medium text-ink-soft">
      {label}
      <input
        {...props}
        required
        className="mt-1.5 w-full rounded-lg border border-border bg-card px-4 py-2.5 text-[14px] text-ink outline-none transition-colors focus:border-ink"
      />
    </label>
  )
}

function GoogleG() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.6 15.6 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.6 6 29.6 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.5 0 10.4-1.9 14.3-5l-6.6-5.6C29.6 35 26.9 36 24 36c-5.3 0-9.6-3.4-11.3-8l-6.6 5.1C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.6 5.6C41.9 36 44 30.9 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  )
}
