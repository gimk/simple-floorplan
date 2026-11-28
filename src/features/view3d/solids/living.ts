// 3D shapes of living-room and decoration models: ottoman, recliner, chaise longue, upright piano,
// grand piano, fireplace, flat TV on a stand, column radiator and potted plant.
import { box, cyl, rbox, span, clamp, shade, type Ctx, type Radii, type Shades } from '../furnitureSolids'

/** Upholstered pouf: rounded body on 4 small feet, with a slightly lighter top cushion. */
function ottoman(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const footH = clamp(H * 0.08, 3, 6)
  const foot = clamp(Math.min(W, D) * 0.1, 3, 6)
  const r = Math.min(W, D) * 0.2
  const bodyTop = H * 0.82
  const cushionY0 = bodyTop - H * 0.04
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - foot / 2 - 1), 0, sz * (D / 2 - foot / 2 - 1), foot, footH, foot, s.deep)
  }
  rbox(c, 0, footH, 0, W - 2, bodyTop - footH, D - 2, s.base, [r, r, r, r])
  rbox(c, 0, cushionY0, 0, W - 6, H * 0.96 - cushionY0, D - 6, s.light, [r, r, r, r])
}

/** Armchair with the footrest out: seat, tall back with a thicker top roll, 2 arms, hanging footrest pad. */
function recliner(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const legH = H * 0.09
  const aw = clamp(W * 0.12, 12, 20) // arm width
  const bt = Math.min(24, D * 0.24) // back thickness
  const seatY = H * 0.42
  const padD = Math.min(D * 0.26, 30) // footrest depth
  const padFrontZ = -D / 2 + padD
  const seatFrontZ = padFrontZ + D * 0.1
  const seatBackZ = D / 2 - bt
  const leg = clamp(Math.min(W, D) * 0.06, 3, 6)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - leg / 2 - 1), 0, sz * (D / 2 - leg / 2 - 1), leg, legH, leg, s.deep)
  }
  // Seat block, its cushion, and the tall back.
  span(c, -W / 2 + aw, W / 2 - aw, legH, seatY, seatFrontZ, seatBackZ, s.dark)
  span(c, -W / 2 + aw + 1, W / 2 - aw - 1, seatY, seatY + H * 0.1, seatFrontZ + 1, seatBackZ - 1, s.light)
  const rollH = H * 0.16, rollT = Math.min(bt + 6, D * 0.34)
  box(c, 0, legH, D / 2 - bt / 2, W, H - rollH - legH, bt, s.base)
  box(c, 0, H - rollH, D / 2 - rollT / 2, W - 2 * aw, rollH, rollT, s.base)
  // Arms, from the front of the seat to the back.
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - aw / 2), legH, (seatFrontZ + seatBackZ) / 2, aw, H * 0.62 - legH, seatBackZ - seatFrontZ, s.base)
  }
  // Footrest pad, lower than the seat, linked to it by a thin bar.
  const padT = clamp(H * 0.07, 4, 9), padTop = seatY * 0.66
  rbox(c, 0, padTop - padT, -D / 2 + padD / 2, W - 2 * aw, padT, padD, s.light, [3, 3, 3, 3])
  const barH = clamp(H * 0.04, 2, 5)
  box(c, 0, padTop - barH, (padFrontZ + seatFrontZ) / 2, clamp(W * 0.3, 12, 30), barH, seatFrontZ - padFrontZ, s.metal)
}

