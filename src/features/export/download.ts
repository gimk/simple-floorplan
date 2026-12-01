// Browser download of one artboard: SVG file straight from the renderer, PNG through a canvas.
// Also the multi-artboard export (current page or every page), one file per artboard.
// React-free; the DOM work is kept here so the renderer stays pure and testable in Node.
import type { Artboard, ProjectDoc } from '../../model/types'
import { renderArtboardSvg, slugFilename } from './artboardSvg'
import type { ExportOptions } from './artboardSvg'
import { planExports } from './exportOrder'
import type { ExportScope } from './exportOrder'
import { CANVAS_PAPER } from '../../shell/canvasTokens'

/** Page background of the exported picture (kept in step with the renderer). */
const BG = CANVAS_PAPER

/** PNG scale factor: 2x the SVG pixel size, so the picture stays sharp on paper and on screen. */
const PNG_SCALE = 2

/** Font faces the exported picture uses; loaded before the canvas draw so the PNG never falls back. */
const EXPORT_FONT_FACES = ['600 13px "Archivo Variable"', '400 11px "IBM Plex Mono"', '500 11px "IBM Plex Mono"']

async function loadExportFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return
  try {
    await Promise.all(EXPORT_FONT_FACES.map((face) => document.fonts.load(face)))
    await document.fonts.ready
  } catch {
    // A missing font only changes the look; the PNG is still built.
  }
}

const svgBlob = (svg: string): Blob => new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })

/** Click a temporary <a download> link, then drop the object URL. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.rel = 'noopener'
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    // Revoking at once is safe: the download starts from the click, and the browser keeps the data.
    URL.revokeObjectURL(url)
  }
}

/** Download the artboard as a standalone SVG file named after it. */
export function downloadArtboardSvg(artboard: Artboard, opts?: ExportOptions): void {
  const { svg } = renderArtboardSvg(artboard, opts)
  saveBlob(svgBlob(svg), slugFilename(artboard.name || opts?.projectTitle || '', 'svg'))
}

/**
 * Rasterize the artboard to a PNG blob: the SVG is drawn on a 2x canvas filled with the page
 * background, then written with `canvas.toBlob`. Used by the PNG download and the PNG copy.
 */
export async function renderArtboardPngBlob(artboard: Artboard, opts?: ExportOptions): Promise<Blob> {
  const { svg, widthPx, heightPx } = renderArtboardSvg(artboard, opts)
  const url = URL.createObjectURL(svgBlob(svg))
  try {
    await loadExportFonts()
    const img = new Image()
    img.decoding = 'sync'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('The SVG picture could not be loaded'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(widthPx * PNG_SCALE))
    canvas.height = Math.max(1, Math.round(heightPx * PNG_SCALE))
    const g = canvas.getContext('2d')
    if (!g) throw new Error('The 2D canvas context is not available')
    g.fillStyle = BG
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('The PNG could not be built')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Download the artboard as a PNG named after it. Resolves when the download has started. */
export async function downloadArtboardPng(artboard: Artboard, opts?: ExportOptions): Promise<void> {
  const blob = await renderArtboardPngBlob(artboard, opts)
  saveBlob(blob, slugFilename(artboard.name || opts?.projectTitle || '', 'png'))
}

/**
 * Download every artboard of `scope` as SVG files: the active page (the default) or every page, in
 * page order then artboard order. Returns the number of files written.
 */
export function downloadArtboardsSvg(
  doc: ProjectDoc,
  scope: ExportScope = 'page',
  opts?: ExportOptions,
  activePageId?: string | null,
): number {
  const plan = planExports(doc, scope, 'svg', activePageId)
  for (const entry of plan) saveBlob(svgBlob(renderArtboardSvg(entry.artboard, opts).svg), entry.filename)
  return plan.length
}

/**
 * Download every artboard of `scope` as PNG files: the active page (the default) or every page, in
 * page order then artboard order. One file at a time, so the browser keeps the order.
 * Returns the number of files written.
 */
export async function downloadArtboardsPng(
  doc: ProjectDoc,
  scope: ExportScope = 'page',
  opts?: ExportOptions,
  activePageId?: string | null,
): Promise<number> {
  const plan = planExports(doc, scope, 'png', activePageId)
  for (const entry of plan) saveBlob(await renderArtboardPngBlob(entry.artboard, opts), entry.filename)
  return plan.length
}

/**
 * Copy the artboard to the clipboard as a PNG picture. The ClipboardItem gets the rasterization
 * promise itself, so the clipboard write stays inside the user gesture while the canvas works.
 */
export async function copyArtboardPng(artboard: Artboard, opts?: ExportOptions): Promise<void> {
  const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard
  if (typeof ClipboardItem === 'undefined' || !clipboard?.write) {
    throw new Error('Image clipboard is not supported in this browser')
  }
  await clipboard.write([new ClipboardItem({ 'image/png': renderArtboardPngBlob(artboard, opts) })])
}

/**
 * True for Shift+Cmd+C (Mac) and Ctrl+Shift+C (other platforms): copy the artboard as a PNG.
 * Alt/Option+Cmd+C is Copy properties now, so the Alt check stays strict.
 */
export function isCopyPngShortcut(e: {
  key: string
  code?: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}): boolean {
  return (
    (e.metaKey || e.ctrlKey) &&
    e.shiftKey &&
    !e.altKey &&
    (e.key.toLowerCase() === 'c' || e.code === 'KeyC')
  )
}
