import { describe, expect, it } from 'vitest'
import { createDefaultProject, parseProjectDoc, projectDocSchema } from './schema'
import type { RefImage } from './types'

describe('schema', () => {
  it('default project is valid with one artboard "Plan A"', () => {
    const d = createDefaultProject()
    expect(d.schemaVersion).toBe(3)
    expect(d.artboards).toHaveLength(1)
    expect(d.artboards[0]).toMatchObject({ name: 'Plan A', xCm: 0, yCm: 0, ceilingHeightCm: 250 })
    expect(projectDocSchema.safeParse(d).success).toBe(true)
  })

  it('rejects a wrong schemaVersion', () => {
    const r = parseProjectDoc({ ...createDefaultProject(), schemaVersion: 2 })
    expect(r.ok).toBe(false)
  })

  it('rejects a doc with no artboard', () => {
    expect(parseProjectDoc({ ...createDefaultProject(), artboards: [] }).ok).toBe(false)
  })

  it('rejects a bad opening kind and a non-finite vertex', () => {
    const d = createDefaultProject()
    d.artboards[0].openings.push({ id: 'o', kind: 'gate' as never, xCm: 0, yCm: 0, angleDeg: 0, widthCm: 90 })
    expect(parseProjectDoc(d).ok).toBe(false)
    const e = createDefaultProject()
    e.artboards[0].rooms.push({ id: 'r', name: 'R', vertices: [{ x: NaN, y: 0 }] })
    expect(parseProjectDoc(e).ok).toBe(false)
  })

  it('accepts full content', () => {
    const d = createDefaultProject()
    d.artboards[0].rooms.push({ id: 'r', name: 'Room', vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], fill: '#fff' })
    d.artboards[0].openings.push({ id: 'o', kind: 'door', xCm: 50, yCm: 0, angleDeg: 0, widthCm: 90, hinge: 'left', swing: 'in' })
    d.artboards[0].furniture.push({ id: 'f', name: 'Bed', shape: 'rect', xCm: 10, yCm: 10, widthCm: 160, depthCm: 200, rotationDeg: 0, color: '#abc' })
    expect(parseProjectDoc(d).ok).toBe(true)
  })

  it('keeps presetId on furniture and refuses an empty one', () => {
    const d = createDefaultProject()
    d.artboards[0].furniture.push({ id: 'f', name: 'Renamed', shape: 'rect', xCm: 10, yCm: 10, widthCm: 160, depthCm: 200, rotationDeg: 0, color: '#abc', presetId: 'bed' })
    const r = parseProjectDoc(d)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.artboards[0].furniture[0].presetId).toBe('bed')
    d.artboards[0].furniture[0].presetId = ''
    expect(parseProjectDoc(d).ok).toBe(false)
  })

  it('accepts 4 corner radii on furniture and refuses bad ones', () => {
    const d = createDefaultProject()
    d.artboards[0].furniture.push({
      id: 'f', name: 'Sofa', shape: 'rect', xCm: 10, yCm: 10, widthCm: 160, depthCm: 200,
      rotationDeg: 0, color: '#abc', cornerRadiiCm: [2, 4, 6, 8],
    })
    const ok = parseProjectDoc(d)
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.doc.artboards[0].furniture[0].cornerRadiiCm).toEqual([2, 4, 6, 8])

    const bad = (radii: unknown) => {
      const doc = createDefaultProject()
      doc.artboards[0].furniture.push({
        id: 'f', name: 'Sofa', shape: 'rect', xCm: 10, yCm: 10, widthCm: 160, depthCm: 200,
        rotationDeg: 0, color: '#abc', cornerRadiiCm: radii as [number, number, number, number],
      })
      return parseProjectDoc(doc).ok
    }
    expect(bad([1, 2, 3])).toBe(false) // needs exactly 4
    expect(bad([1, 2, 3, -4])).toBe(false) // no negative radius
    expect(bad([1, 2, 3, 'x'])).toBe(false)
    // The old single radius keeps working (projects saved before the per-corner field).
    const legacy = createDefaultProject()
    legacy.artboards[0].furniture.push({
      id: 'f', name: 'Sofa', shape: 'rect', xCm: 10, yCm: 10, widthCm: 160, depthCm: 200,
      rotationDeg: 0, color: '#abc', cornerRadiusCm: 12,
    })
    expect(parseProjectDoc(legacy).ok).toBe(true)
  })

  it('returns an error message, never throws', () => {
    const r = parseProjectDoc(null)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.length).toBeGreaterThan(0)
  })

  it('defaults precisionCm to 1 and leaves widthCm/heightCm unset', () => {
    const d = createDefaultProject()
    expect(d.artboards[0].precisionCm).toBe(1)
    expect(d.artboards[0].widthCm).toBeUndefined()
    expect(d.artboards[0].heightCm).toBeUndefined()
    const legacy = { ...d, artboards: [{ ...d.artboards[0], precisionCm: undefined }] }
    const r = parseProjectDoc(legacy)
    expect(r.ok && r.doc.artboards[0].precisionCm).toBe(1)
  })

  it('accepts precision 0.1, 0.5, 1 and rejects others', () => {
    const d = createDefaultProject()
    for (const p of [0.1, 0.5, 1]) {
      expect(parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], precisionCm: p }] }).ok).toBe(true)
    }
    expect(parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], precisionCm: 2 }] }).ok).toBe(false)
  })

  it('accepts manual widthCm/heightCm and rejects non-positive ones', () => {
    const d = createDefaultProject()
    const ok = parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], widthCm: 900, heightCm: 700 }] })
    expect(ok.ok && ok.doc.artboards[0]).toMatchObject({ widthCm: 900, heightCm: 700 })
    expect(parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], widthCm: 0 }] }).ok).toBe(false)
  })

  it('accepts the door and window variants and an omitted one', () => {
    const d = createDefaultProject()
    const withVariant = (variant?: string) => {
      const o = { id: 'o', kind: 'door', xCm: 0, yCm: 0, angleDeg: 0, widthCm: 90, ...(variant ? { variant } : {}) }
      return parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], openings: [o] }] })
    }
    for (const variant of ['standard', 'pocket', 'bypass', 'bypass-glass', 'french', 'french-glass', 'sliding', 'casement', 'double-casement']) {
      const r = withVariant(variant)
      expect(r.ok && r.doc.artboards[0].openings[0].variant).toBe(variant)
    }
    // No variant at all is valid: a door without a variant is a standard door.
    const none = withVariant()
    expect(none.ok).toBe(true)
    expect(none.ok && none.doc.artboards[0].openings[0].variant).toBeUndefined()
  })

  it('accepts the casement window variants on a window opening', () => {
    const d = createDefaultProject()
    const withWindow = (variant: string) => {
      const o = { id: 'o', kind: 'window', xCm: 0, yCm: 0, angleDeg: 0, widthCm: 90, hinge: 'left', swing: 'out', variant }
      return parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], openings: [o] }] })
    }
    for (const variant of ['casement', 'double-casement']) {
      const r = withWindow(variant)
      expect(r.ok && r.doc.artboards[0].openings[0]).toMatchObject({ kind: 'window', variant })
    }
    expect(withWindow('casement-swing').ok).toBe(false)
  })

  it('parses an optional opening colour', () => {
    const d = createDefaultProject()
    const parse = (extra: object) =>
      parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], openings: [{ id: 'o', kind: 'window', xCm: 0, yCm: 0, angleDeg: 0, widthCm: 90, ...extra }] }] })
    const withColor = parse({ color: '#336699' })
    expect(withColor.ok && withColor.doc.artboards[0].openings[0].color).toBe('#336699')
    const without = parse({})
    expect(without.ok).toBe(true)
    expect(without.ok && without.doc.artboards[0].openings[0].color).toBeUndefined()
  })

  it('rejects an unknown opening variant', () => {
    const d = createDefaultProject()
    const o = { id: 'o', kind: 'door', xCm: 0, yCm: 0, angleDeg: 0, widthCm: 90, variant: 'pocket-sliding' }
    const r = parseProjectDoc({ ...d, artboards: [{ ...d.artboards[0], openings: [o] }] })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('variant')
  })
})

