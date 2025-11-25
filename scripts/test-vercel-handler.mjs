/**
 * Test script to simulate Vercel's serverless environment
 *
 * Run this after `pnpm build` to test how the handler behaves
 * when receiving Web API Request objects (like Vercel sends).
 *
 * Usage:
 *   pnpm build
 *   pnpm test:vercel
 */

const handler = await import('../.vercel/output/functions/__server.func/index.mjs')

console.log('Handler type:', typeof handler.default)
console.log('Handler keys:', Object.keys(handler))

// Simulate Web API Request (what Vercel serverless sends)
const request = new Request('http://localhost:3000/', {
  method: 'GET',
  headers: { 'host': 'localhost:3000' }
})

try {
  console.log('\n=== Testing Web API Request (Vercel environment) ===')
  const response = await handler.default(request)
  console.log('Response status:', response.status)
  const text = await response.text()
  console.log('Response body:', text)
  console.log('\n✅ SUCCESS - Handler works with Web API Request!')
} catch (error) {
  console.error('\n❌ ERROR:', error.message)
  console.error('Stack:', error.stack?.substring(0, 500))

  if (error.message.includes('Executing Node.js middleware')) {
    console.log('\n*** This is the known h3 bug - Express middleware not supported ***')
  }
}
