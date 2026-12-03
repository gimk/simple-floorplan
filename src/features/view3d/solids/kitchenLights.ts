// Kitchen extras and light fittings (wall cabinet, tall unit, tall cabinet, hood, stool, bench, trolley, lamps, ceiling lights).
import { box, cyl, rbox, span, clamp, MIN_SIZE, FR, LIGHT_COLOR, type Ctx, type Shades } from '../furnitureSolids'

/**
 * A metal bar handle in front of a panel face: the bar, held off the face by two short posts.
 * `zFace` is the front plane of the panel, `depth` how far the bar stands in front of it.
 */
function handleBar(c: Ctx, s: Shades, x0: number, x1: number, y: number, zFace: number, depth: number) {
  const t = Math.max(MIN_SIZE, Math.min(depth * 0.6, 1.4)) // bar section
  const post = Math.max(MIN_SIZE, Math.min((x1 - x0) * 0.12, 1.4))
  const zBar = zFace - depth + t / 2
  box(c, (x0 + x1) / 2, y, zBar, Math.max(MIN_SIZE, x1 - x0), t, t, s.metal) // bar
  const postD = Math.max(MIN_SIZE, depth - t)
  for (const x of [x0 + post / 2, x1 - post / 2]) {
    box(c, x, y + t * 0.15, zFace - postD / 2, post, t * 0.7, postD, s.metal) // post back to the face
  }
}

/**
 * Wall kitchen cabinet: carcass, one or two door panels on the front (-z) face with a gap around them,
 * and a metal bar handle near the BOTTOM edge of each door, turned towards the centre gap.
 * The doors stand a little above the carcass top, so the top view shows them.
 */
function wallCabinet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const d = Math.min(FR, D * 0.2) // door thickness
  const proud = Math.min(0.7, D * 0.03) // the handles stand in front of the door face
  const zf = -D / 2 + proud // front face of a door
  const reveal = Math.min(0.9, H * 0.02) // step between the carcass top and the door tops
  span(c, -W / 2, W / 2, 0, Math.max(MIN_SIZE, H - reveal), zf + d, D / 2, s.base) // carcass
  const gap = Math.min(1.5, W * 0.02)
  const n = W >= 55 ? 2 : 1
  const dw = Math.max(MIN_SIZE, (W - (n + 1) * gap) / n)
  const r = Math.min(1.2, dw * 0.05)
  const hy = clamp(H * 0.08, 1.5, 8) // handle height above the door bottom
  const hl = Math.min(14, dw * 0.5) // handle bar length
  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + gap + i * (dw + gap)
    rbox(c, x0 + dw / 2, 0, zf + d / 2, dw, H, d, s.light, [r, r, r, r]) // door
    // The handle sits near the bottom edge, at the inner side of the door (or centred when alone).
    const hx = n === 1 ? -hl / 2 : i === 0 ? x0 + dw - hl - gap : x0 + gap
    handleBar(c, s, hx, hx + hl, hy, zf, proud)
  }
}

/**
 * Tall kitchen column (oven housing): recessed plinth, carcass, a lower door with a bar handle, a built-in
 * oven with a dark glass window, a control strip and a handle bar, and an upper door with its own handle.
 * The doors stand proud of the carcass and of the oven front, so the front reads from above.
 */
