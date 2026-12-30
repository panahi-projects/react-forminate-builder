import { writeFile } from 'node:fs/promises'
import { presets } from './dist/presets.js'
import { builderCss, portableModule } from './build-styles.mjs'

const css = await builderCss(presets)
await writeFile('dist/styles.css', css)
await writeFile('dist/portableStyles.js', await portableModule(css))
