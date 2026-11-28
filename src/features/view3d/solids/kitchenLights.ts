// Kitchen extras and light fittings (wall cabinet, tall unit, hood, stool, bench, trolley, lamps, ceiling lights).
import { box, cyl, span, clamp, MIN_SIZE, FR, LIGHT_COLOR, type Ctx, type Shades } from '../furnitureSolids'

/**
 * Wall kitchen cabinet: carcass, one door panel (two when W >= 70, with a small gap) on the front (-z) face,
 * and a small metal handle near the BOTTOM edge of each door.
 */
function wallCabinet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const d = Math.min(FR, D * 0.25) // door thickness
  const proud = Math.min(0.5, d * 0.4) // the handle stands a little in front of the door face
  span(c, -W / 2, W / 2, 0, H, -D / 2 + d, D / 2, s.base)
  const gap = Math.min(1.5, W * 0.02)
  const n = W >= 70 ? 2 : 1
  const dw = Math.max(MIN_SIZE, (W - (n + 1) * gap) / n)
  const hy = clamp(H * 0.1, 1, 10), hh = Math.min(2, H * 0.05)
  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + gap + i * (dw + gap)
    span(c, x0, x0 + dw, 0, H, -D / 2 + proud, -D / 2 + d, s.light)
    span(c, x0 + dw * 0.25, x0 + dw * 0.75, hy, hy + hh, -D / 2, -D / 2 + d * 0.7, s.metal)
  }
}

/** Tall kitchen column: recessed plinth, carcass, lower door, built-in oven with a glass window and handle bar, upper door. */
function tallUnit(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const d = Math.min(FR, D * 0.2), zf = -D / 2 + d
  const ph = Math.min(8, H * 0.05)
  box(c, 0, 0, (d + 1) / 2, W - 6, ph, D - d - 2, s.dark) // plinth, recessed
  span(c, -W / 2, W / 2, ph, H, zf, D / 2, s.base) // carcass
  const y1 = ph + (H - ph) * 0.38 // top of the lower door
  const y2 = ph + (H - ph) * 0.68 // top of the oven
  span(c, -W / 2 + 1, W / 2 - 1, ph + 1, y1, -D / 2, zf, s.light) // lower door
  span(c, -W / 2 + 1, W / 2 - 1, y1, y2, zf - d * 0.5, zf, s.dark) // oven body
  span(c, -W / 2 + 4, W / 2 - 4, y1 + 2, y2 - 7, -D / 2, zf - d * 0.4, s.deep) // dark glass window
  span(c, -W / 2 + 6, W / 2 - 6, y2 - 5, y2 - 3, -D / 2, zf - d * 0.1, s.metal) // handle bar above the window
  span(c, -W / 2 + 1, W / 2 - 1, y2 + 1, H - 1, -D / 2, zf, s.light) // upper door
}

/** Chimney hood: canopy at the bottom with a darker filter plate under it, chimney box at the back up to the top. */
function rangeHood(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const ft = clamp(H * 0.04, MIN_SIZE, 2) // filter plate thickness
  const ch = Math.max(H * 0.25, ft + 1) // canopy height
  box(c, 0, 0, 0, W * 0.9, ft, D * 0.9, s.deep) // filter under the canopy
  box(c, 0, ft, 0, W, ch, D, s.metal) // canopy
  const cw = W * 0.35, cd = D * 0.45
  span(c, -cw / 2, cw / 2, ft + ch - 0.5, H, D / 2 - cd, D / 2, s.metal) // chimney at the back
}

/** Bar stool: round seat, central metal pole, foot ring and base disk at the floor. */
function barStool(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseT = clamp(H * 0.03, MIN_SIZE, 2), ringT = clamp(H * 0.03, MIN_SIZE, 2)
  const seatT = clamp(H * 0.07, MIN_SIZE, 5)
  const ringY = Math.max(baseT, H * 0.35)
  const pole = clamp(m * 0.13, MIN_SIZE, 5)
  cyl(c, 0, 0, 0, m * 0.8, baseT, m * 0.8, s.metal) // base disk
  cyl(c, 0, baseT, 0, pole, Math.max(MIN_SIZE, H - seatT - baseT), pole, s.metal) // pole
  cyl(c, 0, ringY, 0, m * 0.7, ringT, m * 0.7, s.metal) // foot ring
  cyl(c, 0, H - seatT, 0, m, seatT, m, s.base) // seat
}

