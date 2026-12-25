import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const course = id.match(/\/data\/(\w+Subject)\.ts$/)
          if (course) return course[1]
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
        }
      }
    }
  },
  server: {
    port: 4199,
    host: '127.0.0.1',
    watch: {
      ignored: [
        '**/KTP/**',
        '**/*.doc',
        '**/*.docx',
        '**/design/**',
        '**/.git/**',
      ],
    },
  },
})
