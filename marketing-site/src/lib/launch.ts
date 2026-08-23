// Cross-origin "app launch" transition. The marketing site (React/Vite) and
// the actual Focal workspace (a separate FastAPI server) are different
// processes on different ports, so a shared-element/SPA transition isn't
// possible — instead we fade the landing page to the same ivory surface
// the app arrives on, then hand off. The app's own arrival fade (see its
// app.js) picks up the same easing so the handoff reads as one continuous
// motion instead of a hard page cut.

type Listener = (launching: boolean) => void
const listeners = new Set<Listener>()

export function onLaunchChange(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function launchApp(url: string) {
  listeners.forEach((fn) => fn(true))
  window.setTimeout(() => {
    window.location.href = url
  }, 520)
}