describe('wallThicknessCm', () => {
  const withThickness = (v: unknown) => {
    const d = createDefaultProject()
    return { ...d, artboards: [{ ...d.artboards[0], wallThicknessCm: v }] }
  }
  it('is optional, so older files stay valid', () => {
    const d = createDefaultProject()
    const { wallThicknessCm: _w, ...rest } = d.artboards[0]
    expect(parseProjectDoc({ ...d, artboards: [rest] }).ok).toBe(true)
  })
  it('accepts 0 to 50 and rejects values outside', () => {
    expect(parseProjectDoc(withThickness(0)).ok).toBe(true)
    expect(parseProjectDoc(withThickness(50)).ok).toBe(true)
    expect(parseProjectDoc(withThickness(-1)).ok).toBe(false)
    expect(parseProjectDoc(withThickness(51)).ok).toBe(false)
  })
  it('new artboards default to 10 cm', () => {
    expect(createDefaultProject().artboards[0].wallThicknessCm).toBe(10)
  })
})

describe('Room.wallKinds', () => {
  const withKinds = (wallKinds: unknown) => {
    const d = createDefaultProject()
    d.artboards[0].rooms.push({
      id: 'r', name: 'Room',
      vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }],
      wallKinds: wallKinds as Record<string, 'wall'>,
    })
    return parseProjectDoc(d)
  }

  it("accepts 'fence' and 'wall' on any edge", () => {
    const r = withKinds({ '0': 'fence', '2': 'wall' })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.artboards[0].rooms[0].wallKinds).toEqual({ '0': 'fence', '2': 'wall' })
  })

  it('is optional, so a room without kinds stays valid', () => {
    const d = createDefaultProject()
    d.artboards[0].rooms.push({ id: 'r', name: 'Room', vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] })
    const r = parseProjectDoc(d)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.artboards[0].rooms[0].wallKinds).toBeUndefined()
  })

  it('rejects an unknown kind', () => {
    for (const bad of ['parapet', 'FENCE', '', 1, null]) {
      const r = withKinds({ '0': bad })
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error).toContain('wallKinds')
    }
  })

  it('requires a JSON object of edges, not an array or a string', () => {
    expect(withKinds(['fence']).ok).toBe(false)
    expect(withKinds('fence').ok).toBe(false)
  })
})

