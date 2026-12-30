import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { compile } from 'tailwindcss'
import { defineConfig } from 'vite'
import { presets } from './src/presets.js'

const resolve = createRequire(import.meta.url).resolve
const read = (name: string) => readFileSync(resolve(name), 'utf8')

export default defineConfig({
  plugins: [{
    name: 'demo-design-systems',
    resolveId(id) { if (id === 'virtual:demo-themes.css') return '\0' + id },
    async load(id) {
      if (id !== '\0virtual:demo-themes.css') return
      const classes = Object.values(presets['Tailwind CSS'].classNames!).join(' ').split(' ')
      const compiler = await compile(read('tailwindcss/theme.css') + '\n@tailwind utilities;')
      const bootstrap = read('bootstrap/dist/css/bootstrap.min.css').replace(/@charset [^;]+;|\/\*# sourceMappingURL=.*?\*\//g, '')
      const scoped = (name: string, css: string) =>
        `@scope (.fb-renderer:has(.${name})) { ${css.replaceAll(':root', ':scope')} }`
      return scoped('fb-bootstrap', bootstrap) + scoped('fb-tailwind', compiler.build(classes))
    },
  }],
  build: { rolldownOptions: { input: ['index.html', 'compact.html'] } },
})