/** Bench: seat slab, two slab legs at the ends, and a low stretcher bar between them. */
function bench(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const st = clamp(H * 0.11, MIN_SIZE, 5), lt = clamp(W * 0.035, MIN_SIZE, 4)
  const legH = H - st, sd = Math.max(MIN_SIZE, D - 4)
  box(c, 0, legH, 0, W, st, D, s.base) // seat slab
  for (const sx of [-1, 1]) box(c, sx * (W / 2 - lt / 2), 0, 0, lt, legH, sd, s.dark) // legs
  box(c, 0, legH * 0.35, 0, Math.max(MIN_SIZE, W - 2 * lt), clamp(H * 0.1, MIN_SIZE, 6), Math.min(8, D * 0.3), s.dark)
}

/** Kitchen trolley: four thin metal corner posts, three shelves and four casters under the posts. */
function kitchenTrolley(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const post = clamp(Math.min(W, D) * 0.07, MIN_SIZE, 3)
  const caster = clamp(H * 0.055, MIN_SIZE, 5)
  const shelfT = clamp(H * 0.025, MIN_SIZE, 2.5)
  const px = W / 2 - post / 2, pz = D / 2 - post / 2
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * px, caster, sz * pz, post, Math.max(MIN_SIZE, H - caster), post, s.metal)
    cyl(c, sx * px, 0, sz * pz, caster * 1.2, caster, caster * 1.2, s.deep)
  }
  const body = Math.max(0, H - caster - shelfT)
  for (const f of [0.12, 0.52, 1]) {
    box(c, 0, caster + body * f, 0, Math.max(MIN_SIZE, W - 2 * post + 1), shelfT, Math.max(MIN_SIZE, D - 2 * post + 1), s.light)
  }
}

/** Floor lamp: base disk, thin pole, and a lit cylinder shade at the top with a small bulb under it. */
function floorLamp(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseT = clamp(H * 0.02, MIN_SIZE, 3)
  const shadeH = clamp(H * 0.22, MIN_SIZE * 2, H * 0.4)
  const shadeY = H - shadeH
  const pole = clamp(m * 0.08, MIN_SIZE, 3)
  cyl(c, 0, 0, 0, m * 0.7, baseT, m * 0.7, s.metal) // base disk
  cyl(c, 0, baseT, 0, pole, Math.max(MIN_SIZE, shadeY - baseT), pole, s.metal) // pole
  const bulbH = clamp(shadeH * 0.2, MIN_SIZE, 3), bulb = clamp(m * 0.3, MIN_SIZE, m * 0.6)
  cyl(c, 0, Math.max(baseT, shadeY - bulbH), 0, bulb, bulbH, bulb, LIGHT_COLOR, { emissive: true }) // bulb
  cyl(c, 0, shadeY, 0, m, shadeH, m, LIGHT_COLOR, { emissive: true }) // shade
}

/** Table lamp: base cylinder, thin stem, lit shade at the top. */
function tableLamp(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseH = clamp(H * 0.3, MIN_SIZE, H * 0.45)
  const shadeH = clamp(H * 0.35, MIN_SIZE * 2, H * 0.45)
  const shadeY = H - shadeH
  const stem = clamp(m * 0.1, MIN_SIZE, 3)
  cyl(c, 0, 0, 0, m * 0.45, baseH, m * 0.45, s.base) // base
  cyl(c, 0, baseH, 0, stem, Math.max(MIN_SIZE, shadeY - baseH), stem, s.metal) // stem
  cyl(c, 0, shadeY, 0, m, shadeH, m, LIGHT_COLOR, { emissive: true }) // shade
}

