const SITE_NAME = 'allmyfriendsarebusy'
const DEFAULT_DESCRIPTION =
  'Mobile-first group free/busy heatmap for getting busy friends together.'

function ensureMeta(attr: 'property' | 'name', key: string, content: string): void {
  const selector = `meta[${attr}="${key}"]`
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

/** Absolute URL under the Vite/GitHub Pages base. */
export function absolutePublicUrl(filePath: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const path = filePath.replace(/^\/+/, '')
  return new URL(`${normalizedBase}${path}`, window.location.origin).href
}

export function setDocumentMeta(opts: {
  title?: string
  description?: string
  url?: string
  image?: string
}): void {
  const title = opts.title?.trim() || SITE_NAME
  const description = opts.description?.trim() || DEFAULT_DESCRIPTION
  const url = opts.url || window.location.href.split(/[?#]/)[0]
  const image = opts.image || absolutePublicUrl('og-scrapbook.jpg')

  document.title = title === SITE_NAME ? SITE_NAME : `${title} · ${SITE_NAME}`

  ensureMeta('name', 'description', description)
  ensureMeta('property', 'og:title', title)
  ensureMeta('property', 'og:description', description)
  ensureMeta('property', 'og:url', url)
  ensureMeta('property', 'og:image', image)
  ensureMeta('property', 'og:site_name', SITE_NAME)
  ensureMeta('name', 'twitter:title', title)
  ensureMeta('name', 'twitter:description', description)
  ensureMeta('name', 'twitter:image', image)
  ensureMeta('name', 'twitter:url', url)
}

export function resetDocumentMeta(): void {
  setDocumentMeta({
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    url: absolutePublicUrl(''),
    image: absolutePublicUrl('og-scrapbook.jpg'),
  })
}
