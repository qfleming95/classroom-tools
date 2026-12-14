import { createReadStream, existsSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

const ufliRoot = new URL('../ufli/', import.meta.url)
const hasUfli = ['local/book.js', 'local/ready.js'].every(file => existsSync(new URL(file, ufliRoot)))

// Only serve the lesson reader and its media during local development.
function ufliReader(): Plugin {
  return {
    name: 'ufli-reader',
    apply: 'serve',
    configureServer(server) {
      if (!hasUfli) return
      server.middlewares.use('/literacy-flashcards/ufli/', (req, res, next) => {
        const path = req.url?.split('?')[0] || '/'
        const file = path === '/' ? 'index.html' : path.slice(1)
        if (!/^(?:index\.html|app\.js|local\/(?:(?:book|ready|corrections)\.js|(?:scans\/\d+|[A-J]-\d+)\.jpg))$/.test(file)) {
          next()
          return
        }
        const stream = createReadStream(new URL(file, ufliRoot))
        res.setHeader('Content-Type', file.endsWith('.jpg') ? 'image/jpeg'
          : file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8')
        stream.on('error', next).pipe(res)
      })
    },
  }
}

const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1]
export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/literacy-flashcards/' :
    (process.env.BASE_URL ?? (process.env.GITHUB_ACTIONS && repoName ? `/${repoName}/literacy-flashcards/` : '/')),
  plugins: [svelte(), ufliReader()],
  define: { 'import.meta.env.VITE_HAS_UFLI': JSON.stringify(String(command === 'serve' && hasUfli)) },
  server: { port: 5195, strictPort: true },
}))