function tallUnit(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const d = Math.min(FR, D * 0.15) // front panel thickness
  const proud = Math.min(0.7, D * 0.03) // the handles stand in front of the front plane
  const zf = -D / 2 + proud // front plane of the doors and of the oven
  const ph = Math.min(8, H * 0.05) // plinth height
  const gap = clamp(H * 0.004, MIN_SIZE, 1.2) // reveal line between the panels
  const pw = Math.max(MIN_SIZE, W - 2 * gap) // panel width
  const r = Math.min(1.2, pw * 0.05)
  box(c, 0, 0, (zf + d + 1 + D / 2) / 2, Math.max(MIN_SIZE, W - 6), ph, Math.max(MIN_SIZE, D / 2 - zf - d - 1), s.dark) // recessed plinth
  span(c, -W / 2, W / 2, ph, H, zf + d, D / 2, s.base) // carcass
  const y1 = ph + (H - ph) * 0.4 // top of the lower door
  const ovenH = clamp((H - ph) * 0.28, MIN_SIZE, Math.min(60, (H - ph) * 0.45))
  const y2 = Math.min(H - 2 * gap, y1 + ovenH) // top of the oven
  const hl = Math.min(pw * 0.6, 30) // handle bar length
  rbox(c, 0, ph + gap, zf + d / 2, pw, Math.max(MIN_SIZE, y1 - ph - gap), d, s.light, [r, r, r, r]) // lower door
  handleBar(c, s, -hl / 2, hl / 2, Math.max(ph, y1 - gap - hl * 0.12), zf, proud) // lower door handle
  // Built-in oven: front plate set back from the doors, with the glass window and the control strip in
  // front of it, and the handle bar in front of all.
  const fz = zf + 0.9
  span(c, -pw / 2, pw / 2, y1 + gap, y2 - gap, fz, zf + d, s.dark) // oven front plate
  span(c, -pw / 2 + W * 0.08, pw / 2 - W * 0.08, y1 + (y2 - y1) * 0.34, y2 - (y2 - y1) * 0.22, fz - 0.45, fz, s.deep) // dark glass window
  span(c, -pw / 2 + W * 0.05, pw / 2 - W * 0.05, y2 - (y2 - y1) * 0.18, y2 - gap, fz - 0.45, fz, s.deep) // control strip
  handleBar(c, s, -hl / 2, hl / 2, y2 - (y2 - y1) * 0.28, fz - 0.45, proud + 0.3) // oven handle
  rbox(c, 0, y2 + gap, zf + d / 2, pw, Math.max(MIN_SIZE, H - y2 - gap), d, s.light, [r, r, r, r]) // upper door
  handleBar(c, s, -hl / 2, hl / 2, Math.max(y2 + gap, H - gap - hl * 0.35), zf, proud) // upper door handle
}

/**
 * Tall kitchen column without an oven (larder cabinet): recessed plinth, carcass and two full-width door
 * panels on the front (-z) face with a reveal line between them. The lower door handle sits near its TOP
 * edge and the upper door handle near its BOTTOM edge, so the two handles meet at the reveal line.
 */
function tallCabinet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const d = Math.min(FR, D * 0.15) // front panel thickness
  const proud = Math.min(0.7, D * 0.03) // the handles stand in front of the front plane
  const zf = -D / 2 + proud // front plane of the doors
  const ph = Math.min(8, H * 0.05) // plinth height
  const gap = clamp(H * 0.004, MIN_SIZE, 1.2) // reveal line between the panels
  const pw = Math.max(MIN_SIZE, W - 2 * gap) // panel width
  const r = Math.min(1.2, pw * 0.05)
  box(c, 0, 0, (zf + d + 1 + D / 2) / 2, Math.max(MIN_SIZE, W - 6), ph, Math.max(MIN_SIZE, D / 2 - zf - d - 1), s.dark) // recessed plinth
  span(c, -W / 2, W / 2, ph, H, zf + d, D / 2, s.base) // carcass
  const y1 = ph + (H - ph) * 0.62 // top of the lower door
  const hl = Math.min(pw * 0.6, 30) // handle bar length
  rbox(c, 0, ph + gap, zf + d / 2, pw, Math.max(MIN_SIZE, y1 - ph - gap), d, s.light, [r, r, r, r]) // lower door
  const hly = Math.max(ph + gap, y1 - gap - hl * 0.12) // lower door handle, near its top edge
  handleBar(c, s, -hl / 2, hl / 2, hly, zf, proud)
  rbox(c, 0, y1 + gap, zf + d / 2, pw, Math.max(MIN_SIZE, H - y1 - gap), d, s.light, [r, r, r, r]) // upper door
  const huy = clamp(y1 + gap + hl * 0.35, y1 + gap, Math.max(y1 + gap, H - gap - hl * 0.12)) // upper door handle, near its bottom edge
  handleBar(c, s, -hl / 2, hl / 2, huy, zf, proud)
}

/**
 * Chimney range hood: grease filter and its metal frame under the canopy, a two-step tapering canopy,
 * a dark control strip with three buttons on the front (-z) face, a chimney duct at the back (+z) up to
 * the ceiling and a wall collar at its top.
 */
