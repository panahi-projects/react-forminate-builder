import { themeCss } from './build-themes.mjs'
import { defineConfig } from 'vite'
import { presets } from './src/presets.js'

export default defineConfig({
  plugins: [{
    name: 'demo-design-systems',
    resolveId(id) { if (id === 'virtual:demo-themes.css') return '\0' + id },
    async load(id) {
      if (id !== '\0virtual:demo-themes.css') return
      return themeCss(presets)
    },
  }],
  build: { rolldownOptions: { input: ['index.html', 'compact.html'] } },
})
