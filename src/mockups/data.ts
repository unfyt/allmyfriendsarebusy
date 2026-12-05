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

export type MockVariant = 'a' | 'b' | 'c' | 'b1' | 'b2' | 'b3' | 'b4' | 'b5'
export type MockScreen = 'create' | 'paint' | 'heatmap'

export const DIRECTION_IDS = ['a', 'b', 'c'] as const
export const B_COLOR_IDS = ['b1', 'b2', 'b3', 'b4', 'b5'] as const

export type DirectionId = (typeof DIRECTION_IDS)[number]
export type BColorId = (typeof B_COLOR_IDS)[number]

export function isScrapbookVariant(v: MockVariant): boolean {
  return v === 'b' || v === 'b1' || v === 'b2' || v === 'b3' || v === 'b4' || v === 'b5'
}

export function isMockVariant(v: string | undefined): v is MockVariant {
  return (
    v === 'a' ||
    v === 'b' ||
    v === 'c' ||
    v === 'b1' ||
    v === 'b2' ||
    v === 'b3' ||
    v === 'b4' ||
    v === 'b5'
  )
}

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
  b1: {
    id: 'b1',
    name: 'Cranberry kraft',
    tagline: 'cranberry · evergreen · kraft',
    blurb: 'Holiday scrapbook: cranberry + evergreen stamp ink on warm kraft paper.',
  },
  b2: {
    id: 'b2',
    name: 'Cobalt lemon',
    tagline: 'cobalt · lemon washi',
    blurb: 'Cool paper desk with cobalt ink and lemon-stripe washi — bright, chatty, daytime.',
  },
  b3: {
    id: 'b3',
    name: 'Coral slate',
    tagline: 'coral stamp · slate ink',
    blurb: 'Coral rubber-stamp energy on cool gray paper with slate handwriting ink.',
  },
  b4: {
    id: 'b4',
    name: 'Midnight scrapbook',
    tagline: 'navy paper · chalk cream',
    blurb: 'Deep navy paper scraps with chalk-cream marks and muted gold tape — night scrapbook, no glow.',
  },
  b5: {
    id: 'b5',
    name: 'Matchbook manila',
    tagline: 'seafoam · cherry · manila',
    blurb: 'Wild card: diner-matchbook scrap — seafoam + cherry tip on soft manila.',
  },
}
