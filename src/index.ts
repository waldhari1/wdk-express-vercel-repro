import express from 'express'
import { Readable } from 'stream'
import type { IncomingMessage, ServerResponse } from 'http'

const app = express()

// Basic middleware
app.use(express.json())

// Test routes
app.get('/', (req, res) => {
  res.json({ message: 'Hello from Express!', timestamp: new Date().toISOString() })
})

app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.get('/api/test', (req, res) => {
  res.json({ route: '/api/test', method: req.method })
})

// ============================================================================
// Web API to Node.js Adapter
// Required because Vercel serverless sends Web API Request objects,
// but Express expects Node.js IncomingMessage/ServerResponse
// ============================================================================

function createNodeRequest(request: Request): IncomingMessage {
  const url = new URL(request.url)
  const readable = request.body
    ? Readable.fromWeb(request.body as any)
    : Readable.from([])

  const req = Object.assign(readable, {
    method: request.method,
    url: url.pathname + url.search,
    headers: Object.fromEntries(request.headers.entries()),
    httpVersion: '1.1',
    httpVersionMajor: 1,
    httpVersionMinor: 1,
    socket: {
      remoteAddress: request.headers.get('x-forwarded-for') || '127.0.0.1',
      encrypted: url.protocol === 'https:'
    },
    connection: {
      remoteAddress: request.headers.get('x-forwarded-for') || '127.0.0.1'
    }
  }) as unknown as IncomingMessage

  return req
}

function createNodeResponse(): { res: ServerResponse; promise: Promise<Response> } {
  let statusCode = 200
  let statusMessage = 'OK'
  const headers: Record<string, string | string[]> = {}
  const chunks: Buffer[] = []
  let resolveResponse: (response: Response) => void

  const promise = new Promise<Response>((resolve) => {
    resolveResponse = resolve
  })

  const res = {
    statusCode,
    statusMessage,
    headersSent: false,
    writableEnded: false,

    setHeader(name: string, value: string | string[]) {
      headers[name.toLowerCase()] = value
      return this
    },

    getHeader(name: string) {
      return headers[name.toLowerCase()]
    },

    removeHeader(name: string) {
      delete headers[name.toLowerCase()]
      return this
    },

    writeHead(code: number, message?: string | Record<string, string>, hdrs?: Record<string, string>) {
      statusCode = code
      if (typeof message === 'string') {
        statusMessage = message
        if (hdrs) {
          Object.entries(hdrs).forEach(([k, v]) => { headers[k.toLowerCase()] = v })
        }
      } else if (message) {
        Object.entries(message).forEach(([k, v]) => { headers[k.toLowerCase()] = v })
      }
      this.headersSent = true
      return this
    },

    write(chunk: Buffer | string) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
      return true
    },

    end(chunk?: Buffer | string | (() => void), encoding?: string | (() => void), callback?: () => void) {
      if (typeof chunk === 'function') { callback = chunk; chunk = undefined }
      else if (typeof encoding === 'function') { callback = encoding; encoding = undefined }
      if (chunk) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)

      this.writableEnded = true
      const body = Buffer.concat(chunks)
      const responseHeaders = new Headers()
      Object.entries(headers).forEach(([k, v]) => {
        if (Array.isArray(v)) v.forEach(val => responseHeaders.append(k, val))
        else responseHeaders.set(k, v)
      })

      resolveResponse(new Response(body, {
        status: statusCode,
        statusText: statusMessage,
        headers: responseHeaders
      }))

      if (callback) callback()
      return this
    },

    on() { return this },
    once() { return this },
    emit() { return false },
    flushHeaders() {}
  } as unknown as ServerResponse

  return { res, promise }
}

/**
 * Universal handler for both Web API and Node.js requests
 */
async function handler(input: Request | IncomingMessage, res?: ServerResponse): Promise<Response | void> {
  if (input instanceof Request) {
    // Vercel serverless environment - convert Web API to Node.js
    const nodeReq = createNodeRequest(input)
    const { res: nodeRes, promise } = createNodeResponse()
    app(nodeReq, nodeRes)
    return promise
  }
  // Node.js environment (local dev)
  return app(input, res!)
}

export default handler