function rangeHood(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const ft = clamp(H * 0.02, MIN_SIZE, 1.5) // fume plate thickness
  const chTot = clamp(H * 0.34, MIN_SIZE, Math.max(MIN_SIZE, H - ft - 2)) // canopy height
  const c1 = chTot * 0.5, c2 = chTot - c1
  const canopyTop = ft + chTot
  const bandT = clamp(D * 0.022, MIN_SIZE, 1.4) // control strip depth, recessed behind the front face
  const btnT = Math.min(bandT * 0.4, 0.4)
  const bandH = clamp(c1 * 0.35, MIN_SIZE, 6)
  // Grease filter (dark, inside a metal frame) at the very bottom of the hood.
  box(c, 0, 0, 0, W * 0.94, ft * 0.35, D * 0.88, s.metal) // metal frame plate, lowest
  box(c, 0, ft * 0.35, 0, W * 0.86, ft * 0.65, D * 0.78, s.deep) // grease filter
  // Canopy, lower and wider step: the front (-z) face is split around the control strip.
  const zf = -D / 2
  box(c, 0, ft + bandH, zf + bandT / 2, W, Math.max(MIN_SIZE, c1 - bandH), bandT, s.metal) // front face above the strip
  box(c, 0, ft, (zf + bandT + D / 2) / 2, W, c1, Math.max(MIN_SIZE, D - bandT), s.metal) // body behind the strip
  box(c, 0, ft, zf + (btnT + bandT) / 2, W * 0.94, bandH, Math.max(MIN_SIZE, bandT - btnT), s.deep) // dark control strip
  const nBtn = 3, btnW = clamp(W * 0.06, MIN_SIZE, 4)
  for (let i = 0; i < nBtn; i++) {
    const x = (i - (nBtn - 1) / 2) * W * 0.12
    box(c, x, ft + bandH * 0.3, zf + btnT / 2, btnW, bandH * 0.4, btnT, s.metal) // button
  }
  // Canopy, upper and narrower step.
  box(c, 0, ft + c1, 0, W * 0.8, Math.max(MIN_SIZE, c2), D * 0.85, s.metal)
  // Chimney duct at the back, and the wider wall collar at its top. Both sit in the same plan area, so the
  // duct stops 0.3 cm below the collar top: the two top faces never lie in the same plane (no z-fighting).
  const cw = W * 0.34, cd = D * 0.42
  const collarT = clamp(H * 0.02, 0.5, 2)
  const ductY0 = Math.max(ft + c1, canopyTop - 0.5)
  const collarY0 = Math.max(ductY0, H - collarT)
  const ductTop = Math.max(ductY0 + MIN_SIZE, H - 0.3) // inside the collar, 0.3 cm under its top
  box(c, 0, ductY0, Math.max(0, D / 2 - cd / 2), cw, Math.max(MIN_SIZE, ductTop - ductY0), cd, s.metal)
  box(c, 0, collarY0, Math.max(0, D / 2 - cd / 2), cw * 1.25, Math.max(MIN_SIZE, H - collarY0), cd * 1.15, s.dark)
}

/**
 * Bar stool: wide metal floor disk with a collar, a gas-lift column with a sleeve, a foot ring of eight
 * metal segments, a seat pan, and a round cushion of the full width at the top.
 */
function barStool(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseT = clamp(H * 0.025, MIN_SIZE, 2.5) // floor disk thickness
  const collarT = clamp(H * 0.04, MIN_SIZE, 4)
  const seatT = clamp(H * 0.07, MIN_SIZE, 6) // cushion thickness
  const panT = clamp(seatT * 0.5, MIN_SIZE, 3)
  const pole = clamp(m * 0.14, MIN_SIZE, 5)
  const ringT = clamp(m * 0.04, MIN_SIZE, 2)
  const ringW = clamp(m * 0.05, MIN_SIZE, 2.5)
  const ringR = Math.max(pole, m * 0.33) // foot ring radius
  const ringY = Math.max(baseT + collarT, H * 0.34)
  const seatY = H - seatT
  cyl(c, 0, 0, 0, m * 0.8, baseT, m * 0.8, s.metal) // floor disk
  cyl(c, 0, baseT, 0, m * 0.42, collarT, m * 0.42, s.deep) // collar above the disk
  cyl(c, 0, 0, 0, pole * 1.9, Math.max(MIN_SIZE, H * 0.16), pole * 1.9, s.metal) // sleeve at the foot of the column
  cyl(c, 0, baseT + collarT, 0, pole, Math.max(MIN_SIZE, seatY - baseT - collarT), pole, s.metal) // column
  // Foot ring: eight short metal segments set on the column.
  const seg = (2 * Math.PI * ringR) / 8 * 1.15
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    // rotationY turns local +x towards -z, so a segment along the tangent sits at angle a + PI/2.
    box(c, ringR * Math.cos(a), ringY, ringR * Math.sin(a), seg, ringT, ringW, s.metal, { rotationY: -(a + Math.PI / 2) })
  }
  cyl(c, 0, seatY - panT, 0, m * 0.92, panT, m * 0.92, s.dark) // seat pan
  cyl(c, 0, seatY, 0, m, seatT, m, s.base) // cushion
}

