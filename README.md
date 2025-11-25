# WDK + Express + Vercel Minimum Reproduction

This is a minimum reproduction for the Express + Workflow DevKit (WDK) + Vercel integration issue.

## The Problem

When deploying an Express app with WDK's `workflow/nitro` module to Vercel:

1. **Local development works** - `pnpm dev` runs fine
2. **Vercel deployment fails** - Serverless functions receive Web API `Request` objects, but Express expects Node.js `IncomingMessage`

### Error Messages

Without the custom adapter, you'll see errors like:
- `[h3] Executing Node.js middleware is not supported in this server!`
- `TypeError: Cannot read properties of undefined (reading 'headersSent')`
- `TypeError: Cannot read properties of undefined (reading 'length')` (in `WebIncomingMessage.Headers._entries`)

## Setup

```bash
pnpm install
```

## Reproduce the Issue

### 1. Local Development (Works)

```bash
pnpm dev
# Visit http://localhost:3000 - Express responds correctly
```

### 2. Vercel Build + Test (Shows the Problem)

```bash
pnpm build
pnpm test:vercel
```

The test script simulates what Vercel does - sending a Web API `Request` object to the handler.

## Current Workaround

This repo includes a custom adapter in `src/index.ts` that converts Web API requests to Node.js format:

```typescript
async function handler(input: Request | IncomingMessage, res?: ServerResponse): Promise<Response | void> {
  if (input instanceof Request) {
    // Vercel serverless - convert Web API to Node.js
    const nodeReq = createNodeRequest(input)
    const { res: nodeRes, promise } = createNodeResponse()
    app(nodeReq, nodeRes)
    return promise
  }
  // Node.js environment (local dev)
  return app(input, res!)
}
```

## Environment

- **Nitro**: 3.0.1-alpha.1
- **Workflow (WDK)**: 4.0.1-beta.18
- **Express**: 4.18.2
- **Node.js**: 18+

## Related

- [GitHub Discussion #414](https://github.com/vercel/workflow/discussions/414)
- [Express Workbench](https://github.com/vercel/workflow/tree/main/workbench/express)
