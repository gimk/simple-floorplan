// 3D shapes of living-room and decoration models: ottoman, recliner, chaise longue, upright piano,
// grand piano, fireplace, flat TV on a stand, column radiator and potted plant.
import { box, cyl, rbox, span, clamp, shade, LIGHT_COLOR, MIN_SIZE, type Ctx, type Radii, type Shades } from '../furnitureSolids'

/** Rounded corners of a body, in plan order: front-left, front-right, back-right, back-left. */
const corners = (r: number): Radii => [r, r, r, r]

/** Upholstered pouf: 4 short feet, a rounded body, a welt seam and a padded top cushion with a button. */
function ottoman(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const footH = clamp(H * 0.07, 3, 6)
  const foot = clamp(m * 0.09, 3, 6)
  const bodyTop = H * 0.8
  const welt = Math.max(1, H * 0.028) // seam band where the cushion meets the body
  const cusY0 = bodyTop - welt / 2, cusTop = H * 0.95
  const r = m * 0.18
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - foot / 2 - 1.2), 0, sz * (D / 2 - foot / 2 - 1.2), foot, footH, foot, s.deep)
  }
  rbox(c, 0, footH, 0, W - 2, bodyTop - footH, D - 2, s.base, corners(r))
  rbox(c, 0, cusY0 + welt / 2, 0, W - 3, welt * 2, D - 3, s.dark, corners(r * 0.9))
  rbox(c, 0, cusY0 + welt * 1.5, 0, W - 5, Math.max(MIN_SIZE, cusTop - cusY0 - welt * 1.5), D - 5, s.light, corners(r))
  // Tufted button in the middle of the top.
  const btn = clamp(m * 0.06, 2, 5)
  cyl(c, 0, cusTop - 0.2, 0, btn, Math.min(1.4, Math.max(MIN_SIZE, H - cusTop + 0.2)), btn, s.dark)
}

/**
 * Armchair with the footrest out: 4 legs, a dark deck, a thick seat cushion, a tall back with a top
 * roll and a back cushion, 2 padded arms, and a footrest pad on 2 metal links.
 */
function recliner(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const legH = clamp(H * 0.09, 4, 9)
  const leg = clamp(Math.min(W, D) * 0.06, 3, 6)
  const aw = clamp(W * 0.11, 10, 18) // arm width
  const bt = clamp(D * 0.22, 12, 26) // back thickness
  const seatY = H * 0.4, cusH = H * 0.1
  const seatBackZ = D / 2 - bt
  const padD = clamp(D * 0.24, 18, 30) // footrest depth
  const padFrontZ = -D / 2, padBackZ = padFrontZ + padD
  const seatFrontZ = Math.min(padBackZ + 3, seatBackZ - 10)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - leg / 2 - 1.2), 0, sz * (D / 2 - leg / 2 - 1.2), leg, legH, leg, s.dark)
  }
  // Deck under the seat, and the seat cushion on it.
  const innerW = W - 2 * aw
  rbox(c, 0, legH, (seatFrontZ + seatBackZ) / 2, innerW, seatY - legH, seatBackZ - seatFrontZ, s.dark, [3, 3, 3, 3])
  rbox(c, 0, seatY, (seatFrontZ + seatBackZ) / 2, innerW - 2, cusH, seatBackZ - seatFrontZ - 2, s.light, [5, 5, 5, 5])
  // Arms, each with a rounded top roll.
  const armTop = seatY + cusH + clamp(H * 0.1, 8, 16), rollD = clamp(aw * 0.6, 4, 9)
  for (const sx of [-1, 1]) {
    const ax = sx * (W / 2 - aw / 2)
    box(c, ax, legH, (seatFrontZ + seatBackZ) / 2, aw, armTop - rollD / 2 - legH, seatBackZ - seatFrontZ, s.base)
    rbox(c, ax, armTop - rollD / 2, (seatFrontZ + seatBackZ) / 2, aw, rollD, seatBackZ - seatFrontZ,
      s.light, corners(rollD / 2))
  }
  // Back: the frame block, a top roll and the back cushion.
  const backZ = D / 2 - bt / 2, rollT = clamp(bt * 0.5, 6, 12)
  box(c, 0, legH, backZ, W, H - legH - rollT, bt, s.base)
  rbox(c, 0, H - rollT, backZ, W, rollT, bt + 2, s.base, corners(rollT / 2))
  const bcT = clamp(bt * 0.45, 6, 12), bcH = H * 0.5
  rbox(c, 0, seatY + cusH * 0.5, seatBackZ - bcT / 2, innerW - 2, bcH, bcT, s.light, [5, 5, 5, 5])
  // Footrest pad in front of the seat, lower than it, on 2 metal links.
  const padT = clamp(H * 0.08, 5, 10), padTop = seatY * 0.72
  rbox(c, 0, padTop - padT, (padFrontZ + padBackZ) / 2, innerW, padT, padD, s.light, [4, 4, 4, 4])
  for (const sx of [-1, 1]) {
    box(c, sx * W * 0.26, padTop - 2.5, (padBackZ + seatFrontZ) / 2, clamp(W * 0.05, 3, 7), 2.5,
      Math.max(1, seatFrontZ - padBackZ + 2), s.metal)
  }
}