/** Pendant light hanging from the ceiling: cap at the top, cord down, dome shade at the bottom with a lit disk. */
function pendantLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const capT = clamp(H * 0.05, MIN_SIZE, 3)
  const bulbT = clamp(H * 0.02, MIN_SIZE, 2)
  const shadeH = clamp(H * 0.25, MIN_SIZE * 2, H * 0.5)
  const shadeY = bulbT, cord = clamp(m * 0.05, MIN_SIZE, 2)
  cyl(c, 0, 0, 0, m * 0.5, bulbT, m * 0.5, LIGHT_COLOR, { emissive: true }) // bulb disk under the shade
  cyl(c, 0, shadeY, 0, m, shadeH, m, s.base) // dome shade
  const cordY0 = shadeY + shadeH, cordTop = Math.max(cordY0, H - capT)
  cyl(c, 0, cordY0, 0, cord, Math.max(MIN_SIZE, cordTop - cordY0), cord, s.deep) // cord
  cyl(c, 0, H - capT, 0, m * 0.4, capT, m * 0.4, s.metal) // ceiling cap
}

/** Flush ceiling light: metal base at the top, dark plate, and a wide lit diffuser below. */
function ceilingLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseT = clamp(H * 0.3, MIN_SIZE, H * 0.5), plateT = clamp(H * 0.05, MIN_SIZE, 1.5)
  const diffH = Math.max(MIN_SIZE, H - baseT - plateT)
  cyl(c, 0, 0, 0, m * 0.95, diffH, m * 0.95, LIGHT_COLOR, { emissive: true }) // diffuser
  cyl(c, 0, diffH, 0, m * 0.85, plateT, m * 0.85, s.dark) // plate
  cyl(c, 0, diffH + plateT, 0, m * 0.75, Math.max(MIN_SIZE, H - diffH - plateT), m * 0.75, s.metal) // base ring
}

/** Wall sconce: back plate on the wall side (+z), a short arm forward, and a lit shade in front. */
function wallLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = clamp(D * 0.12, MIN_SIZE, 2) // back plate thickness
  const plateH = H * 0.4, plateY = H * 0.3
  const armLen = D * 0.25, arm = clamp(Math.min(W, D) * 0.08, MIN_SIZE, 1.5)
  const shade = Math.min(W * 0.8, D * 0.6), shadeH = H * 0.4
  const shadeZ = D / 2 - t - armLen - shade / 2
  box(c, 0, plateY, D / 2 - t / 2, W * 0.6, plateH, t, s.metal) // back plate
  box(c, 0, plateY + plateH * 0.35, D / 2 - t - armLen / 2, arm, arm, Math.max(MIN_SIZE, armLen), s.metal) // arm
  cyl(c, 0, plateY + plateH * 0.1, shadeZ, shade, shadeH, shade, LIGHT_COLOR, { emissive: true }) // shade
}

/** Chandelier: ceiling cap, central stem, and a ring of 6 arms each with a candle and a lit bulb on top. */
function chandelier(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const capT = clamp(H * 0.04, MIN_SIZE, 3)
  const hubY = H * 0.35
  const reach = 0.45 * m, armT = clamp(H * 0.025, MIN_SIZE, 2), armW = clamp(m * 0.03, MIN_SIZE, 2)
  const candleD = clamp(m * 0.06, MIN_SIZE, 6), candleH = H * 0.1
  const bulbH = clamp(H * 0.03, MIN_SIZE, 2)
  cyl(c, 0, H - capT, 0, m * 0.3, capT, m * 0.3, s.metal) // ceiling cap
  cyl(c, 0, hubY, 0, clamp(m * 0.05, MIN_SIZE, 4), Math.max(MIN_SIZE, H - capT - hubY), clamp(m * 0.05, MIN_SIZE, 4), s.metal) // stem
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const cos = Math.cos(a), sin = Math.sin(a)
    // rotationY turns local +x towards -z, so an arm along angle a sits at (cos a, -sin a).
    box(c, (reach / 2) * cos, hubY, -(reach / 2) * sin, reach, armT, armW, s.metal, { rotationY: a })
    const cx = reach * cos, cz = -reach * sin
    cyl(c, cx, hubY + armT, cz, candleD, candleH, candleD, s.light) // candle
    cyl(c, cx, hubY + armT + candleH, cz, candleD * 0.8, bulbH, candleD * 0.8, LIGHT_COLOR, { emissive: true }) // bulb
  }
}