/**
 * Bench: four square legs, a front and a back apron under the seat, an H-stretcher low between the legs,
 * and a plank seat of three boards separated by two thin dark gaps. The gaps read from above.
 */
function bench(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const legT = clamp(Math.min(W, D) * 0.09, 3, 5) // leg section
  const seatT = clamp(H * 0.09, 2.5, 6) // seat board thickness
  const legH = Math.max(MIN_SIZE, H - seatT)
  const apronH = clamp(legH * 0.16, MIN_SIZE, 8)
  const inset = clamp(Math.min(W, D) * 0.12, legT / 2, 7) // leg centre from the side edge
  const px = Math.max(legT / 2, W / 2 - inset)
  const pz = Math.max(legT / 2, D / 2 - inset)
  const innerW = Math.max(MIN_SIZE, 2 * px - legT) // clear length between the legs
  const gap = clamp(D * 0.025, 0.4, 1.2)
  const boardD = Math.max(MIN_SIZE, (D - 2 * gap) / 3)
  // Seat: three boards along x, with a dark strip in each gap so the top view reads as planks.
  for (let i = 0; i < 3; i++) {
    const z = -D / 2 + boardD / 2 + i * (boardD + gap)
    box(c, 0, legH, z, W, seatT, boardD, s.base)
  }
  for (let i = 0; i < 2; i++) {
    const z = -D / 2 + (i + 1) * (boardD + gap) - gap / 2
    box(c, 0, legH - 0.5, z, W, Math.min(0.6, seatT), gap, s.deep)
  }
  // Aprons between the legs: front (-z) and back (+z), just under the seat board.
  for (const sz of [-1, 1]) {
    const z = sz * Math.max(0, D / 2 - inset / 2 - legT / 2)
    box(c, 0, legH - apronH, z, innerW, apronH, legT * 0.6, s.dark)
  }
  // Four square legs at the corners, from the floor up to the seat board.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * px, 0, sz * pz, legT, legH, legT, s.dark)
  }
  // H-stretcher: a long bar along x at one third of the leg height, and two short side rails to the legs.
  const stY = Math.max(MIN_SIZE, legH * 0.3), stT = clamp(legT * 0.5, MIN_SIZE, 2)
  box(c, 0, stY, 0, innerW, stT, stT * 1.6, s.dark)
  for (const sx of [-1, 1]) {
    box(c, sx * Math.max(0, px - inset / 2), stY, 0, stT * 1.6, stT, Math.max(MIN_SIZE, 2 * pz - legT), s.dark)
  }
}

/**
 * Kitchen trolley: four chrome corner posts on casters, three boards with a chrome rim at the front and
 * the back edge of each board, and a push handle bar above the top board at the back (+z).
 */
function kitchenTrolley(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const postT = clamp(Math.min(W, D) * 0.05, MIN_SIZE, 2.5) // post section
  const caster = clamp(H * 0.05, MIN_SIZE, 5) // wheel diameter
  const wheelT = clamp(caster * 0.5, MIN_SIZE, 2.5) // wheel thickness
  const shelfT = clamp(H * 0.022, MIN_SIZE, 2.5)
  const rimT = clamp(caster * 0.35, MIN_SIZE, 1.2)
  const barT = clamp(Math.min(W, D) * 0.05, MIN_SIZE, 2.5) // handle bar section
  const edge = Math.max(postT, caster) / 2 // a wheel stays fully inside the box at each corner
  const px = Math.max(postT / 2, W / 2 - edge), pz = Math.max(postT / 2, D / 2 - edge)
  const postH = Math.max(MIN_SIZE, H - caster)
  const boardW = Math.max(MIN_SIZE, W - 2 * postT), boardD = Math.max(MIN_SIZE, D - 2 * postT)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * px, caster, sz * pz, postT, postH, postT, s.metal) // corner post
    box(c, sx * px, 0, sz * pz, postT * 1.6, caster, postT * 1.6, s.deep) // caster fork
    cyl(c, sx * px, 0, sz * pz, caster, wheelT, caster, s.deep, { rotationX: Math.PI / 2 }) // wheel
  }
  // Three boards. The top board stops below the handle bar.
  const y0 = caster + shelfT
  const rise = Math.max(MIN_SIZE, (H - caster - barT - shelfT) * 0.86 - shelfT)
  const levels = [y0, y0 + rise / 2, y0 + rise]
  for (const y of levels) {
    box(c, 0, y, 0, boardW, shelfT, boardD, s.light) // board
    for (const sz of [-1, 1]) {
      const z = sz * Math.max(0, D / 2 - postT - rimT / 2)
      box(c, 0, y, z, boardW, shelfT + rimT, rimT, s.metal) // chrome rim
    }
  }
  // Push handle: two posts up from the top board and a bar along x at the back.
  const topY = levels[2] + shelfT
  const hz = Math.max(0, D / 2 - postT - rimT / 2)
  const barY = Math.max(topY, H - barT)
  if (barY > topY) for (const sx of [-1, 1]) box(c, sx * W * 0.3, topY, hz, barT, barY - topY, barT, s.metal)
  box(c, 0, barY, hz, Math.max(MIN_SIZE, W * 0.6 + barT), Math.max(MIN_SIZE, H - barY), barT, s.metal)
}

