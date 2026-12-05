import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves from https://<user>.github.io/<repo>/
// Override with VITE_BASE=/ for custom domains or Cloudflare Pages.
const base = process.env.VITE_BASE ?? '/allmyfriendsarebusy/'

export default defineConfig({
  base,
  plugins: [react()],
})
