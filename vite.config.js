import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import answersPlugin from './scripts/answers-plugin.mjs'
import puzzles from './src/data/puzzles.json'

export default defineConfig({
  base: '/',
  plugins: [react(), answersPlugin(puzzles, (p) => p.word)],
})