/**
 * Floor lamp: heavy metal base disk with a collar, a slim metal pole with a small switch, and a lit drum
 * shade at the top: metal rim at the base, two stacked lit drums, and a metal band along the top edge.
 */
function floorLamp(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseT = clamp(H * 0.02, MIN_SIZE, 3)
  const collarT = clamp(H * 0.015, MIN_SIZE, 2)
  const shadeH = clamp(H * 0.2, MIN_SIZE, H * 0.35)
  const shadeY = Math.max(baseT, H - shadeH)
  const rimT = clamp(shadeH * 0.08, MIN_SIZE, 2.5)
  const topT = clamp(shadeH * 0.06, MIN_SIZE, 2)
  const pole = clamp(m * 0.09, MIN_SIZE, 3)
  cyl(c, 0, 0, 0, m * 0.72, baseT, m * 0.72, s.metal) // base disk
  cyl(c, 0, baseT, 0, m * 0.3, collarT, m * 0.3, s.deep) // collar above the base
  cyl(c, 0, baseT + collarT, 0, pole, Math.max(MIN_SIZE, shadeY - baseT - collarT), pole, s.metal) // pole
  box(c, pole * 0.9, H * 0.55, 0, pole * 0.8, pole * 1.4, pole * 0.8, s.deep) // switch on the pole
  // Shade: metal rim at the bottom, a wide lit drum, a narrower lit top drum, and a metal top band.
  cyl(c, 0, shadeY, 0, m * 0.98, rimT, m * 0.98, s.metal) // rim
  const drumH = Math.max(MIN_SIZE, shadeH - rimT - topT)
  cyl(c, 0, shadeY + rimT, 0, m * 0.94, drumH * 0.62, m * 0.94, LIGHT_COLOR, { emissive: true }) // lower drum
  cyl(c, 0, shadeY + rimT + drumH * 0.62, 0, m * 0.82, drumH * 0.38, m * 0.82, LIGHT_COLOR, { emissive: true }) // upper drum
  cyl(c, 0, Math.min(H - topT, shadeY + shadeH - topT), 0, m * 0.8, topT, m * 0.8, s.metal) // top band
}

/**
 * Table lamp: a metal plinth, a ceramic body with a belly and a shoulder, a thin metal neck, a lit tapered
 * fabric shade (two stacked drums) with a metal rim at its bottom and a finial on top.
 */