/**
 * Long seat along z: 4 legs, a low frame, a long seat cushion, one arm on the -x side with a
 * rounded top roll, a full-height back at the +z end with its back cushion and a loose pillow.
 */
function chaiseLongue(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const legH = clamp(H * 0.07, 4, 8)
  const leg = clamp(m * 0.055, 3, 6)
  const backD = clamp(D * 0.26, 24, 52)
  const seatBackZ = D / 2 - backD
  const frontZ = -D / 2
  const armW = clamp(W * 0.15, 10, 22)
  const baseTop = H * 0.3
  const cusH = H * 0.1, cusTop = baseTop + cusH
  const rollD = clamp(armW * 0.5, 4, 10), armTop = H * 0.52
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cyl(c, sx * (W / 2 - leg / 2 - 1.5), 0, sz < 0 ? frontZ + leg + 2 : seatBackZ - leg - 2, leg, legH, leg, s.dark)
  }
  // Low frame under the seat, with a soft front edge.
  rbox(c, 0, legH, (frontZ + seatBackZ) / 2, W, baseTop - legH, seatBackZ - frontZ, s.base, [4, 4, 4, 4])
  // Arm on the -x side: a body and a rounded top roll.
  const armX = -W / 2 + armW / 2, armL = seatBackZ - frontZ - 3
  box(c, armX, legH, (frontZ + 2 + seatBackZ) / 2, armW, armTop - rollD / 2 - legH, armL, s.base)
  cyl(c, armX, armTop - rollD / 2, (frontZ + 2 + seatBackZ) / 2, rollD, armL, rollD, s.light, { rotationX: Math.PI / 2 })
  // Long seat cushion between the arm and the right edge.
  const cx0 = -W / 2 + armW + 1, cx1 = W / 2 - 1.5
  rbox(c, (cx0 + cx1) / 2, baseTop, (frontZ + seatBackZ) / 2, cx1 - cx0, cusH, seatBackZ - frontZ - 3, s.light, [5, 5, 5, 5])
  // Back at the +z end: the frame block and its thick back cushion.
  span(c, -W / 2, W / 2, baseTop - cusH * 0.6, H, seatBackZ, D / 2, s.base)
  const bcT = Math.min(14, backD * 0.35), bcH = H * 0.45
  rbox(c, 0, cusTop - 3, seatBackZ - bcT / 2, W * 0.86, bcH, bcT, s.light, [5, 5, 5, 5])
  // Loose pillow on the seat, leaning on the back cushion.
  rbox(c, W * 0.16, cusTop - 2, seatBackZ - bcT - 7, W * 0.34, H * 0.14, 10, s.dark, [3, 3, 3, 3])
}

/**
 * Upright piano: tall case at the back with its lid, a keybed out to the front on 2 legs, white keys,
 * black keys in 3 octaves of 2 + 3, 2 cheek blocks, the fallboard, a music ledge, toe blocks and
 * 3 pedals on a lyre.
 */
