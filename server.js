import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'

const publicDir = new URL('./public/', import.meta.url)
const characterDir = new URL('characters/', publicDir)
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/buchreihen.json', ['buchreihen.json', 'application/json; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/fonts/inter.woff2', ['fonts/inter.woff2', 'font/woff2']],
  ['/fonts/space-grotesk.woff2', ['fonts/space-grotesk.woff2', 'font/woff2']],
  ['/fonts/OFL.txt', ['fonts/OFL.txt', 'text/plain; charset=utf-8']],
])
const imageTypes = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif' }
const imageName = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.(jpg|jpeg|png|webp|avif)$/

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  const send = (type, body) => response.writeHead(200, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
  }).end(request.method === 'HEAD' ? undefined : body)

  try {
    const { pathname } = new URL(request.url, 'http://localhost')
    if (pathname === '/characters.json') {
      const entries = await readdir(characterDir, { withFileTypes: true })
      const images = entries.filter(entry => entry.isFile() && imageName.test(entry.name))
        .map(entry => entry.name).sort()
      const portraits = Object.fromEntries(images.map(name => [name.split('.')[0], '/characters/' + name]))
      send('application/json', JSON.stringify(portraits))
      return
    }

    const portrait = pathname.startsWith('/characters/') && pathname.slice('/characters/'.length).match(imageName)
    const file = files.get(pathname) ?? (portrait && ['characters/' + portrait[0], imageTypes[portrait[2]]])
    if (file) {
      const [relativePath, type] = file
      send(type, await readFile(new URL(relativePath, publicDir)))
      return
    }
    response.writeHead(404).end()
  } catch (error) {
    if (error.code === 'ENOENT') {
      response.writeHead(404).end()
      return
    }
    console.error(error)
    response.writeHead(500).end()
  }
})

const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 3000)
server.listen(port, host, () => {
  console.log(`Wer ist es? läuft auf http://${host}:${server.address().port}`)
})
