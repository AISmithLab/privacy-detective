import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  root: 'src',
  publicDir: resolve(__dirname, 'public'),
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  test: {
    root: resolve(__dirname),
    globals: true,
    environment: 'jsdom',
  },
})
