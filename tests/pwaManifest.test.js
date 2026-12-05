// PWA manifest: permanent app id, one theme colour, real maskable icons.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const config = readFileSync('vite.config.js', 'utf8')
const html = readFileSync('index.html', 'utf8')

test('the installed app keeps a permanent id', () => {
  assert.match(config, /id: '\/',/)
  assert.match(config, /start_url: '\/',/)
})

test('manifest and page use the same theme colour', () => {
  const manifestColour = config.match(/theme_color: '(#[0-9a-f]{6})'/i)?.[1]
  const metaColour = html.match(/<meta name="theme-color" content="(#[0-9a-f]{6})"/i)?.[1]
  assert.ok(manifestColour && metaColour)
  assert.equal(manifestColour.toLowerCase(), metaColour.toLowerCase())
})

test('maskable icons are separate files that exist; no "any maskable" mix', () => {
  for (const size of [192, 512]) {
    assert.match(config, new RegExp(`src: 'icon-maskable-${size}\\.png'`))
    assert.ok(existsSync(`public/icon-maskable-${size}.png`))
  }
  assert.ok(!config.includes("'any maskable'"))
})

test('every manifest icon and included asset exists in public/', () => {
  for (const [, file] of config.matchAll(/src: '([^']+\.png)'/g)) assert.ok(existsSync(`public/${file}`), file)
  const included = config.match(/includeAssets: \[([^\]]*)\]/)?.[1] || ''
  for (const [, file] of included.matchAll(/'([^']+)'/g)) assert.ok(existsSync(`public/${file}`), file)
})