/** Ceiling track light: a rail along x at the top and 3 or 4 spots hanging under it, each with a lit disk below. */
function trackLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const railH = clamp(H * 0.2, MIN_SIZE, 4)
  box(c, 0, H - railH, 0, W, railH, Math.max(MIN_SIZE, D * 0.4), s.metal) // rail
  const n = W >= 100 ? 4 : 3
  const avail = Math.max(MIN_SIZE * 3, H - railH)
  const diskT = clamp(avail * 0.12, MIN_SIZE, 2), spotH = avail * 0.5
  const spotD = Math.max(MIN_SIZE, Math.min(D * 0.6, avail * 0.9))
  const stemD = clamp(spotD * 0.25, MIN_SIZE, 2)
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (W * (i + 0.5)) / n
    cyl(c, x, diskT + spotH, 0, stemD, Math.max(MIN_SIZE, H - railH - diskT - spotH), stemD, s.metal) // stem
    cyl(c, x, diskT, 0, spotD, spotH, spotD, s.deep) // spot body
    cyl(c, x, 0, 0, spotD * 0.9, diskT, spotD * 0.9, LIGHT_COLOR, { emissive: true }) // lit lens
  }
}

/**
 * Wall pegboard: back panel flush at +z (wall side) with a frame, three hanging pans (faces to -z, handles up to pegs),
 * three hanging utensils, a hanging cutting board, and a small shelf with spice jars and a utensil pot.
 */
