// One-off: renders public/icon*.svg to PNG.
// Run: node scripts/gen-icons.mjs
//
// It uses `sharp` when it is installed (fast, exact). When `sharp` is not present it
// falls back to headless Chrome, so the command needs no extra dependency.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = [
  ['public/icon.svg', 'public/pwa-192.png', 192],
  ['public/icon.svg', 'public/pwa-512.png', 512],
  ['public/icon.svg', 'public/apple-touch-icon.png', 180],
  ['public/icon-maskable.svg', 'public/pwa-maskable-512.png', 512],
]

/** @returns {Promise<boolean>} true when sharp rendered every icon. */
async function renderWithSharp() {
  let sharp
  try {
    sharp = (await import('sharp')).default
  } catch {
    return false
  }
  for (const [src, dst, size] of out) {
    await sharp(src, { density: 384 }).resize(size, size).png().toFile(dst)
    console.log('wrote', dst, `(${size}px, sharp)`)
  }
  return true
}

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)

function findChrome() {
  return CHROME_CANDIDATES.find((p) => existsSync(p))
}

// Headless Chrome renders an <svg> element at an exact pixel size, so the PNG stays
// vector-crisp. The SVG is inlined in a margin-free page: window size == icon size.
function renderWithChrome(chrome) {
  const dir = mkdtempSync(join(tmpdir(), 'gen-icons-'))
  try {
    for (const [src, dst, size] of out) {
      const svg = readFileSync(src, 'utf8')
        .replace(/^<\?xml[^>]*\?>\s*/, '')
        .replace(/\swidth="\d+"\s+height="\d+"/, ` width="${size}" height="${size}"`)
      const page = [
        '<!doctype html><meta charset="utf-8">',
        '<style>html,body{margin:0;padding:0;background:#0D0D0D}svg{display:block}',
        '@media (prefers-color-scheme:dark){html,body{background:#0D0D0D}}</style>',
        svg,
      ].join('')
      const html = join(dir, `${size}-${dst.replace(/\W+/g, '-')}.html`)
      writeFileSync(html, page)
      execFileSync(
        chrome,
        [
          '--headless=new',
          '--disable-gpu',
          '--hide-scrollbars',
          '--no-first-run',
          '--no-default-browser-check',
          '--force-device-scale-factor=1',
          `--window-size=${size},${size}`,
          `--screenshot=${dst}`,
          `file://${html}`,
        ],
        { stdio: 'ignore' },
      )
      console.log('wrote', dst, `(${size}px, chrome)`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

if (!(await renderWithSharp())) {
  const chrome = findChrome()
  if (!chrome) {
    console.error('No renderer found: install `sharp` (npm i -D sharp) or set CHROME_BIN.')
    process.exit(1)
  }
  renderWithChrome(chrome)
}
