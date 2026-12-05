import { copyFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// GitHub Pages serves from https://<user>.github.io/<repo>/
// Override with VITE_BASE=/ for custom domains or Cloudflare Pages.
const base = process.env.VITE_BASE ?? '/allmyfriendsarebusy/'

/** Project Pages has no rewrite rules; deep links 404 unless 404.html is the SPA. */
function spaFallback404(): Plugin {
  return {
    name: 'spa-fallback-404',
    closeBundle() {
      const dist = join(process.cwd(), 'dist')
      copyFileSync(join(dist, 'index.html'), join(dist, '404.html'))
      writeFileSync(join(dist, '.nojekyll'), '')
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), spaFallback404()],
})