describe('FurnitureItem.elevationCm', () => {
  const withElevation = (elevationCm: unknown) => {
    const d = createDefaultProject()
    d.artboards[0].furniture.push({
      id: 'f1',
      name: 'Wall Cabinet',
      shape: 'rect',
      xCm: 50,
      yCm: 50,
      widthCm: 80,
      depthCm: 35,
      rotationDeg: 0,
      color: '#4b5563',
      elevationCm: elevationCm as number,
    })
    return parseProjectDoc(d)
  }

  it('accepts 0, positive values up to 1000, and omitted elevationCm', () => {
    expect(withElevation(undefined).ok).toBe(true)
    expect(withElevation(0).ok).toBe(true)
    const r = withElevation(140)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.artboards[0].furniture[0].elevationCm).toBe(140)
    expect(withElevation(1000).ok).toBe(true)
  })

  it('rejects negative, > 1000, and non-finite elevationCm', () => {
    expect(withElevation(-1).ok).toBe(false)
    expect(withElevation(1001).ok).toBe(false)
    expect(withElevation(Number.NaN).ok).toBe(false)
    expect(withElevation(Number.POSITIVE_INFINITY).ok).toBe(false)
  })
})

describe('customColors', () => {
  it('keeps the project palette after parse', () => {
    const r = parseProjectDoc({ ...createDefaultProject(), customColors: ['#123456', '#abcdef'] })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.customColors).toEqual(['#123456', '#abcdef'])
  })

  it('rejects a colour that is not #rrggbb', () => {
    expect(parseProjectDoc({ ...createDefaultProject(), customColors: ['#12345'] }).ok).toBe(false)
    expect(parseProjectDoc({ ...createDefaultProject(), customColors: ['red'] }).ok).toBe(false)
    expect(parseProjectDoc({ ...createDefaultProject(), customColors: ['#123456', 7] }).ok).toBe(false)
  })

  it('parses a doc without the field', () => {
    const r = parseProjectDoc(createDefaultProject())
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.customColors).toBeUndefined()
  })
})

