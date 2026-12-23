import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages serves the game from /doudizhu/.
  base: command === 'build' || isPreview ? '/doudizhu/' : '/',
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  test: {
    environment: 'node',
    // The Hard player thinks through whole hands, which is slow on a busy machine.
    testTimeout: 30_000,
  },
}))