function tableLamp(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const plinthT = clamp(H * 0.03, MIN_SIZE, 1.5)
  const finialT = clamp(H * 0.04, MIN_SIZE, 2)
  const shadeH = clamp(H * 0.34, MIN_SIZE, H * 0.45)
  const rimT = clamp(shadeH * 0.05, MIN_SIZE, 1)
  const shadeY = Math.max(plinthT, H - finialT - shadeH)
  const bodyH = clamp((shadeY - plinthT) * 0.6, MIN_SIZE, H * 0.45) // belly plus shoulder
  const bellyH = bodyH * 0.7, shoulderH = bodyH - bellyH
  const neckT = clamp(m * 0.07, MIN_SIZE, 1.5)
  cyl(c, 0, 0, 0, m * 0.5, plinthT, m * 0.5, s.metal) // plinth
  cyl(c, 0, plinthT, 0, m * 0.44, bellyH, m * 0.44, s.base) // belly
  cyl(c, 0, plinthT + bellyH, 0, m * 0.3, shoulderH, m * 0.3, s.base) // shoulder
  const bodyTop = plinthT + bodyH
  if (shadeY > bodyTop) cyl(c, 0, bodyTop, 0, neckT, shadeY - bodyTop, neckT, s.metal) // neck
  cyl(c, 0, shadeY, 0, m, rimT, m, s.metal) // metal rim at the shade base
  const drumY = shadeY + rimT, drumH = Math.max(MIN_SIZE, shadeH - rimT)
  cyl(c, 0, drumY, 0, m * 0.96, drumH * 0.62, m * 0.96, LIGHT_COLOR, { emissive: true }) // lit lower drum
  cyl(c, 0, drumY + drumH * 0.62, 0, m * 0.82, drumH * 0.38, m * 0.82, LIGHT_COLOR, { emissive: true }) // lit upper drum
  cyl(c, 0, H - finialT, 0, m * 0.16, finialT, m * 0.16, s.metal) // finial
}

/**
 * Pendant light hanging from the ceiling: metal ceiling canopy with a collar, a thin cord, and a stepped
 * metal dome (three drums) that widens to the bottom, with a metal band and a lit frosted diffuser at its mouth.
 */
function pendantLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const capT = clamp(H * 0.03, MIN_SIZE, 2.5)
  const collarT = clamp(H * 0.02, MIN_SIZE, 2)
  const diffT = clamp(H * 0.03, MIN_SIZE, 2.5) // frosted diffuser thickness
  const rimT = clamp(H * 0.02, MIN_SIZE, 1.8)
  const domeH = clamp(H * 0.3, MIN_SIZE, H * 0.5)
  const diffY = 0, rimY = diffT, domeY = diffT + rimT
  const cord = clamp(m * 0.045, MIN_SIZE, 1.8)
  const collarY = Math.max(domeY + domeH, H - capT - collarT)
  cyl(c, 0, H - capT, 0, m * 0.42, capT, m * 0.42, s.metal) // ceiling canopy
  cyl(c, 0, Math.min(H - capT, collarY), 0, m * 0.24, Math.max(MIN_SIZE, H - capT - collarY), m * 0.24, s.dark) // collar under the canopy
  if (collarY > domeY + domeH) cyl(c, 0, domeY + domeH, 0, cord, collarY - domeY - domeH, cord, s.deep) // cord
  cyl(c, 0, diffY, 0, m * 0.88, diffT, m * 0.88, LIGHT_COLOR, { emissive: true }) // lit frosted diffuser
  cyl(c, 0, rimY, 0, m, rimT, m, s.metal) // metal band at the shade mouth
  const h1 = domeH * 0.45, h2 = domeH * 0.35, h3 = domeH - h1 - h2
  cyl(c, 0, domeY, 0, m * 0.98, h1, m * 0.98, s.base) // dome, widest drum
  cyl(c, 0, domeY + h1, 0, m * 0.78, h2, m * 0.78, s.base) // dome, middle drum
  cyl(c, 0, domeY + h1 + h2, 0, m * 0.5, h3, m * 0.5, s.metal) // dome, top drum and cord holder
}

/**
 * Flush ceiling light, hanging from the ceiling plate at the top: a wide drum body, a thin metal rim
 * holding a frosted lit diffuser just below it, a ceiling plate with a small centre boss.
 */
function ceilingLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const plateT = clamp(H * 0.12, MIN_SIZE, 2.5) // ceiling plate thickness
  const rimT = clamp(H * 0.07, MIN_SIZE, 1.5) // metal rim under the drum
  const revealT = clamp(H * 0.04, MIN_SIZE, 0.8) // dark shadow line under the ceiling plate
  const diffH = clamp(H * 0.28, MIN_SIZE, H * 0.45) // frosted diffuser, it stands below the rim
  const drumY0 = Math.min(H - plateT - revealT, diffH + rimT)
  const drumH = Math.max(MIN_SIZE, H - plateT - revealT - drumY0)
  cyl(c, 0, 0, 0, m * 0.86, diffH, m * 0.86, LIGHT_COLOR, { emissive: true }) // frosted diffuser
  cyl(c, 0, diffH, 0, m, rimT, m, s.metal) // rim ring around the diffuser
  cyl(c, 0, drumY0, 0, m * 0.95, drumH, m * 0.95, s.base) // drum body
  cyl(c, 0, drumY0 + drumH, 0, m * 0.9, revealT, m * 0.9, s.deep) // shadow line under the plate
  cyl(c, 0, H - plateT, 0, m * 0.6, plateT, m * 0.6, s.metal) // ceiling plate
  // The boss is smaller than the plate and sits in the same plan area, so it stops 0.3 cm below the plate
  // top: the two top faces never lie in the same plane (no z-fighting).
  const bossT = Math.max(MIN_SIZE, plateT * 0.55)
  cyl(c, 0, H - Math.min(0.3, plateT * 0.5) - bossT, 0, m * 0.18, bossT, m * 0.18, s.dark) // centre boss of the plate
}