function piano(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const bodyD = clamp(D * 0.62, 16, D)
  const bodyFrontZ = D / 2 - bodyD, bodyZ = D / 2 - bodyD / 2
  const lidH = clamp(H * 0.05, 3, 8)
  const keyY = clamp(H * 0.57, 5, H * 0.72) // top of the keybed
  const shelfT = clamp(H * 0.035, 2.5, 5)
  const kbFront = -D / 2 + 1, kbBack = Math.max(kbFront + 6, bodyFrontZ + 2)
  const kbD = kbBack - kbFront, kbZ = (kbFront + kbBack) / 2
  const keyT = clamp(H * 0.018, 1.4, 2.6)
  const cheekW = clamp(W * 0.055, 4, 11)
  const keyW = Math.max(6, W - 2 * cheekW - 2)
  const keyD = clamp(kbD * 0.72, 6, 18), keyZ = kbFront + 1.2 + keyD / 2
  // Case and lid.
  box(c, 0, 0, bodyZ, W, H - lidH, bodyD, s.base)
  box(c, 0, H - lidH, bodyZ, W, lidH, bodyD, s.dark)
  // Keybed out to the front, on 2 legs.
  box(c, 0, keyY - shelfT, kbZ, W, shelfT, kbD, s.base)
  const legW = clamp(W * 0.045, 4, 9)
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - legW / 2 - 1.5), 0, kbFront + legW / 2 + 1.5, legW, keyY - shelfT, legW, s.dark)
  }
  // White keys and the black keys that stand on them.
  box(c, 0, keyY, keyZ, keyW, keyT, keyD, shade(s.base, 1.7))
  const octaves = 3, ow = (keyW * 0.92) / octaves
  const blackW = clamp(ow * 0.09, 1, 3), blackH = clamp(keyT * 0.8, 1, 2.2), blackD = keyD * 0.55
  for (let o = 0; o < octaves; o++) {
    for (const f of [0.07, 0.14, 0.4, 0.47, 0.54]) {
      box(c, -keyW * 0.46 + (o + f) * ow, keyY + keyT, keyZ + keyD * 0.14, blackW, blackH, blackD, s.deep)
    }
  }
  // Cheek blocks at both ends, fallboard and music ledge in front of the case.
  const blockH = keyT + shelfT + clamp(H * 0.02, 1.5, 4)
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - cheekW / 2 - 1), keyY - shelfT, kbZ, cheekW, blockH, kbD, s.base)
  }
  const fallH = clamp(H * 0.07, 4, 9)
  box(c, 0, keyY + keyT, bodyFrontZ - 1.5, keyW, fallH, 2.4, s.base)
  box(c, 0, keyY + keyT + fallH, bodyFrontZ - 3, keyW * 0.72, clamp(H * 0.018, 1.2, 2.5), 3.2, s.dark)
  // Toe blocks at the bottom of the case front.
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - cheekW / 2 - 1), 0, bodyFrontZ + 3.5, cheekW, clamp(H * 0.05, 3, 8), 7, s.base)
  }
  // Pedal box on the floor, its lyre up to the keybed, and 3 pedals.
  const pbW = clamp(W * 0.14, 10, 24), pbH = clamp(keyY * 0.2, 3, 14), pbD = clamp(D * 0.14, 5, 10)
  const pbZ = kbFront + Math.max(4, D * 0.24)
  box(c, 0, 0, pbZ, pbW, pbH, pbD, s.dark)
  box(c, 0, pbH, pbZ, pbW * 0.5, Math.max(1, keyY - shelfT - pbH), 4, s.dark)
  for (const i of [-1, 0, 1]) {
    box(c, i * pbW * 0.28, pbH * 0.18, pbZ - pbD / 2 - 2.5, clamp(pbW * 0.12, 3, 6), 2, 5, s.metal)
  }
}

/**
 * Grand piano: a curved case (large back-right radius, the bentside), a lid on top, a keybed at the
 * front with white and black keys, 2 cheek blocks, the slip, the fallboard, 3 legs on castors and a
 * lyre with 3 pedals.
 */
