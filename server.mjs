// Production static server for dist/, run by pm2. Files are loaded into memory at startup.
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'

const DIST = join(import.meta.dirname, 'dist')
const { HOST, PORT } = process.env

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
}

const files = new Map()
for (const entry of readdirSync(DIST, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = join(entry.parentPath, entry.name)
  files.set(`/${relative(DIST, path)}`, {
    type: TYPES[extname(path)] ?? 'application/octet-stream',
    body: gzipSync(readFileSync(path)),
  })
}
files.set('/', files.get('/index.html'))

const server = createServer((req, res) => {
  const path = req.url.split('?')[0]
  const file = files.get(path)
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('not found\n')
    return
  }
  res.writeHead(200, {
    'content-type': file.type,
    'content-encoding': 'gzip',
    // Vite puts a content hash in every /assets/ filename, so those never change.
    'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff',
  })
  res.end(file.body)
})

server.listen(PORT, HOST, () => console.log(`serving on http://${HOST}:${PORT}`))