function pegboard(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = clamp(D * 0.1, MIN_SIZE, 1.2) // panel thickness
  const zb = D / 2 - t // front face of the panel
  const fw = clamp(Math.min(W, H) * 0.035, MIN_SIZE, 3) // frame width
  const fd = clamp(D * 0.08, MIN_SIZE, 1) // frame depth, in front of the panel
  const room = Math.max(MIN_SIZE, D - t) // depth in front of the panel
  const hang = clamp(room * 0.18, MIN_SIZE, 2.2) // thickness of a hanging pan
  const disc = (cx: number, cy: number, z: number, dia: number, th: number, color: string) =>
    cyl(c, cx, cy - dia / 2, z, dia, th, dia, color, { rotationX: Math.PI / 2 }) // disc facing -z
  const peg = (x: number, y: number) => {
    const pl = Math.min(room * 0.6, hang + 1.2), pd = clamp(Math.min(W, H) * 0.012, MIN_SIZE, 0.9)
    disc(x, y, zb - pl / 2, pd, pl, s.metal)
  }
  box(c, 0, 0, D / 2 - t / 2, W, H, t, s.base) // panel
  // frame: bottom, top, left, right strips
  span(c, -W / 2, W / 2, 0, fw, zb - fd, zb, s.dark)
  span(c, -W / 2, W / 2, H - fw, H, zb - fd, zb, s.dark)
  span(c, -W / 2, -W / 2 + fw, fw, H - fw, zb - fd, zb, s.dark)
  span(c, W / 2 - fw, W / 2, fw, H - fw, zb - fd, zb, s.dark)

  const pegY = H * 0.9
  const dL = Math.min(W * 0.3, H * 0.38)
  // pans: [x, diameter]
  const pans: [number, number][] = [[-W * 0.3, dL], [-W * 0.015, dL * 0.8], [W * 0.2, dL * 0.6]]
  for (const [x, d] of pans) {
    const hl = d * 0.4, cy = pegY - hl - d / 2
    const hw = clamp(d * 0.12, MIN_SIZE, 2.5), ht = Math.min(1, hang * 0.5)
    box(c, x, cy + d * 0.4, zb - ht / 2, hw, hl + d * 0.1, ht, s.deep) // handle
    disc(x, cy, zb - hang / 2, d, hang, s.metal) // pan body
    disc(x, cy, zb - hang - 0.1, d * 0.8, 0.3, s.deep) // cooking surface
    peg(x, pegY + 0.2)
  }

  // utensils: handle from the peg down, head at the bottom
  const uy1 = H * 0.6, uw = clamp(W * 0.012, MIN_SIZE, 1.2), ut = Math.min(0.8, hang * 0.5)
  const ux = [W * 0.345, W * 0.4, W * 0.445]
  for (const x of ux) { box(c, x, uy1, zb - ut / 2, uw, pegY - uy1, ut, s.metal); peg(x, pegY + 0.2) }
  const hh = H * 0.1, hw2 = clamp(W * 0.04, MIN_SIZE, 5)
  disc(ux[0], uy1 - hh * 0.5, zb - ut / 2, hw2, ut, s.metal) // ladle bowl
  disc(ux[0], uy1 - hh * 0.5, zb - ut - 0.1, hw2 * 0.7, 0.3, s.deep) // ladle hollow
  box(c, ux[1], uy1 - hh, zb - ut / 2, hw2 * 0.9, hh, ut, s.dark) // spatula blade
  box(c, ux[1], uy1 - hh * 0.6, zb - ut - 0.1, hw2 * 0.4, hh * 0.3, 0.3, s.deep) // blade slot
  cyl(c, ux[2], uy1 - hh, zb - ut, hw2 * 0.8, hh, hw2 * 0.8, s.light, { rotationX: 0 }) // whisk head
  box(c, ux[2], uy1 - hh * 0.5, zb - ut - 0.1, hw2 * 0.9, 0.3, 0.3, s.metal) // whisk wire ring

  // hanging cutting board with a hole at its top
  const cbX = W * 0.39, cbW = W * 0.15, cbY0 = H * 0.26, cbY1 = H * 0.45, cbT = Math.min(1.2, hang * 0.6)
  box(c, cbX, cbY0, zb - cbT / 2, cbW, cbY1 - cbY0, cbT, s.light)
  disc(cbX, cbY1 - cbW * 0.12, zb - cbT - 0.1, clamp(cbW * 0.12, MIN_SIZE, 1.5), 0.3, s.deep)
  peg(cbX, cbY1 - cbW * 0.12)

  // shelf with brackets, spice jars and a utensil pot
  const shY = H * 0.2, shT = clamp(H * 0.016, MIN_SIZE, 1), shD = Math.min(room * 0.6, 5)
  const shX0 = -W / 2 + fw, shX1 = W / 2 - fw
  span(c, shX0, shX1, shY, shY + shT, zb - shD, zb, s.dark)
  for (const x of [shX0 + (shX1 - shX0) * 0.1, shX1 - (shX1 - shX0) * 0.1]) {
    span(c, x - 0.4, x + 0.4, Math.max(0, shY - H * 0.06), shY, zb - shD * 0.8, zb, s.metal)
  }
  const jd = clamp(Math.min(shD * 0.8, W * 0.055), MIN_SIZE, 4.5), jh = H * 0.12, lid = Math.max(MIN_SIZE, jh * 0.18)
  const lidCols = [s.dark, s.metal, s.deep, s.dark, s.metal]
  for (let i = 0; i < 5; i++) {
    const x = -W * 0.1 + i * jd * 1.25
    cyl(c, x, shY + shT, zb - shD / 2, jd, jh - lid, jd, s.light) // jar
    cyl(c, x, shY + shT + jh - lid, zb - shD / 2, jd * 1.02, lid, jd * 1.02, lidCols[i]) // lid
  }
  const px = -W * 0.38, pd2 = clamp(shD * 0.8, MIN_SIZE, 4.5), ph = H * 0.1
  cyl(c, px, shY + shT, zb - shD / 2, pd2, ph, pd2, s.base) // pot
  for (const [dx, dh] of [[-0.25, 0.1], [0, 0.14], [0.25, 0.08]]) {
    box(c, px + dx * pd2, shY + shT + ph, zb - shD / 2, clamp(pd2 * 0.18, MIN_SIZE, 1), H * dh, clamp(pd2 * 0.18, MIN_SIZE, 1), s.metal)
  }
}

/** Builders of this group, keyed by model id. */
export const KITCHEN_LIGHTS_BUILDERS = {
  wallCabinet, tallUnit, rangeHood, barStool, bench, kitchenTrolley,
  floorLamp, tableLamp, pendantLight, ceilingLight, wallLight, chandelier, trackLight, pegboard,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