function grandPiano(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const kbD = clamp(D * 0.2, 18, 46)
  const bodyD = Math.max(20, D - kbD)
  const bodyZ = -D / 2 + kbD + bodyD / 2
  const bodyY0 = H * 0.7 // underside of the case
  const lidT = clamp(H * 0.045, 2, 6)
  const kbW = W * 0.78, kbZ = -D / 2 + kbD / 2
  const kbT = clamp(H * 0.05, 4, 9), kfY0 = bodyY0 - kbT
  const keyT = clamp(H * 0.022, 1.6, 3)
  const cheekW = clamp(W * 0.05, 6, 12)
  const keyW = Math.max(6, kbW - 2 * cheekW - 2)
  const keyD = clamp(kbD * 0.55, 8, 18), keyZ = -D / 2 + 2 + keyD / 2
  const rad: Radii = [clamp(W * 0.02, 2, 6), clamp(W * 0.03, 3, 8), W * 0.45, W * 0.18]
  // Case and lid: the lid is inset, so the rim reads as a dark edge in plan.
  rbox(c, 0, bodyY0, bodyZ, W, Math.max(1, H - bodyY0 - lidT), bodyD, s.base, rad)
  rbox(c, 0, H - lidT, bodyZ, W - 3, lidT, Math.max(4, bodyD - 3), s.light, rad)
  // Keybed frame in front of the case.
  box(c, 0, kfY0, kbZ, kbW, kbT, kbD, s.base)
  // White keys, then black keys in 3 octaves of 2 + 3.
  box(c, 0, bodyY0, keyZ, keyW, keyT, keyD, shade(s.base, 1.7))
  const octaves = 3, ow = (keyW * 0.92) / octaves
  const blackW = clamp(ow * 0.09, 1, 3), blackH = clamp(keyT * 0.8, 1, 2.2), blackD = keyD * 0.55
  for (let o = 0; o < octaves; o++) {
    for (const f of [0.07, 0.14, 0.4, 0.47, 0.54]) {
      box(c, -keyW * 0.46 + (o + f) * ow, bodyY0 + keyT, keyZ + keyD * 0.14, blackW, blackH, blackD, s.deep)
    }
  }
  // Cheek blocks, key slip and fallboard.
  const blockH = keyT + clamp(H * 0.022, 1.5, 4)
  for (const sx of [-1, 1]) {
    box(c, sx * (kbW / 2 - cheekW / 2), bodyY0, kbZ, cheekW, blockH, kbD, s.base)
  }
  box(c, 0, bodyY0, -D / 2 + 0.9, keyW, keyT, 1.8, s.base)
  box(c, 0, bodyY0 + keyT, keyZ + keyD / 2 - 1.5, keyW, clamp(H * 0.05, 3, 8), 2.5, s.base)
  // 3 legs on castors: 2 at the keyboard end, 1 under the tail.
  const leg = clamp(W * 0.045, 4, 9), castor = clamp(H * 0.02, 1.5, 3)
  const legs: [number, number, number][] = [
    [-kbW * 0.42, -D / 2 + kbD * 0.5, kfY0],
    [kbW * 0.42, -D / 2 + kbD * 0.5, kfY0],
    [-W * 0.06, D / 2 - bodyD * 0.22, bodyY0],
  ]
  for (const [lx, lz, lh] of legs) {
    cyl(c, lx, 0, lz, leg * 1.35, castor, leg * 1.35, s.metal)
    cyl(c, lx, castor, lz, leg, lh - castor, leg, s.dark)
  }
  // Lyre and pedal board under the keyboard.
  const lyreW = clamp(kbW * 0.16, 8, 20), lyreZ = -D / 2 + kbD * 0.55
  box(c, 0, 0, lyreZ, lyreW * 1.35, 3, 12, s.dark)
  box(c, 0, 3, lyreZ, lyreW, Math.max(1, kfY0 - 3), 4, s.dark)
  for (const i of [-1, 0, 1]) {
    box(c, i * lyreW * 0.32, 3.4, lyreZ - 8.5, clamp(lyreW * 0.16, 2.5, 4.5), 1.6, 5, s.metal)
  }
}

