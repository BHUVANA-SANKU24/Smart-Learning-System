// Tiny classnames joiner — avoids pulling in clsx/tailwind-merge for a
// handful of conditional class strings.
export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}
