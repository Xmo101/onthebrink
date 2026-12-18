import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const libraries = ['three', '@fontsource/anton', '@fontsource/barlow',
  '@fontsource/barlow-condensed', '@fontsource/permanent-marker']

// Keep the licenses with the game even when someone shares just the HTML.
const licenses = {
  name: 'game-notices',
  apply: 'build',
  transformIndexHtml(html) {
    const notices = libraries.map(pkg =>
      pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
    return html.replace('</body>', () =>
      '<script type="text/plain" id="third-party-notices">' + notices.join('\n\n') + '</script>\n</body>')
  },
}

export default defineConfig({
  plugins: [licenses, viteSingleFile()],
  build: { target: 'es2020' },
})