/**
 * Fireplace: hearth slab, 2 pilasters with a plinth and a capital, a breast above the opening, a
 * recessed dark firebox with a metal fender, a grate, 2 logs on a glowing fire, and a mantel shelf
 * with its moulding.
 */
function fireplace(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const frontZ = -D / 2
  const hearthH = clamp(H * 0.03, 2, 5)
  const mantelH = clamp(H * 0.055, 3, 9)
  const bodyTop = H - mantelH
  const jw = clamp(W * 0.13, 10, 22) // pilaster width
  const inner = Math.max(4, W / 2 - jw)
  const bp = clamp(D * 0.18, 4, 12) // masonry mass at the back (+z)
  const chamberBackZ = D / 2 - bp
  const chamberFrontZ = frontZ + clamp(D * 0.3, 6, 18) // the firebox is set back from the front face
  const chD = Math.max(2, chamberBackZ - chamberFrontZ)
  const openTop = hearthH + (bodyTop - hearthH) * 0.62
  const capH = clamp(H * 0.05, 3, 8)
  // Hearth slab, then the dark chamber of the firebox.
  box(c, 0, 0, 0, W, hearthH, D, s.dark)
  box(c, 0, hearthH, (chamberFrontZ + chamberBackZ) / 2, inner * 2, openTop - hearthH, chD, s.deep)
  box(c, 0, hearthH, (chamberBackZ + D / 2) / 2, inner * 2, openTop - hearthH, Math.max(1, bp), s.base)
  // Breast above the opening, from the front face to the back mass.
  box(c, 0, openTop, (frontZ + chamberBackZ) / 2, inner * 2, bodyTop - openTop, chamberBackZ - frontZ, s.base)
  // Pilasters with a plinth at the bottom and a capital under the mantel.
  const trimW = Math.min(W, jw + 1.2), plinthH = clamp(H * 0.07, 4, 10)
  for (const sx of [-1, 1]) {
    const px = sx * (W / 2 - jw / 2)
    box(c, px, hearthH, 0, jw, bodyTop - hearthH, D, s.base)
    box(c, px, hearthH, 0, trimW, plinthH, D - 1, s.light)
    box(c, px, bodyTop - capH, 0, trimW, capH, D - 1, s.light)
  }
  // Fender at the front of the hearth, the grate, the fire and 2 logs.
  box(c, 0, hearthH, frontZ + 2, inner * 2, clamp(hearthH * 1.6, 2, 6), 3.5, s.metal)
  const grateZ = chamberFrontZ + Math.min(7, chD * 0.35)
  box(c, 0, hearthH + 0.6, grateZ, inner * 1.2, 1.6, Math.min(14, chD * 0.6), s.dark)
  box(c, 0, hearthH + 2.2, grateZ, inner * 1.1, 3, Math.min(12, chD * 0.55), LIGHT_COLOR, { emissive: true })
  const logLen = Math.min(14, chD * 0.7)
  for (const sx of [-1, 1]) {
    cyl(c, sx * inner * 0.42, hearthH + 4.6, grateZ, 4.5, logLen, 4.5, s.dark, { rotationX: Math.PI / 2 })
  }
  // Mantel shelf with its moulding. It is inset a little, so the pilasters still read in plan.
  const mh = clamp(mantelH * 0.5, 2, 4)
  box(c, 0, bodyTop, 0, Math.max(6, W - 3), mantelH, Math.max(4, D - 3), s.light)
  box(c, 0, bodyTop - mh, 0, Math.max(4, W - 6), mh, Math.max(3, D - 5), s.base)
}

/**
 * Flat TV on its stand: oval base plate, tapered neck, thin panel with a light metal bezel, a dark
 * screen face on the front (-z) and a small standby light under the screen.
 */
