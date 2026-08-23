// Central content + copy tokens. Change the product name, copy, and links
// here and the whole site updates — nothing below this file should hard-code copy.

export const SITE = {
  name: 'Focal',
  // the official college-project title, surfaced as a subtitle near the wordmark
  officialTitle: 'Smart Learning System Using Eye Tracking',
  eyebrow: 'AI-POWERED READING ASSISTANT',
  tagline: 'Technology that notices\nthe moment you’re lost.',
  description:
    'Focal watches where you look while you read a document, and steps in the instant you dwell, re-read, or get stuck — with a plain-language summary, key terms, and a video that actually helps.',
  // The real, working product. Relative on purpose - the marketing site and
  // the app are now served from the same FastAPI origin (see backend/app.py),
  // so this works regardless of host/port instead of hardcoding one.
  appUrl: '/app',
} as const

export const NAV_LINKS = [
  { label: 'Product', href: '#product' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Features', href: '#features' },
  { label: 'Demo', href: '#demo' },
  { label: 'About', href: '#about' },
] as const

export const STEPS = [
  {
    number: '01',
    label: 'Input',
    title: 'You upload anything',
    body: 'A PDF, a Word doc, or plain notes. Focal lays it out as real, readable text — no scanned images, no awkward zooming.',
  },
  {
    number: '02',
    label: 'Eye Tracking',
    title: 'Your webcam becomes the sensor',
    body: 'A lightweight, in-browser gaze model watches fixations, pauses, and re-reads — entirely on your device, one click to calibrate.',
  },
  {
    number: '03',
    label: 'AI Processing',
    title: 'Struggle is detected, not guessed',
    body: 'Dwell time, revisits, and backward eye movement are scored against the exact paragraph you’re on — not a vague page-level average.',
  },
  {
    number: '04',
    label: 'Intelligent Output',
    title: 'Help arrives before you ask',
    body: 'A summary, the key terms defined, a short video, and a two-question check — all generated live, for that one paragraph.',
  },
] as const

export const FEATURES = [
  {
    number: '01',
    title: 'CONCEPT-LEVEL DETECTION',
    body: 'Not "the reader seems disengaged" — which paragraph, which sentence, and why. Gaze is mapped to the exact block of text.',
  },
  {
    number: '02',
    title: 'REAL-TIME, ON-DEVICE',
    body: 'Gaze estimation runs in your browser as you read. Nothing is uploaded frame-by-frame; only the text you actually paused on.',
  },
  {
    number: '03',
    title: 'PERSONALIZED EXPLANATIONS',
    body: 'Every summary, key term, and quiz question is generated from the specific paragraph you struggled with — not a generic glossary.',
  },
  {
    number: '04',
    title: 'BUILT-IN SAFETY NET',
    body: 'Tracking imperfect, or no webcam at all? A manual "I’m stuck" button gets you the same help, instantly, every time.',
  },
] as const

export const CASE_STUDY = [
  {
    pill: 'OVERVIEW',
    heading: 'A reading platform that has never known where you got lost.',
    body: 'Every e-learning tool today treats a page the same whether you understood it in four seconds or stalled for four minutes. That gap is where comprehension quietly breaks down.',
  },
  {
    pill: 'THE CHALLENGE',
    heading: 'Struggle is invisible until it shows up on a test.',
    body: 'Students skip what confuses them rather than flag it. Teachers see the score, weeks later, with no idea which paragraph, which term, which sentence caused it.',
  },
  {
    pill: 'THE APPROACH',
    heading: 'Treat the eyes as the earliest signal, not the test.',
    body: 'Fixation duration, revisit counts, and backward reading (regressions) are well-studied predictors of comprehension difficulty. Focal turns that research into a live signal instead of a lab measurement.',
  },
  {
    pill: 'THE SOLUTION',
    heading: 'Detect the paragraph. Explain the paragraph. Move on.',
    body: 'A closed loop — read, struggle, detect, assist, learn — running entirely in the browser, with no special hardware beyond the webcam already built into the device.',
  },
] as const

export const METRICS = [
  { value: 'REAL-TIME', label: 'struggle detection, not end-of-chapter quizzes' },
  { value: 'ZERO SETUP', label: 'runs on the webcam already in your laptop' },
  { value: 'PDF · DOCX · TXT', label: 'read almost anything you already have' },
  { value: 'PRIVATE BY DEFAULT', label: 'gaze never leaves your browser' },
] as const