/** Long seat along z: platform on 4 feet, long cushion, one arm on the -x side, tall back at the +z end. */
function chaiseLongue(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const footH = clamp(H * 0.06, 3, 6)
  const backD = D * 0.3
  const seatBackZ = D / 2 - backD
  const armW = clamp(W * 0.16, 10, 22)
  const baseTop = H * 0.35
  const frontZ = -D / 2 + 1
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - 3), 0, sz < 0 ? frontZ + 4 : seatBackZ - 4, 5, footH, 5, s.deep)
  }
  span(c, -W / 2 + armW, W / 2, footH, baseTop, frontZ, seatBackZ, s.base)
  span(c, -W / 2, -W / 2 + armW, footH, H * 0.5, frontZ, seatBackZ, s.base)
  // Long cushion between the arm and the right edge.
  const cx0 = -W / 2 + armW + 1, cx1 = W / 2 - 1
  const cusH = H * 0.14, cusTop = baseTop + cusH
  rbox(c, (cx0 + cx1) / 2, baseTop, (frontZ + 1 + seatBackZ - 1) / 2, cx1 - cx0, cusH, seatBackZ - 1 - (frontZ + 1), s.light, [3, 3, 3, 3])
  // Raised back block at the +z end, and its back cushion.
  span(c, -W / 2, W / 2, 0, H, seatBackZ, D / 2, s.base)
  const bcT = Math.min(12, backD * 0.4), bcH = H * 0.42
  rbox(c, 0, cusTop - 2, seatBackZ - bcT / 2 + 1, W * 0.8, bcH, bcT, s.light, [4, 4, 4, 4])
  rbox(c, W * 0.15, cusTop, seatBackZ - bcT - 6, W * 0.4, H * 0.16, 8, s.dark, [3, 3, 3, 3])
}

/** Upright piano: tall body at the back, keyboard shelf out to the front, keys, fallboard, 2 legs, pedals. */
function piano(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const bodyD = D * 0.6
  const bodyZ = D / 2 - bodyD / 2
  const lidH = H * 0.06
  const keyY = clamp(H * 0.58, 5, H * 0.75)
  const shelfT = clamp(H * 0.04, 3, 6)
  const legW = clamp(W * 0.05, 4, 10)
  box(c, 0, 0, bodyZ, W, H - lidH, bodyD, s.base)
  box(c, 0, H - lidH, bodyZ, W, lidH, bodyD, s.dark)
  // Keyboard shelf, sticking out to the front at about 72 cm.
  span(c, -W / 2, W / 2, keyY, keyY + shelfT, -D / 2, D / 2 - bodyD + 2, s.base)
  const keyD = Math.min(D * 0.28, 16), keyW = W * 0.92, keyZ = -D / 2 + 1.5 + keyD / 2
  box(c, 0, keyY + shelfT, keyZ, keyW, 2.5, keyD, shade(s.base, 1.7))
  box(c, 0, keyY + shelfT + 2.5, keyZ, keyW, clamp(H * 0.09, 5, 14), keyD * 0.85, s.deep)
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - legW / 2 - 1.5), 0, -D / 2 + legW / 2 + 2, legW, keyY, legW, s.dark)
  }
  // Pedal block at the floor, and the lyre up to the shelf.
  const pbW = clamp(W * 0.18, 10, 26), pbH = keyY * 0.22, pbZ = -D / 2 + D * 0.16
  box(c, 0, 0, pbZ, pbW, pbH, D * 0.14, s.deep)
  box(c, 0, pbH, pbZ, pbW * 0.6, keyY - pbH, 4, s.deep)
}

/** Grand piano: curved body (large back-right radius), keyboard block at the front, 3 legs, lyre. */
function grandPiano(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const kbD = Math.min(D * 0.22, 40)
  const bodyD = D - kbD
  const bodyZ = -D / 2 + kbD + bodyD / 2
  const bodyY0 = H * 0.62, lidH = H * 0.06
  const rad: Radii = [Math.min(W * 0.06, 8), Math.min(W * 0.06, 8), W * 0.45, W * 0.15]
  rbox(c, 0, bodyY0, bodyZ, W, H - bodyY0 - lidH, bodyD, s.base, rad)
  rbox(c, 0, H - lidH, bodyZ, W, lidH, bodyD, s.light, rad)
  // Keyboard block at the front (-z) and the light key strip on top of it.
  const kbT = H * 0.09, kbY0 = bodyY0 - kbT, kbW = W * 0.66, kbZ = -D / 2 + kbD / 2
  box(c, 0, kbY0, kbZ, kbW, kbT, kbD, s.dark)
  const keyD = Math.min(kbD * 0.5, 16)
  box(c, 0, bodyY0, -D / 2 + 1.5 + keyD / 2, kbW * 0.94, 2.5, keyD, shade(s.base, 1.7))
  // Three cylinder legs: two at the front under the keyboard, one under the tail.
  const leg = clamp(W * 0.05, 4, 9)
  for (const sx of [-1, 1]) cyl(c, sx * W * 0.32, 0, -D / 2 + kbD * 0.6, leg, kbY0, leg, s.dark)
  cyl(c, 0, 0, D / 2 - bodyD * 0.28, leg, bodyY0, leg, s.dark)
  // Lyre and pedal board under the keyboard.
  const lyreW = Math.min(kbW * 0.18, 18), lyreZ = -D / 2 + kbD * 0.55
  box(c, 0, 0, lyreZ, lyreW * 1.4, 3, 12, s.deep)
  box(c, 0, 3, lyreZ, lyreW, kbY0 - 3, 4, s.deep)
}