function tv(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const baseH = clamp(H * 0.022, 1.2, 3)
  const neckH = clamp(H * 0.09, 4, 12)
  const gap = clamp(H * 0.018, 1, 2.5) // air between the panel and the floor stand
  const panelH = Math.max(H * 0.4, H - baseH - neckH - gap)
  const panelW = Math.min(W, (panelH * 16) / 9)
  const panelT = clamp(D * 0.14, 2, 4.5)
  const panelY0 = baseH + neckH
  const bez = clamp(panelH * 0.018, 0.8, 2.2) // bezel width
  // Floor stand: an oval plate and a slim neck fixed to the back of the panel.
  cyl(c, 0, 0, 0, W * 0.4, baseH, D * 0.62, s.dark)
  const neckW = clamp(W * 0.06, 3, 10), neckD = clamp(D * 0.24, 2, 6)
  box(c, 0, baseH, panelT / 2 + neckD / 2, neckW, neckH, neckD, s.metal)
  // Panel: dark back shell, light metal bezel, then the screen.
  box(c, 0, panelY0, 0, panelW, panelH, panelT, s.dark)
  box(c, 0, panelY0 + bez, -panelT / 2 - 0.3, panelW - 2 * bez, panelH - 2 * bez, 0.8, s.metal)
  box(c, 0, panelY0 + bez * 2, -panelT / 2 - 0.8, panelW - 4 * bez, panelH - 4 * bez, 0.6, s.deep)
  // Chin strip along the bottom bezel, and the bracket where the neck meets the panel.
  box(c, 0, panelY0 + bez * 0.15, -panelT / 2 - 0.45, panelW - 3 * bez, Math.max(MIN_SIZE, bez * 0.45), 0.6, s.metal)
  box(c, 0, panelY0 - clamp(panelH * 0.03, 1, 3), panelT / 2 + neckD * 0.35, neckW * 1.5,
    clamp(panelH * 0.06, 2, 5), neckD * 0.45, s.dark)
  // Standby light below the screen.
  const led = clamp(panelH * 0.012, 0.6, 1.2)
  cyl(c, 0, panelY0 + bez * 0.6, -panelT / 2 - 0.95, led, led, led, LIGHT_COLOR, { emissive: true })
}

/**
 * Column radiator: oval columns between a manifold at the top and at the bottom, 2 feet, a
 * thermostatic valve at one end and 2 wall brackets at the back (+z).
 */
function radiator(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const footH = clamp(H * 0.07, 3, 8)
  const barH = clamp(H * 0.055, 3, 7)
  const colW = clamp(W * 0.045, 2.5, 5)
  const pitch = clamp(W * 0.07, 5, 9)
  const n = clamp(Math.round((W - colW) / pitch) + 1, 3, 30)
  const colD = D * 0.62, hdrD = D * 0.52
  const rr = Math.min(colW, colD) / 2
  // 2 feet under the bottom manifold.
  for (const sx of [-1, 1]) {
    box(c, sx * W * 0.34, 0, 0, clamp(W * 0.06, 3, 6), footH, D * 0.7, s.metal)
  }
  // Bottom and top manifolds, full width.
  box(c, 0, footH, 0, W, barH, hdrD, s.light)
  box(c, 0, H - barH, 0, W, barH, hdrD, s.light)
  // Columns: oval tubes from the bottom manifold to the top one.
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + colW / 2 + (i * (W - colW)) / (n - 1)
    rbox(c, x, footH + barH * 0.5, 0, colW, H - footH - barH, colD, s.light, corners(rr))
  }
  // Wall brackets at the back.
  const brW = clamp(W * 0.05, 2.5, 5), brH = clamp(H * 0.12, 4, 12)
  for (const sx of [-1, 1]) {
    box(c, sx * W * 0.3, footH + barH * 1.6, D / 2 - 1.5, brW, brH, 3, s.metal)
  }
  // Thermostatic valve and its knob, at the right end of the bottom manifold.
  const vd = clamp(D * 0.34, 2.5, 6), vx = W / 2 - clamp(W * 0.035, 2, 5)
  cyl(c, vx, footH * 0.2, -D * 0.1, vd, footH + barH * 1.4, vd, s.metal)
  cyl(c, vx, footH + barH * 1.4, -D * 0.1, vd * 0.8, clamp(H * 0.05, 2, 5), vd * 0.8, s.metal)
}

