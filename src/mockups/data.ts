/** Shared sample content for visual mockups (not wired to the store). */

export const SAMPLE = {
  title: 'Holiday friend dinner',
  timezone: 'America/Toronto',
  days: [
    { key: 'thu', label: 'Thu', date: 'Dec 18' },
    { key: 'fri', label: 'Fri', date: 'Dec 19' },
    { key: 'sat', label: 'Sat', date: 'Dec 20' },
  ],
  times: ['4:00', '4:30', '5:00', '5:30', '6:00', '6:30', '7:00', '7:30', '8:00', '8:30'],
  /** Personal free slots for paint screen (indices into times) */
  painted: [2, 3, 4, 5, 6],
  /** Heat intensity 0–5 per slot for heatmap */
  heat: [1, 2, 4, 5, 5, 4, 3, 2, 1, 0],
  respondents: ['Maya', 'Jordan', 'Sam', 'Alex', 'Priya', 'You'],
  best: [
    { label: 'Thu 5–7', free: '6/6 free' },
    { label: 'Fri 6–8', free: '5/6 free' },
    { label: 'Sat 4–6', free: '4/6 free' },
  ],
  waiting: 'waiting on Maya, Jordan…',
}

export type MockVariant = 'a' | 'b' | 'c'
export type MockScreen = 'create' | 'paint' | 'heatmap'

export const VARIANTS: Record<
  MockVariant,
  { id: MockVariant; name: string; tagline: string; blurb: string }
> = {
  a: {
    id: 'a',
    name: 'Chalkboard lite',
    tagline: 'soft slate · chalk dust',
    blurb: 'Hand-drawn chalk on a muted green board — imperfect grids, dust grain, eraser smudges.',
  },
  b: {
    id: 'b',
    name: 'Paper scrapbook',
    tagline: 'washi · tape · grain',
    blurb: 'Cool kraft scraps taped slightly crooked — polaroid energy without cream+terracotta cliché.',
  },
  c: {
    id: 'c',
    name: 'Coastal chalk paper',
    tagline: 'sea-glass · chalk frame',
    blurb: 'Paper desk with a chalk-framed grid inset — holiday scrapbook meets coastal logistics.',
  },
}
