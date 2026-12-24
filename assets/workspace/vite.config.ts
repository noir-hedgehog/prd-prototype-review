import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { reviewFiles } from './review-files.ts'

export default defineConfig(({ command, mode }) => ({
  plugins: [react(), tailwindcss(), reviewFiles(command === 'serve' && mode !== 'pages')],
  server: { host: '127.0.0.1', cors: false, watch: { ignored: ['**/docs/**', '**/.review-history/**'] } },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
}))