/**
 * Potted plant: saucer, a pot with 2 tapering rings and a rim, dark soil, a trunk with 3 branches
 * and rosettes of tilted leaf blades that reach the item height.
 */
function plant(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const potH = clamp(H * 0.24, 8, H * 0.42)
  const potD = m * 0.62
  const saucerH = clamp(potH * 0.07, 0.8, 2.5)
  const rimH = clamp(potH * 0.15, 1.5, 4.5)
  const potTop = Math.max(saucerH + 2, potH - rimH)
  // Saucer, then the pot: a narrow lower ring and a wider upper ring make the taper.
  cyl(c, 0, 0, 0, potD * 1.06, saucerH, potD * 1.06, s.dark)
  const h1 = (potTop - saucerH) * 0.5
  cyl(c, 0, saucerH, 0, potD * 0.78, h1, potD * 0.78, s.deep)
  cyl(c, 0, saucerH + h1, 0, potD * 0.88, potTop - saucerH - h1, potD * 0.88, s.deep)
  // Rim of the pot, and the dark soil just inside it.
  cyl(c, 0, potTop, 0, potD, rimH, potD, s.base)
  cyl(c, 0, potTop + rimH * 0.3, 0, potD * 0.84, rimH * 0.45, potD * 0.84, shade(s.deep, 0.45))
  // Trunk and branches.
  const trunk = clamp(m * 0.05, 1, 4)
  const trunkY0 = potTop + rimH * 0.3
  cyl(c, 0, trunkY0, 0, trunk, Math.max(MIN_SIZE, H * 0.6 - trunkY0), trunk, s.dark)
  const brT = clamp(trunk * 0.6, 0.6, 2)
  for (const [angle, y, len] of [[0.4, H * 0.52, H * 0.16], [2.7, H * 0.47, H * 0.13], [4.6, H * 0.55, H * 0.11]] as const) {
    cyl(c, Math.sin(angle) * brT, y, Math.cos(angle) * brT, brT, len, brT, s.dark,
      { rotationX: -0.75, rotationY: angle })
  }
  // Leaves: a thin tilted blade, its tip kept inside the footprint.
  const blade = clamp(H * 0.008, 0.6, 1.6)
  const leaf = (angle: number, y: number, len: number, wid: number, tilt: number, col: string) => {
    const dist = Math.max(0, m / 2 - 0.6 - Math.cos(tilt) * len * 0.5)
    const ey = Math.cos(tilt) * blade + Math.sin(tilt) * len
    const mid = y + Math.sin(tilt) * len * 0.5
    cyl(c, Math.sin(angle) * dist, mid - ey / 2, Math.cos(angle) * dist, wid, blade, len, col,
      { rotationX: -tilt, rotationY: angle })
  }
  const tiers = [
    { y: 0.44, n: 6, len: 0.46, tilt: 0.3, col: s.dark },
    { y: 0.6, n: 5, len: 0.42, tilt: 0.6, col: s.base },
    { y: 0.74, n: 4, len: 0.34, tilt: 0.9, col: s.light },
  ]
  tiers.forEach((t, i) => {
    const len = Math.min(m * t.len, H * 0.34)
    for (let k = 0; k < t.n; k++) {
      const ang = ((k + i * 0.5) / t.n) * Math.PI * 2 + i * 0.6
      leaf(ang, H * t.y, len * (k % 2 ? 0.86 : 1), clamp(len * 0.45, 1.5, 12), t.tilt + (k % 2) * 0.15,
        k % 3 === 0 ? s.light : t.col)
    }
  })
  // 2 upright leaves close the plant at the top.
  const topLen = Math.min(m * 0.34, H * 0.2), topW = clamp(m * 0.12, 1.5, 8)
  leaf(0.6, H * 0.9, topLen, topW, 1.35, s.light)
  leaf(3.8, H * 0.87, topLen * 0.9, topW, 1.45, s.base)
}

/** Builders of this group, keyed by model id. */
export const LIVING_BUILDERS = {
  ottoman, recliner, chaiseLongue, piano, grandPiano, fireplace, tv, radiator, plant,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