/** Fireplace: hearth slab, 2 jambs, back panel, recessed dark firebox, mantel shelf. */
function fireplace(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const mantelH = Math.min(6, H * 0.08), hearthH = Math.min(4, H * 0.06)
  const jw = clamp(W * 0.14, 10, 24)
  const bp = clamp(D * 0.26, 6, 14)
  const bodyTop = H - mantelH
  box(c, 0, 0, 0, W, hearthH, D, s.dark)
  // Back wall panel between the jambs, and the 2 side jambs from the hearth up to the mantel.
  span(c, -W / 2 + jw, W / 2 - jw, hearthH, bodyTop, D / 2 - bp, D / 2, s.base)
  span(c, -W / 2, -W / 2 + jw, hearthH, bodyTop, -D / 2, D / 2, s.base)
  span(c, W / 2 - jw, W / 2, hearthH, bodyTop, -D / 2, D / 2, s.base)
  box(c, 0, bodyTop, 0, W, mantelH, D, s.light)
  // Firebox: an opening set back from the front, dark, with a sill, a lintel and an inner dark face.
  const fbW = W - 2 * jw - 4
  const innerH = bodyTop - hearthH
  const fbY0 = hearthH + innerH * 0.16, fbH = innerH * 0.5
  span(c, -fbW / 2, fbW / 2, fbY0, fbY0 + fbH, D / 2 - bp, D / 2 - bp + 2, s.deep)
  span(c, -fbW / 2, fbW / 2, hearthH, fbY0, D / 2 - bp, D / 2 - bp + 3, s.dark)
  span(c, -fbW / 2, fbW / 2, fbY0 + fbH, fbY0 + fbH + 2, D / 2 - bp, D / 2 - bp + 3, s.dark)
}

/** Flat TV on its stand: base plate, neck, frame panel and dark screen face on the front (-z). */
function tv(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const baseH = Math.min(2, H * 0.05)
  const neckH = clamp(H * 0.1, 4, 12)
  const panelH = Math.min(H * 0.85, H - baseH - neckH)
  const panelW = Math.min(W, (panelH * 16) / 9)
  const panelY0 = baseH + neckH
  box(c, 0, 0, 0, W * 0.6, baseH, D, s.dark)
  cyl(c, 0, baseH, 0, clamp(W * 0.06, 3, 10), neckH, clamp(D * 0.4, 3, 10), s.metal)
  cyl(c, 0, baseH, 0, W * 0.16, baseH * 1.2, D * 0.5, s.deep)
  box(c, 0, panelY0, 0, panelW, panelH, 4, s.dark)
  box(c, 0, panelY0 + 1.5, -2.2, panelW - 3, panelH - 3, 0.6, s.deep)
}

