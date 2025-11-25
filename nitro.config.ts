import { defineNitroConfig } from 'nitro/config'

export default defineNitroConfig({
  // Vercel preset for serverless deployment
  preset: 'vercel',

  // Custom entry point - Express app
  entry: './src/index.ts',

  // Node.js entry format for Vercel
  vercel: {
    entryFormat: 'node'
  },

  // WDK workflow module
  modules: ['workflow/nitro'],

  devServer: {
    watch: ['src/**']
  }
})