describe('pages', () => {
  const refImage = (pageId?: string): RefImage => ({
    id: 'img1',
    name: 'scan.png',
    src: 'data:image/png;base64,AA==',
    naturalWidth: 100,
    naturalHeight: 50,
    xCm: 0,
    yCm: 0,
    cmPerPx: 1,
    rotationDeg: 0,
    opacity: 1,
    visible: true,
    locked: false,
    ...(pageId === undefined ? {} : { pageId }),
  })

  it('the default project has one page, and its artboard is on it', () => {
    const d = createDefaultProject()
    expect(d.pages).toHaveLength(1)
    expect(d.pages![0].name).toBe('Page 1')
    expect(d.artboards[0].pageId).toBe(d.pages![0].id)
  })

  it('keeps pages and pageId through a parse', () => {
    const d = createDefaultProject()
    d.pages = [{ id: 'p1', name: 'Ground floor' }, { id: 'p2', name: 'Loft' }]
    d.artboards[0].pageId = 'p2'
    d.refImages.push(refImage('p1'))
    // A file comes back as text: the round trip must not lose the new fields.
    const r = parseProjectDoc(JSON.parse(JSON.stringify(d)) as unknown)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.doc.pages).toEqual([{ id: 'p1', name: 'Ground floor' }, { id: 'p2', name: 'Loft' }])
      expect(r.doc.artboards[0].pageId).toBe('p2')
      expect(r.doc.refImages[0].pageId).toBe('p1')
    }
  })

  it('an old document without pages gets one page that holds everything', () => {
    const d = createDefaultProject()
    delete d.pages
    delete d.artboards[0].pageId
    d.refImages.push(refImage())
    const r = parseProjectDoc(d)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.doc.pages).toHaveLength(1)
      expect(r.doc.pages![0].name).toBe('Page 1')
      expect(r.doc.artboards[0].pageId).toBe(r.doc.pages![0].id)
      expect(r.doc.refImages[0].pageId).toBe(r.doc.pages![0].id)
    }
  })

  it('puts an item whose page is gone on the first page', () => {
    const d = createDefaultProject()
    d.pages = [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }]
    d.artboards[0].pageId = 'p2'
    d.artboards.push({ ...d.artboards[0], id: 'ab2', pageId: 'deleted-page' })
    const r = parseProjectDoc(d)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.artboards.map((a) => a.pageId)).toEqual(['p2', 'p1'])
  })

  it('rejects a page without an id or with an empty id, and a pages value that is not an array', () => {
    const withPages = (pages: unknown) => parseProjectDoc({ ...createDefaultProject(), pages })
    expect(withPages([{ id: 'p1', name: 'Page 1' }]).ok).toBe(true)
    expect(withPages([{ name: 'No id' }]).ok).toBe(false)
    expect(withPages([{ id: '', name: 'Empty id' }]).ok).toBe(false)
    expect(withPages([{ id: 'p1' }]).ok).toBe(false)
    expect(withPages('p1').ok).toBe(false)
  })

  it('keeps a known pageId and moves an unknown or empty one to the first page', () => {
    const d = createDefaultProject()
    d.pages = [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }]
    d.refImages.push(refImage('p1'))
    const known = parseProjectDoc(d)
    expect(known.ok && known.doc.refImages[0].pageId).toBe('p1')
    // 'gone' is not a page, and '' is not an id: both fall back to the first page.
    for (const pageId of ['gone', '']) {
      d.refImages[0].pageId = pageId
      d.artboards[0].pageId = pageId
      const r = parseProjectDoc(d)
      expect(r.ok).toBe(true)
      if (r.ok) {
        expect(r.doc.refImages[0].pageId).toBe('p1')
        expect(r.doc.artboards[0].pageId).toBe('p1')
      }
    }
  })
})