/** Column radiator: vertical columns on 2 feet, with a manifold bar at the top and at the bottom. */
function radiator(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const footH = clamp(H * 0.08, 4, 8)
  const colW = clamp(W * 0.04, 2, 4)
  const pitch = clamp(W * 0.075, 5, 8)
  const n = clamp(Math.round((W - colW) / pitch), 3, 30)
  const top = H * 0.9, barH = clamp(H * 0.06, 3, 6)
  for (const sx of [-1, 1]) box(c, sx * W * 0.35, 0, 0, clamp(W * 0.07, 3, 6), footH, D * 0.7, s.metal)
  span(c, -W / 2, W / 2, footH, footH + barH, -D / 2, D / 2, s.light)
  span(c, -W / 2, W / 2, top - barH, top, -D / 2, D / 2, s.light)
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : -W / 2 + colW / 2 + (i * (W - colW)) / (n - 1)
    const r = colW * 0.4
    rbox(c, x, footH, 0, colW, top - footH, D * 0.8, s.light, [r, r, r, r])
  }
}

/** Potted plant: pot with a dark soil disk, a short trunk, and overlapping foliage blobs. */
function plant(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const potH = H * 0.26, potD = m * 0.56
  const rimH = potH * 0.14
  // Pot: narrow tapered body, a wider rim, a dark soil disk just under the rim edge.
  cyl(c, 0, 0, 0, potD * 0.72, potH - rimH, potD * 0.72, s.deep)
  cyl(c, 0, potH * 0.45, 0, potD * 0.88, potH * 0.41, potD * 0.88, s.deep)
  cyl(c, 0, potH - rimH, 0, potD, rimH, potD, s.base)
  cyl(c, 0, potH - rimH * 0.5, 0, potD * 0.86, rimH * 0.6, potD * 0.86, shade(s.deep, 0.5))
  // Thin stems rising from the soil, each ending under a leaf tier.
  const stemT = clamp(m * 0.03, 0.6, 2)
  const stemCol = shade(s.dark, 0.75)
  const stems: [number, number, number][] = [[0, 0, 1], [0.35, 0.5, 0.62], [-0.3, 0.4, 0.5], [0.1, -0.4, 0.4]]
  for (const [fx, fz, f] of stems) {
    box(c, fx * m * 0.12, potH, fz * m * 0.12, stemT, (H - potH) * f, stemT, stemCol)
  }
  // Leaf blades: flat ellipses tilted up from the horizontal, in tiers that shrink going up.
  const blade = clamp(H * 0.006, 0.5, 1.2)
  const leaf = (angle: number, h: number, len: number, wid: number, tilt: number, col: string) => {
    const dist = Math.min(m * 0.5 - 0.5, len * 0.5 * Math.cos(tilt) + m * 0.04)
    const ey = Math.cos(tilt) * blade + Math.sin(tilt) * len
    const cy = h + Math.sin(tilt) * len * 0.5
    cyl(c, dist * Math.sin(angle), cy - ey / 2, dist * Math.cos(angle), wid, blade, len, col,
      { rotationX: -tilt, rotationY: angle })
  }
  const tiers: { y: number; n: number; len: number; tilt: number; col: string }[] = [
    { y: 0.32, n: 6, len: 0.5, tilt: 0.35, col: s.dark },
    { y: 0.46, n: 6, len: 0.46, tilt: 0.6, col: s.base },
    { y: 0.62, n: 5, len: 0.4, tilt: 0.85, col: s.light },
    { y: 0.76, n: 4, len: 0.32, tilt: 1.05, col: s.base },
  ]
  tiers.forEach((t, i) => {
    const len = m * t.len, wid = clamp(len * 0.42, 1.5, 14)
    for (let k = 0; k < t.n; k++) {
      const angle = ((k + (i % 2) * 0.5) / t.n) * Math.PI * 2 + i * 0.4
      leaf(angle, H * t.y + (k % 2) * H * 0.03, len, wid, t.tilt + (k % 2) * 0.12, k % 3 === 0 ? s.light : t.col)
    }
  })
  // Upright leaves at the centre reach the full height.
  const topLen = H * 0.22
  leaf(0.5, H * 0.86, topLen, clamp(m * 0.1, 1.5, 8), 1.35, s.light)
  leaf(3.6, H * 0.84, topLen, clamp(m * 0.1, 1.5, 8), 1.45, s.base)
}

/** Builders of this group, keyed by model id. */
export const LIVING_BUILDERS = {
  ottoman, recliner, chaiseLongue, piano, grandPiano, fireplace, tv, radiator, plant,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
