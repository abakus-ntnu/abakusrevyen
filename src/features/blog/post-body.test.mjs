import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server
let PostBody

before(async () => {
  server = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../', import.meta.url)) } },
  })
  ;({ PostBody } = await server.ssrLoadModule('/src/features/blog/post-body.tsx'))
})

after(async () => { await server?.close() })

function render(body) {
  return renderToStaticMarkup(createElement(PostBody, { body }))
}

test('renders Markdown text, headings and safe links', () => {
  const html = render('## Overskrift\n\nEn **viktig** tekst med [lenke](https://example.com).')
  assert.match(html, /<h2[^>]*>Overskrift<\/h2>/)
  assert.match(html, /En <strong>viktig<\/strong> tekst/)
  assert.match(html, /<a [^>]*href="https:\/\/example\.com"[^>]*>lenke<\/a>/)
})

test('does not render raw HTML or unsafe URLs', () => {
  const html = render('<script>alert(1)</script>\n\n[usikker](javascript:alert%281%29)\n\n![bilde](javascript:alert%281%29)')
  assert.doesNotMatch(html, /<script|<img|<a|javascript:/i)
  assert.match(html, /usikker/)
})