/**
 * Wall sconce: a rectangular back plate on the wall side (+z) with two screws, a horizontal arm forward,
 * and a lit drum shade that sits on the arm against the plate, with a metal rim at its base and a cap on top.
 */
function wallLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = clamp(D * 0.1, MIN_SIZE, 1.5) // back plate thickness
  const plateH = clamp(H * 0.4, MIN_SIZE, H * 0.55)
  const plateY = clamp(H * 0.25, 0, Math.max(0, H - plateH))
  const plateW = Math.min(W * 0.6, W)
  const shadeH = clamp(H * 0.4, MIN_SIZE, H * 0.45)
  const rimT = clamp(shadeH * 0.08, MIN_SIZE, 1)
  const capT = clamp(shadeH * 0.1, MIN_SIZE, 1.5)
  // The shade hangs against the back plate, so it never enters the plate.
  const shadeD = Math.max(MIN_SIZE, Math.min(W * 0.85, D * 0.6, D - t - 0.4))
  const shadeZ = D / 2 - t - shadeD / 2
  const shadeY = Math.max(plateY, H - shadeH)
  const armT = clamp(Math.min(W, D) * 0.06, MIN_SIZE, 1.5)
  const armY = Math.max(0, shadeY - armT)
  rbox(c, 0, plateY, D / 2 - t / 2, plateW, plateH, t, s.metal, [1, 1, 1, 1]) // back plate
  for (const sy of [-1, 1]) {
    const y = plateY + plateH / 2 + sy * plateH * 0.32
    const sd = clamp(plateW * 0.1, MIN_SIZE, 1.2) // screw head diameter
    cyl(c, 0, y - sd / 2, D / 2 - t - 0.15, sd, 0.4, sd, s.deep, { rotationX: Math.PI / 2 }) // screw head
  }
  box(c, 0, armY, (D / 2 - t + shadeZ) / 2, armT, armT, Math.max(MIN_SIZE, D / 2 - t - shadeZ), s.metal) // arm
  cyl(c, 0, shadeY, shadeZ, shadeD, rimT, shadeD, s.metal) // metal rim at the shade base
  cyl(c, 0, shadeY + rimT, shadeZ, shadeD * 0.95, Math.max(MIN_SIZE, shadeH - rimT - capT), shadeD * 0.95, LIGHT_COLOR, { emissive: true }) // lit shade
  cyl(c, 0, shadeY + shadeH - capT, shadeZ, shadeD * 0.9, capT, shadeD * 0.9, s.metal) // metal cap on the shade top
}

/**
 * Chandelier: ceiling canopy, rod, a collar and a dark central body with a drop finial, and a ring of six
 * arms. Each arm is a bar outward, a short riser at its tip, a candle cup, a candle and a lit bulb on top.
 */
