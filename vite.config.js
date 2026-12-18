import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function findPhpCgi() {
  const localAppData = process.env.LOCALAPPDATA || ''
  const wingetRoot = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages')
  try {
    if (fs.existsSync(wingetRoot)) {
      const dirs = fs.readdirSync(wingetRoot)
      for (const dir of dirs) {
        if (!dir.startsWith('PHP.PHP.')) continue
        const candidate = path.join(wingetRoot, dir, 'php-cgi.exe')
        if (fs.existsSync(candidate)) {
          const extDir = path.join(wingetRoot, dir, 'ext')
          return {
            bin: candidate,
            extDir: fs.existsSync(extDir) ? extDir : null,
          }
        }
      }
    }
  } catch {
    // Fall back to php-cgi on PATH
  }
  return { bin: 'php-cgi', extDir: null }
}

function localPhpApiPlugin() {
  const { bin, extDir } = findPhpCgi()
  const caBundle = 'C:\\Program Files\\Git\\mingw64\\etc\\ssl\\certs\\ca-bundle.crt'
  const hasCaBundle = fs.existsSync(caBundle)
  const allowedEndpoints = new Set(['/api/send-quotation.php', '/api/send-contact.php'])

  return {
    name: 'local-php-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0]
        if (!allowedEndpoints.has(reqPath)) {
          return next()
        }

        const scriptFile = path.resolve(process.cwd(), 'public', reqPath.slice(1))
        if (!fs.existsSync(scriptFile)) {
          return next()
        }

        const chunks = []
        req.on('data', (chunk) => chunks.push(chunk))
        req.on('end', () => {
          const body = Buffer.concat(chunks)
          const args = []
          if (extDir) {
            args.push('-d', `extension_dir=${extDir}`)
          }
          args.push('-d', 'extension=openssl')
          if (hasCaBundle) {
            args.push('-d', `openssl.cafile=${caBundle}`)
          }

          const env = {
            ...process.env,
            REDIRECT_STATUS: '200',
            REQUEST_METHOD: req.method || 'GET',
            SCRIPT_FILENAME: scriptFile,
            SCRIPT_NAME: reqPath,
            CONTENT_TYPE: req.headers['content-type'] || 'application/json',
            CONTENT_LENGTH: String(body.length),
            SERVER_NAME: 'localhost',
            SERVER_PORT: '5173',
          }

          const child = spawn(bin, args, { env })
          const outChunks = []
          const errChunks = []

          child.stdout.on('data', (d) => outChunks.push(d))
          child.stderr.on('data', (d) => errChunks.push(d))

          child.on('error', (err) => {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=UTF-8')
            res.end(JSON.stringify({ ok: false, error: `Local PHP failed: ${err.message}` }))
          })

          child.on('close', () => {
            const raw = Buffer.concat(outChunks).toString('utf8')
            let sepIdx = raw.indexOf('\r\n\r\n')
            let sepLen = 4
            if (sepIdx === -1) {
              sepIdx = raw.indexOf('\n\n')
              sepLen = 2
            }

            if (sepIdx === -1) {
              const errText = Buffer.concat(errChunks).toString('utf8').trim()
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json; charset=UTF-8')
              res.end(JSON.stringify({ ok: false, error: errText || raw || 'Invalid PHP CGI response' }))
              return
            }

            const headerBlock = raw.slice(0, sepIdx)
            const responseBody = raw.slice(sepIdx + sepLen)
            let statusCode = 200
            let contentType = 'application/json; charset=UTF-8'

            for (const line of headerBlock.split(/\r?\n/)) {
              const colon = line.indexOf(':')
              if (colon === -1) continue
              const key = line.slice(0, colon).trim().toLowerCase()
              const val = line.slice(colon + 1).trim()
              if (key === 'status') {
                const parsed = parseInt(val, 10)
                if (!Number.isNaN(parsed)) statusCode = parsed
              } else if (key === 'content-type') {
                contentType = val
              }
            }

            res.statusCode = statusCode
            res.setHeader('Content-Type', contentType)
            res.end(responseBody)
          })

          if (body.length > 0) {
            child.stdin.write(body)
          }
          child.stdin.end()
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    localPhpApiPlugin(),
  ],
})