function chandelier(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const capT = clamp(H * 0.04, MIN_SIZE, 3)
  const rodD = clamp(m * 0.03, MIN_SIZE, 2)
  const bodyH = clamp(H * 0.22, MIN_SIZE, H * 0.32)
  const hubY = H * 0.32 // the arms leave the body here
  const bodyTopY = Math.min(H - capT, hubY + bodyH)
  const collarT = clamp(H * 0.03, MIN_SIZE, 2.5)
  const reach = Math.max(MIN_SIZE, m * 0.42)
  const armT = clamp(H * 0.025, MIN_SIZE, 2), armW = clamp(m * 0.035, MIN_SIZE, 3)
  const riserH = clamp(H * 0.08, MIN_SIZE, 10), riserW = clamp(m * 0.02, MIN_SIZE, 1.8)
  const candleD = clamp(m * 0.055, MIN_SIZE, 5), candleH = clamp(H * 0.18, MIN_SIZE, H * 0.25)
  const cupH = clamp(H * 0.02, MIN_SIZE, 1.5)
  const bulbH = clamp(H * 0.03, MIN_SIZE, 2.5)
  const armY = hubY + armT
  cyl(c, 0, H - capT, 0, m * 0.3, capT, m * 0.3, s.metal) // ceiling canopy
  cyl(c, 0, Math.min(bodyTopY, H - capT), 0, rodD, Math.max(MIN_SIZE, H - capT - bodyTopY), rodD, s.metal) // rod
  cyl(c, 0, bodyTopY - collarT, 0, m * 0.14, collarT, m * 0.14, s.metal) // collar at the top of the body
  cyl(c, 0, hubY, 0, m * 0.12, Math.max(MIN_SIZE, bodyTopY - hubY), m * 0.12, s.dark) // central body
  cyl(c, 0, Math.max(0, hubY - H * 0.06), 0, m * 0.07, Math.min(H * 0.06, hubY), m * 0.07, s.metal) // drop finial
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const cos = Math.cos(a), sin = Math.sin(a)
    // rotationY turns local +x towards -z, so an arm along angle a sits at (cos a, -sin a).
    box(c, (reach / 2) * cos, armY - armT, -(reach / 2) * sin, reach, armT, armW, s.metal, { rotationY: a })
    const cx = reach * cos, cz = -reach * sin
    box(c, cx, armY, cz, riserW, riserH, riserW, s.metal) // riser at the arm tip
    const cupY = armY + riserH
    cyl(c, cx, cupY, cz, candleD * 1.5, cupH, candleD * 1.5, s.metal) // candle cup
    cyl(c, cx, cupY + cupH, cz, candleD, candleH, candleD, s.light) // candle
    cyl(c, cx, cupY + cupH + candleH, cz, candleD * 0.8, bulbH, candleD * 0.8, LIGHT_COLOR, { emissive: true }) // bulb
  }
}

/**
 * Ceiling track light: a slim metal rail along x at the top with a dark groove under it, and 3 or 4 spots.
 * Each spot has a clip under the rail, a short neck, a head, a metal bezel and a lit lens at the bottom.
 */
function trackLight(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const railH = clamp(H * 0.18, MIN_SIZE, 4)
  const railD = Math.max(MIN_SIZE, D * 0.5)
  const grooveT = clamp(H * 0.04, MIN_SIZE, 1)
  const grooveD = Math.max(MIN_SIZE, railD * 0.55)
  const railY = H - railH
  const railBot = Math.max(0, railY - grooveT)
  box(c, 0, railY, 0, W, railH, railD, s.metal) // rail
  box(c, 0, railBot, 0, W, grooveT, grooveD, s.deep) // dark groove under the rail
  const n = W >= 100 ? 4 : 3
  const clipH = clamp(H * 0.05, MIN_SIZE, 1.2)
  const clipY = Math.max(0, railBot - clipH)
  const avail = Math.max(MIN_SIZE, clipY)
  const lensT = clamp(avail * 0.1, MIN_SIZE, 1.5)
  const spotD = Math.max(MIN_SIZE, Math.min(D * 0.6, avail * 0.9))
  const bezT = clamp(avail * 0.08, MIN_SIZE, 1)
  const headH = Math.max(MIN_SIZE, avail * 0.45)
  const headY = lensT + bezT
  const neckD = clamp(spotD * 0.25, MIN_SIZE, 2)
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (W * (i + 0.5)) / n
    box(c, x, clipY, 0, spotD * 0.8, clipH, Math.max(MIN_SIZE, railD * 0.9), s.metal) // clip on the rail
    const neckTop = clipY
    if (neckTop > headY + headH) cyl(c, x, headY + headH, 0, neckD, neckTop - headY - headH, neckD, s.metal) // neck
    cyl(c, x, headY, 0, spotD * 0.92, Math.max(MIN_SIZE, Math.min(headH, neckTop - headY)), spotD * 0.92, s.deep) // head
    cyl(c, x, lensT, 0, spotD, bezT, spotD, s.metal) // metal bezel at the head bottom
    cyl(c, x, 0, 0, spotD * 0.86, lensT, spotD * 0.86, LIGHT_COLOR, { emissive: true }) // lit lens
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
  wallCabinet, tallUnit, tallCabinet, rangeHood, barStool, bench, kitchenTrolley,
  floorLamp, tableLamp, pendantLight, ceilingLight, wallLight, chandelier, trackLight, pegboard,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
