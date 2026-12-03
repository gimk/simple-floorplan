// Bedroom, bathroom and office 3D builders: bunk bed, dressing table, changing table, mirror wardrobe,
// bidet, towel rail, vanity unit, corner bath, walk-in shower screen, L-desk, monitor and filing cabinet.
import { box, cyl, rbox, span, clamp, shade, FR, GLASS_COLOR, LIGHT_COLOR, MIN_SIZE, MIRROR_COLOR, type Ctx, type Shades } from '../furnitureSolids'

/**
 * Bunk bed: 4 corner posts, two bunk frames with side rails, a bed base board and a mattress per
 * bunk, a pillow at the head end (+z), a guard rail (top and bottom rail plus 3 spindles) on each
 * long side of the upper bunk, and a ladder (2 stiles, 4 rungs) at the foot end (-z).
 */
function bunkBed(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const post = clamp(Math.min(W, D) * 0.045, 3, 8)
  const ft = clamp(H * 0.022, 2, 5) // side rail height
  const railT = Math.max(2.2, post * 0.75) // side rail thickness
  const mh = clamp(H * 0.075, 5, 14) // mattress thickness
  const bt = Math.min(1.5, H * 0.02) // bed base board
  const ix0 = -W / 2 + post, ix1 = W / 2 - post, iz0 = -D / 2 + post, iz1 = D / 2 - post
  const lowY = clamp(H * 0.18, 10, 45)
  const upY = Math.max(lowY + ft + mh + H * 0.2, H - mh - bt - clamp(H * 0.16, 18, 40))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - post / 2), 0, sz * (D / 2 - post / 2), post, H, post, s.dark)
  }
  for (const y of [lowY, upY]) {
    for (const sx of [-1, 1]) {
      span(c, sx * (W / 2 - post / 2) - railT / 2, sx * (W / 2 - post / 2) + railT / 2, y - ft, y, iz0, iz1, s.base)
    }
    span(c, ix0, ix1, y, y + bt, iz0, iz1, s.deep) // bed base board
    span(c, ix0 + 1, ix1 - 1, y + bt, y + bt + mh, iz0 + 1, iz1 - 1, s.light) // mattress
  }
  // Pillow(s) at the head end (+z), on both bunks.
  const pw = Math.min(52, (W - 2 * post - 6) / 2), pd = Math.min(34, D * 0.17)
  const ph = clamp(mh * 0.6, 3, 9), pz = iz1 - 2 - pd / 2
  for (const y of [lowY + bt + mh, upY + bt + mh]) {
    if (W - 2 * post >= 96) {
      for (const sx of [-1, 1]) box(c, sx * (pw / 2 + 2), y, pz, pw, ph, pd, shade(s.base, 1.45))
    } else {
      box(c, 0, y, pz, Math.min(W - 2 * post - 8, 60), ph, pd, shade(s.base, 1.45))
    }
  }
  // Guard rail on both long sides of the upper bunk: bottom rail, top rail and 3 spindles.
  const matTop = upY + bt + mh
  const railH = clamp(H * 0.13, 12, 32)
  const railTop = Math.min(H, matTop + railH)
  const lowT = Math.max(1.5, (railTop - matTop) * 0.16), spin = Math.max(1.6, post * 0.45)
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - post / 2)
    box(c, x, matTop, 0, railT, lowT, iz1 - iz0, s.base)
    box(c, x, railTop - lowT * 1.4, 0, railT, lowT * 1.4, iz1 - iz0, s.base)
    for (const k of [-1, 0, 1]) {
      box(c, x, matTop + lowT, k * (iz1 - iz0) * 0.33, spin, railTop - lowT * 1.4 - matTop - lowT, spin, s.dark)
    }
  }
  // Ladder at the foot end (-z), where the guard rails leave a gap: 2 stiles and 4 rungs.
  const lt = Math.max(2, post * 0.5), lw = Math.min(W - 2 * post, clamp(W * 0.45, 20, 46))
  const lz = -D / 2 + post / 2
  const lTop = Math.min(H, matTop + clamp(H * 0.04, 2, 8))
  for (const sx of [-1, 1]) cyl(c, sx * lw / 2, 0, lz, lt, lTop, lt, s.dark)
  for (let i = 1; i <= 4; i++) {
    const y = (lTop * i) / 5 - lt * 0.35
    box(c, 0, y, lz, Math.max(1, lw - lt), lt * 0.7, lt * 0.9, s.metal)
  }
}

/**
 * Dressing table: a top at about 75 cm on 4 legs, a front apron with 2 drawers and 2 knobs, side and
 * back aprons, and a framed mirror standing on the top at the back (+z) up to the item height.
 */
function dressingTable(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = clamp(H * 0.028, 2, 4) // top thickness
  const topY = clamp(H * 0.53, H * 0.3, H * 0.62)
  const leg = clamp(Math.min(W, D) * 0.07, 2.5, 7), ins = leg / 2 + 1
  box(c, 0, topY - t, 0, W, t, D, s.base) // top
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - ins), 0, sz * (D / 2 - ins), leg, topY - t, leg, s.dark)
  }
  // Front apron with 2 drawer fronts and a knob each, plus the side and back aprons.
  const dh = clamp(topY * 0.2, 4, 16), apY = topY - t - dh
  const aw = (W - 2 * leg - 6) / 2
  const kp = clamp(dh * 0.16, 1, 2.5) // how far a knob stands proud of the drawer front
  const fzf = -D / 2 + kp // front face of the drawer fronts
  span(c, -W / 2 + leg + 1, W / 2 - leg - 1, apY, topY - t, fzf, fzf + FR, s.base)
  for (const sx of [-1, 1]) {
    const cx = sx * (aw / 2 + 1.5)
    span(c, cx - aw / 2 + 0.8, cx + aw / 2 - 0.8, apY + 1, topY - t - 1, fzf - 0.6, fzf, s.light)
    const kd = clamp(dh * 0.26, 1.2, 4)
    cyl(c, cx, apY + dh / 2 - kd / 2, -D / 2 + kp / 2, kd, kp, kd, s.metal, { rotationX: Math.PI / 2 })
  }
  for (const sx of [-1, 1]) span(c, sx * (W / 2 - 1) - FR / 2, sx * (W / 2 - 1) + FR / 2, apY, topY - t, fzf - 0.6, D / 2 - 1, s.base)
  span(c, -W / 2 + leg, W / 2 - leg, apY, topY - t, D / 2 - FR - 0.6, D / 2 - 0.6, s.base)
  // Framed mirror on the back of the top: 2 side, top and bottom frame bars round a metal panel.
  const mH = H - topY
  if (mH > 4) {
    const mW = Math.min(W * 0.88, 90), fw = clamp(mW * 0.045, 2, 4.5), fd = clamp(D * 0.08, 2, 4)
    const mz = D / 2 - 1 - fd / 2, x0 = -mW / 2, x1 = mW / 2
    for (const sx of [-1, 1]) span(c, sx === -1 ? x0 : x1 - fw, sx === -1 ? x0 + fw : x1, topY, H, mz - fd / 2, mz + fd / 2, s.dark)
    span(c, x0, x1, H - fw, H, mz - fd / 2, mz + fd / 2, s.dark)
    span(c, x0, x1, topY, topY + fw, mz - fd / 2, mz + fd / 2, s.dark)
    span(c, x0 + fw, x1 - fw, topY + fw, H - fw, mz - fd / 2 - 0.4, mz + fd / 2, MIRROR_COLOR, { mirror: true })
    // 2 small feet that hold the mirror frame on the top.
    for (const sx of [-1, 1]) box(c, sx * mW * 0.35, topY, mz - fd, fw * 1.6, fw, fd * 1.2, s.dark)
  }
}

/**
 * Changing table: 4 castors, a chest carcass with 3 drawer fronts and bar pulls, a recessed padded
 * mat on top, and a raised rim round the back, both sides and a low lip at the front (-z).
 */
function changingTable(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const caster = clamp(Math.min(W, D) * 0.08, 2, 6)
  const rimH = clamp(H * 0.1, 4, 15)
  const padH = clamp(H * 0.05, 2, 6)
  const bot = caster, top = Math.max(bot + 8, H - rimH)
  const ct = Math.max(1, Math.min(caster * 0.6, 2.5)) // castor plate
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cyl(c, sx * (W / 2 - caster / 2 - 2), 0, sz * (D / 2 - caster / 2 - 2), caster, bot, caster, s.dark)
    box(c, sx * (W / 2 - caster - 2), bot - ct, sz * (D / 2 - caster - 2), ct * 2, ct, ct * 2, s.dark)
  }
  const hp = clamp(D * 0.04, 0.6, 2) // the drawer fronts sit a little behind the front plane
  const fz = -D / 2 + hp
  span(c, -W / 2, W / 2, bot, top, fz + FR, D / 2, s.base) // carcass
  const n = 3, gap = clamp(H * 0.012, 0.5, 2)
  const dh = Math.max(2, (top - bot - (n + 1) * gap) / n)
  const barW = clamp(W * 0.34, 6, 30), barT = clamp(hp * 0.6, 0.5, 1.2)
  for (let i = 0; i < n; i++) {
    const y0 = bot + gap + i * (dh + gap)
    span(c, -W / 2 + 1, W / 2 - 1, y0, y0 + dh, fz, fz + FR, s.light)
    box(c, 0, y0 + dh / 2 - barT * 0.6, -D / 2 + hp / 2, barW, barT * 1.2, hp, s.metal)
  }
  // Padded mat, then the rim: back and both sides up to H, a low lip at the front.
  const pw = Math.max(4, W - W * 0.18), pd = Math.max(4, D - D * 0.34)
  rbox(c, 0, top, -D * 0.02, pw, padH, pd, s.light, [padH, padH, padH, padH])
  const rt = clamp(Math.min(W, D) * 0.06, 1.5, 5)
  box(c, 0, top, D / 2 - rt / 2, W, H - top, rt, s.base)
  for (const sx of [-1, 1]) box(c, sx * (W / 2 - rt / 2), top, -D * 0.02, rt, H - top, D - rt, s.base)
  box(c, 0, top, -D / 2 + rt / 2, W, (H - top) * 0.45, rt, s.base)
}

/**
 * Mirror wardrobe: a recessed plinth, a tall carcass, a top slab and 2 (3 when wide) hinged doors.
 * Each door is a light slab with a mirror face inset from its edges, plus an upright bar handle
 * (a bar and 2 standoffs) near the door edge closest to the middle of the front (-z).
 */
function mirrorWardrobe(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const ph = clamp(H * 0.035, 2, 9) // plinth
  const tt = clamp(H * 0.016, 1.2, 3) // top slab
  const hp = clamp(D * 0.04, 0.8, 2.5) // how far the handles stand proud
  const fz = -D / 2 + hp // front face of the doors
  const top = Math.max(ph + 12, H - tt)
  box(c, 0, 0, FR / 2 + 1.5, Math.max(4, W - 6), ph, Math.max(4, D - FR - 3), s.dark) // plinth
  span(c, -W / 2, W / 2, ph, top, fz + FR, D / 2, s.base) // carcass
  box(c, 0, top, 0, W, H - top, D, s.base) // top slab
  const n = W >= 140 ? 3 : 2
  const dw = W / n, gap = clamp(W * 0.006, 0.3, 1.2)
  const mIn = clamp(dw * 0.11, 1.5, 6) // width of the door frame around the mirror
  const barH = clamp(H * 0.16, 12, 45), bt = clamp(hp * 0.5, 0.5, 1.2)
  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + dw * i + gap, x1 = x0 + dw - 2 * gap, cx = (x0 + x1) / 2
    span(c, x0, x1, ph + gap, top - gap, fz, fz + FR, s.light) // door slab
    span(c, x0 + mIn, x1 - mIn, ph + mIn, top - mIn, fz - 0.3, fz, MIRROR_COLOR, { mirror: true }) // mirror face
    // Upright pull at the edge nearest the middle of the front.
    const hx = cx < 0 ? x1 - mIn * 0.4 : x0 + mIn * 0.4
    const hy = ph + (top - ph) * 0.42
    box(c, hx, hy, -D / 2 + bt / 2, 1.6, barH, bt, s.metal)
    for (const y of [hy - 2, hy + barH - 3]) {
      box(c, hx, y, (-D / 2 + bt + fz) / 2, 1.3, 3, Math.max(0.3, hp - bt), s.metal)
    }
  }
}

/**
 * Bidet: a narrow pedestal under a rounded ceramic bowl, a recessed basin (its floor well below the
 * rim) with a metal waste, a wide rim deck at the back (+z) and a small mixer tap on it. The room for
 * the tap is taken from the top of the item, so the rim stays below the item height. The front is -z.
 */
function bidet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const tapRoom = clamp(H * 0.2, 3, 12) // free height above the rim for the mixer tap
  const rimTop = Math.max(4, H - tapRoom)
  const baseY = clamp(rimTop * 0.4, 2, rimTop * 0.6) // top of the pedestal
  const bowlTop = Math.max(baseY + 1, rimTop - clamp(rimTop * 0.32, 3, 12)) // basin floor
  const t = clamp(m * 0.07, 1.2, 3) // ceramic wall thickness
  const r = clamp(m * 0.25, 1, 14) // bowl corner radius
  const deck = Math.min(clamp(D * 0.18, 3, 14), D * 0.4) // rim deck at the back, for the tap
  // Pedestal (inset) and the bowl body above it.
  rbox(c, 0, 0, D * 0.06, W * 0.5, baseY, D * 0.5, s.base, [2, 2, 2, 2])
  rbox(c, 0, baseY, 0, W, bowlTop - baseY, D, s.light, [r, r, r, r])
  // Recessed basin floor, then the rim ring: back deck, both sides and the front band.
  const fz0 = (t - deck) / 2
  rbox(c, 0, bowlTop, fz0, Math.max(2, W - 2 * t), Math.max(0.6, rimTop * 0.04), Math.max(2, D - t - deck), s.base, [r * 0.7, r * 0.7, r * 0.7, r * 0.7])
  span(c, -W / 2, W / 2, bowlTop, rimTop, D / 2 - deck, D / 2, s.light)
  span(c, -W / 2, -W / 2 + t, bowlTop, rimTop, -D / 2 + t, D / 2 - deck, s.light)
  span(c, W / 2 - t, W / 2, bowlTop, rimTop, -D / 2 + t, D / 2 - deck, s.light)
  span(c, -W / 2, W / 2, bowlTop, rimTop, -D / 2, -D / 2 + t, s.light)
  // Metal waste on the basin floor.
  const waste = clamp(m * 0.16, 2, 7)
  cyl(c, 0, bowlTop + Math.max(0.6, rimTop * 0.04), fz0, waste, 0.6, waste, s.metal)
  // Mixer tap on the back deck: base plate, column, spout toward the basin and a lever handle.
  const tz = D / 2 - deck / 2, colTop = Math.max(rimTop + 1, H - Math.max(1, tapRoom * 0.15))
  cyl(c, 0, rimTop, tz, Math.min(4, W * 0.14), Math.min(1.5, H - rimTop), Math.min(4, W * 0.14), s.metal)
  cyl(c, 0, rimTop, tz, 2.4, colTop - rimTop, 2.4, s.metal)
  box(c, 0, colTop - 1.8, tz - clamp(D * 0.13, 2, 7), 1.6, 1.8, Math.max(2, clamp(D * 0.2, 3, 10)), s.metal)
  box(c, 2, colTop - Math.max(2.5, (colTop - rimTop) * 0.55), tz, 3.2, 1.2, 1.4, s.metal)
}

/**
 * Heated towel rail on the wall at +z: two vertical collector tubes, a ladder of horizontal bars
 * between them, two wall brackets per side that reach back to the wall, and a valve at the bottom
 * right of one tube.
 */
function towelRail(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const tube = clamp(W * 0.06, 1.6, 4) // collector tube diameter
  const x = Math.max(tube / 2, W / 2 - tube / 2 - 0.4) // tube centres
  const bar = clamp(tube * 0.72, 1.1, 2.6)
  const zT = -D / 2 + tube / 2 + Math.min(2, D * 0.2) // the tubes stand in front of the wall
  const y0 = H * 0.05, y1 = H * 0.95
  for (const sx of [-1, 1]) cyl(c, sx * x, 0, zT, tube, H, tube, s.metal)
  const n = clamp(Math.round(H / 7), 6, 14)
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? (y0 + y1) / 2 : y0 + ((y1 - y0) * i) / (n - 1)
    box(c, 0, y - bar / 2, zT, 2 * x, bar, bar, s.metal)
  }
  // Wall brackets: a plate per side at the top and the bottom, from the tube back to the wall.
  const bw = clamp(tube * 1.3, 1.6, 4), bh = clamp(H * 0.03, 1.5, 3)
  const bz0 = Math.min(D / 2 - 0.5, zT + tube / 2)
  if (D / 2 - bz0 > 0.5) {
    for (const sx of [-1, 1]) for (const y of [H * 0.12, H * 0.88]) {
      box(c, sx * x, y - bh / 2, (bz0 + D / 2) / 2, bw, bh, D / 2 - bz0, s.dark)
    }
  }
  // Thermostatic valve: a body and a knob at the bottom right, facing -z.
  const vd = clamp(tube * 1.1, 1.8, 4.5)
  cyl(c, x, Math.max(0, H * 0.06 - vd / 2), zT, vd, Math.min(2, D * 0.3), vd, s.dark, { rotationX: Math.PI / 2 })
  cyl(c, x, Math.max(0, H * 0.06 - vd / 2), zT - Math.min(1.5, D * 0.2), vd * 0.45, 1, vd * 0.45, s.metal, { rotationX: Math.PI / 2 })
}

/**
 * Vanity unit: a recessed plinth, a cabinet with 2 door fronts and upright pulls, a worktop with a
 * bowl-sized hole, an inset metal bowl (4 thin walls, a floor and a waste) and a mixer tap on the back
 * deck. The worktop sits a little below the item height, so the tap stays inside the box.
 */
function vanityUnit(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const tapRoom = clamp(H * 0.12, 3, 14) // free height above the worktop for the tap
  const topY = Math.max(8, H - tapRoom)
  const topT = clamp(topY * 0.05, 2, 5) // worktop thickness
  const ph = Math.min(clamp(H * 0.08, 2.5, 8), Math.max(2, topY * 0.15))
  const bodyTop = Math.max(ph + 6, topY - topT)
  const hp = clamp(D * 0.045, 0.8, 2.4) // how far the pulls stand proud
  const fz = -D / 2 + hp // front face of the door fronts
  box(c, 0, 0, FR / 2 + 1.5, Math.max(4, W - 6), ph, Math.max(4, D - FR - 3), s.dark) // plinth
  span(c, -W / 2, W / 2, ph, bodyTop, fz + FR, D / 2, s.base) // carcass
  // Two door fronts with an upright pull near the middle of the front.
  const gap = clamp(W * 0.006, 0.4, 1.2), dw = W / 2, pullH = Math.min(18, (bodyTop - ph) * 0.4)
  for (let i = 0; i < 2; i++) {
    const x0 = -W / 2 + dw * i + gap, x1 = x0 + dw - 2 * gap, cx = (x0 + x1) / 2
    span(c, x0, x1, ph + gap, bodyTop - gap, fz, fz + FR, s.light)
    const hx = cx < 0 ? x1 - 3 : x0 + 3
    box(c, hx, (ph + bodyTop) / 2 - pullH / 2, -D / 2 + hp / 2, 1.6, pullH, hp, s.metal)
  }
  // Worktop as 4 slabs round the bowl hole: front strip, back deck, and both side strips.
  const hx = Math.min(W * 0.34, 28)
  const hz0 = -D / 2 + Math.max(4, D * 0.16), hz1 = Math.max(hz0 + 4, D / 2 - Math.max(6, D * 0.28))
  span(c, -W / 2, W / 2, topY - topT, topY, -D / 2, hz0, s.light)
  span(c, -W / 2, W / 2, topY - topT, topY, hz1, D / 2, s.light)
  span(c, -W / 2, -hx, topY - topT, topY, hz0, hz1, s.light)
  span(c, hx, W / 2, topY - topT, topY, hz0, hz1, s.light)
  // Inset bowl under the hole: 4 thin walls, a floor plate and a metal waste.
  const bowlBot = Math.max(ph + 2, topY - clamp(topY * 0.24, 8, 20))
  const wt = Math.max(0.6, Math.min(1.2, Math.min(hx, (hz1 - hz0) / 2) * 0.3))
  span(c, -hx, hx, bowlBot, topY, hz0, hz0 + wt, s.metal)
  span(c, -hx, hx, bowlBot, topY, hz1 - wt, hz1, s.metal)
  span(c, -hx, -hx + wt, bowlBot, topY, hz0 + wt, hz1 - wt, s.metal)
  span(c, hx - wt, hx, bowlBot, topY, hz0 + wt, hz1 - wt, s.metal)
  span(c, -hx + wt, hx - wt, bowlBot, bowlBot + wt, hz0 + wt, hz1 - wt, s.deep)
  cyl(c, 0, bowlBot + wt, (hz0 + hz1) / 2, 4.5, 0.3, 4.5, s.metal)
  // Mixer tap on the back deck: base plate, column, spout toward the bowl and a lever handle.
  const tz = (hz1 + D / 2) / 2, rise = Math.max(2, H - topY - Math.max(1, tapRoom * 0.2))
  cyl(c, 0, topY, tz, Math.min(4, W * 0.06), Math.min(1.5, H - topY), Math.min(4, W * 0.06), s.metal)
  cyl(c, 0, topY, tz, 2.6, rise, 2.6, s.metal)
  const spoutY = topY + rise - 1.8
  box(c, 0, spoutY, tz - Math.max(3, D * 0.05), 2, 1.8, Math.max(5, D * 0.12), s.metal)
  box(c, 2, topY + rise * 0.5, tz, 3.2, 1.2, 1.4, s.metal)
}

/**
 * Corner bath with the wall sides at the back (+z) and the left (-x): a solid lower shell whose
 * front-right corner is curved, a rim ring (4 straight bands and 3 chords round the curve), a
 * recessed interior floor with a metal waste, 3 whirlpool jets on the back wall and a filler column
 * with a spout in the back-left inside corner.
 */
function cornerBath(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const R = clamp(m * 0.3, 0, m / 2) // radius of the curved front-right corner
  const rt = Math.min(clamp(m * 0.05, 2.5, 7), Math.max(2.5, R * 0.6)) // rim width
  const floorY = clamp(H * 0.28, 3, H * 0.6) // height of the interior floor
  const rimH = Math.max(1, H - floorY)
  const hx = W / 2, hz = D / 2
  // Solid lower shell, curved at the front-right corner.
  rbox(c, 0, 0, 0, W, floorY, D, s.base, [0, R, 0, 0])
  // Rim ring: back, left, front and right straight bands (the front and right ones stop at the curve).
  span(c, -hx, hx, floorY, H, hz - rt, hz, s.base)
  span(c, -hx, -hx + rt, floorY, H, -hz, hz - rt, s.base)
  span(c, -hx, hx - R + rt * 0.5, floorY, H, -hz, -hz + rt, s.base)
  span(c, hx - rt, hx, floorY, H, -hz + R - rt * 0.5, hz - rt, s.base)
  // The curve is 3 chords round the arc, so the rim still reads as one band from above.
  const rm = Math.max(rt, R - rt), n = 3
  for (let k = 0; k < n; k++) {
    const phi = (Math.PI * (k + 0.5)) / (2 * n)
    const len = 2 * rm * Math.tan(Math.PI / (4 * n)) + rt * 0.5
    box(c, hx - R + rm * Math.cos(phi), floorY, -hz + R - rm * Math.sin(phi), len, rimH, rt, s.base, {
      rotationY: phi + Math.PI / 2,
    })
  }
  // Recessed interior floor (lighter), the waste and 3 whirlpool jets on the inner face of the back wall.
  const iw = Math.max(2, W - 2 * rt), id = Math.max(2, D - 2 * rt)
  rbox(c, 0, floorY, 0, iw, 1, id, s.light, [0, Math.max(0, R - rt), 0, 0])
  const waste = clamp(m * 0.05, 1.5, 7)
  cyl(c, 0, floorY + 1, 0, waste, 0.6, waste, s.metal)
  const jet = clamp(m * 0.045, 1.4, 4)
  for (const k of [-1, 0, 1]) {
    cyl(c, k * iw * 0.25, floorY + rimH * 0.4 - jet / 2, hz - rt - 0.2, jet, 0.6, jet, s.metal, { rotationX: Math.PI / 2 })
  }
  // Chrome filler in the back-left inside corner: a column and a spout that points to the tub centre.
  const off = clamp(m * 0.05, 2.5, 7)
  const tx = -hx + rt + off, tz = hz - rt - off
  const colTop = Math.max(floorY + 3, H - 2)
  cyl(c, tx, floorY + 1, tz, 2.2, colTop - floorY - 1, 2.2, s.metal)
  box(c, tx + off * 0.9, colTop - 2, tz, off * 1.8, 1.6, 1.6, s.metal)
}

/**
 * Walk-in shower screen: a glass panel with a wall profile at -x, a floor channel, a top cap, a
 * stabilizer arm back to the wall (+z), a dark seal strip at the free end and a vertical handle bar
 * with two brackets. The open side is +x.
 */
function showerScreen(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const gt = clamp(D * 0.22, 0.4, 1.2) // glass thickness
  const gz = -D * 0.1 // the glass sits a little in front of the middle
  const pw = clamp(W * 0.045, 2, 5) // wall profile width
  const mt = Math.max(gt * 2, Math.min(D, 3)) // profile thickness
  const gx0 = -W / 2 + pw, gx1 = W / 2 - 0.2
  const gcx = (gx0 + gx1) / 2, gw = Math.max(2, gx1 - gx0)
  const y0 = Math.max(1, H * 0.015), y1 = H - Math.max(1, H * 0.01)
  box(c, gcx, y0, gz, gw, y1 - y0, gt, GLASS_COLOR, { translucent: true })
  box(c, -W / 2 + pw / 2, 0, gz, pw, H, mt, s.metal) // wall profile at -x
  box(c, gcx, 0, gz, gw + pw * 0.5, Math.max(1.5, H * 0.012), mt * 1.2, s.metal) // floor channel
  box(c, gcx, y1, gz, gw, H - y1, mt, s.metal) // top cap
  // Stabilizer arm from the top of the panel back to the wall.
  box(c, gcx, y1 - Math.max(2, H * 0.02), (gz + D / 2) / 2, clamp(W * 0.02, 1.5, 3), Math.max(1.2, H * 0.012), Math.max(1, D / 2 - gz), s.metal)
  // Dark seal strip on the free end edge.
  box(c, gx1 - 0.4, y0, gz, 1, y1 - y0, gt * 1.5, s.dark)
  // Vertical handle bar on the front face of the glass, near the free end, with 2 brackets.
  const bar = clamp(D * 0.3, 0.8, 3), barH = clamp(H * 0.14, 8, 40)
  const hx = W / 2 - clamp(W * 0.1, 4, 14), hy = H * 0.45, hcz = -D / 2 + bar / 2
  box(c, hx, hy, hcz, bar, barH, bar, s.metal)
  for (const y of [hy - 1, hy + barH - 1.5]) box(c, hx, y, hcz, bar * 1.9, 2.5, bar * 1.3, s.metal)
}

/**
 * L-shaped desk: a main top along the back (+z), a return top along -x, 4 square legs, a modesty
 * panel under the back edge, a 3-drawer pedestal under the right end and a cable grommet in the top.
 */
function lDesk(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = clamp(H * 0.045, 1.8, 4) // top thickness
  const md = clamp(D * 0.42, Math.min(20, D), D) // depth of the back run
  const rw = clamp(W * 0.36, Math.min(20, W), W) // width of the return
  const topY = Math.max(1, H - t)
  const leg = clamp(Math.min(W, D) * 0.035, 2.5, 7), ins = leg / 2 + 1
  const mz0 = D / 2 - md // front edge of the back run
  span(c, -W / 2, W / 2, topY, H, mz0, D / 2, s.base) // main top
  span(c, -W / 2, -W / 2 + rw, topY, H, -D / 2, mz0, s.base) // return top
  // 4 legs: the pedestal below the right end carries the fifth corner.
  const spots: [number, number][] = [
    [-W / 2 + ins, D / 2 - ins],
    [-W / 2 + ins, -D / 2 + ins],
    [-W / 2 + rw - ins, mz0 + ins],
    [W / 2 - ins, mz0 + ins],
  ]
  for (const [x, z] of spots) box(c, x, 0, z, leg, topY, leg, s.dark)
  // Modesty panel under the back edge, between the back-left leg and the pedestal.
  const mpH = Math.min(topY * 0.45, H * 0.3)
  span(c, -W / 2 + rw, W / 2 - 6, topY - mpH, topY - 1, D / 2 - 4, D / 2 - 2.5, s.deep)
  // Drawer pedestal under the right end of the main top: body, 3 fronts and 3 bar pulls.
  const pw = clamp(W * 0.26, 18, Math.max(18, W * 0.4)), pd = Math.max(12, Math.min(md - 3, D * 0.5))
  const px = Math.min(W / 2 - pw / 2 - 1, W / 2 - ins)
  const ph = Math.max(2, topY - 2)
  const fz = mz0 + 0.6 // front plane of the drawer fronts, set back from the desk edge
  box(c, px, 0, fz + FR + pd / 2, pw, ph, pd, s.dark)
  const gap = clamp(ph * 0.02, 0.5, 1.5)
  const dh = (ph - 4 * gap) / 3, barW = Math.min(pw * 0.5, 22)
  for (let i = 0; i < 3; i++) {
    const y0 = gap + i * (dh + gap)
    span(c, px - pw / 2 + 1, px + pw / 2 - 1, y0, y0 + dh, fz, fz + FR, s.light)
    box(c, px, y0 + dh / 2 - 0.8, fz - 0.4, barW, 1.6, 0.8, s.metal)
  }
  // Cable grommet in the top, near the back edge.
  const gz = Math.max(mz0 + 2, D / 2 - md * 0.45)
  cyl(c, -W / 2 + rw + clamp(W * 0.08, 6, 15), H - 0.6, gz, clamp(Math.min(W, D) * 0.06, 3, 8), 0.6, clamp(Math.min(W, D) * 0.06, 3, 8), s.deep)
}

/**
 * Computer monitor: a flat panel (housing, dark screen and a bezel border) on a neck that leans back
 * to a foot plate, with a hinge block at the panel bottom and a small power LED. The screen faces -z.
 */
function monitor(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const bt = clamp(H * 0.04, 0.6, 2.5) // foot plate thickness
  const pw = W * 0.94 // panel width
  const panelH = Math.max(4, Math.min(H * 0.66, pw / 1.55)) // 16:9-ish panel with a chin
  const pd = clamp(D * 0.14, 1, 3.5) // panel thickness
  const y0 = H - panelH // bottom of the panel
  const pcz = -D * 0.1 // the panel sits towards the front
  const neckH = Math.max(1, y0 - bt)
  const bz = clamp(pw * 0.03, 0.6, 2.5) // bezel width
  // Foot plate, neck (a wider foot and a slim column) and the hinge block at the panel bottom.
  const fd = Math.max(3, D * 0.7), fw = Math.max(4, pw * 0.6)
  rbox(c, 0, 0, D * 0.05, fw, bt, fd, s.deep, [bt / 2, bt / 2, bt / 2, bt / 2])
  const nw = Math.max(2, W * 0.1), nd = Math.max(1.2, D * 0.16)
  box(c, 0, bt, D * 0.1, nw * 1.7, Math.min(neckH, H * 0.12), nd * 1.5, s.base) // neck foot
  box(c, 0, bt, D * 0.12, nw, neckH, nd, s.base) // neck column
  box(c, 0, y0 - Math.min(H * 0.05, 2.5), D * 0.02, nw * 1.5, Math.min(H * 0.05, 2.5) + 1, nd * 2, s.dark)
  // Panel: housing, then the dark screen proud of the front face, so the border reads as a bezel.
  box(c, 0, y0, pcz, pw, panelH, pd, s.base)
  box(c, 0, y0 + bz * 1.4, pcz - pd / 2 - 0.2, Math.max(2, pw - 2 * bz), Math.max(1, panelH - bz * 2.4 - 2.5), 0.4, s.deep)
  // Power LED in the chin, bottom right.
  cyl(c, pw * 0.35, y0 + Math.max(0.4, bz * 0.5), pcz - pd / 2 - 0.25, 1.1, 0.3, 1.1, LIGHT_COLOR, { rotationX: Math.PI / 2, emissive: true })
}

/**
 * Metal filing cabinet: a recessed plinth, the carcass, an overhanging top slab and 3 (4 when tall)
 * drawer fronts. Each front has a bar pull that stands 1.5 cm proud, a label holder above it and a
 * key lock on the top drawer. The front is -z.
 */
function filingCabinet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const ph = clamp(H * 0.05, 2.5, 8) // plinth height
  const tt = clamp(H * 0.03, 1.2, 3) // top slab
  const gap = clamp(H * 0.012, 0.6, 2) // gap between two drawer fronts
  const hp = Math.min(clamp(Math.min(D, W) * 0.04, 0.8, 2), D * 0.1) // how far a pull stands proud
  const fz = -D / 2 + hp // front face of the drawer fronts
  const n = H >= 120 ? 4 : 3
  const bodyTop = Math.max(ph + n * gap + 4, H - tt)
  box(c, 0, 0, FR / 2 + 1.5, Math.max(4, W - 6), ph, Math.max(4, D - FR - 3), s.dark) // plinth
  span(c, -W / 2, W / 2, ph, bodyTop, fz + FR, D / 2, s.base) // carcass
  const side = clamp(W * 0.025, 0.6, 1.5)
  span(c, -W / 2, -W / 2 + side, ph, bodyTop, fz, fz + FR, s.dark) // visible side posts
  span(c, W / 2 - side, W / 2, ph, bodyTop, fz, fz + FR, s.dark)
  box(c, 0, bodyTop, 0, W, H - bodyTop, D, s.light) // top slab, overhangs the fronts
  const h = Math.max(2, (bodyTop - ph - (n + 1) * gap) / n)
  const barW = clamp(W * 0.5, 5, 26), labelW = clamp(W * 0.46, 4, 22)
  const pullH = Math.min(4.5, Math.max(1.6, h * 0.22)), pullT = clamp(hp * 0.7, 0.6, 1.2)
  for (let i = 0; i < n; i++) {
    const y0 = ph + gap + i * (h + gap)
    span(c, -W / 2 + side, W / 2 - side, y0, y0 + h, fz, fz + FR, s.light) // drawer front
    // A recessed panel line, a label holder above the pull, then the pull: 2 posts and 1 bar.
    span(c, -W / 2 + side + 2, W / 2 - side - 2, y0 + h * 0.55, y0 + h * 0.55 + 0.4, fz - 0.2, fz, s.deep)
    box(c, 0, y0 + h * 0.68, fz - 0.25, labelW, Math.min(3.2, h * 0.16), 0.3, s.metal)
    const py = y0 + h * 0.3
    const bd = Math.max(0.4, hp - pullT) // standoff depth: the bar stays in front of the standoffs
    for (const sx of [-1, 1]) box(c, sx * (barW / 2 - pullT / 2), py, -D / 2 + pullT + bd / 2, pullT, pullH, bd, s.metal)
    box(c, 0, py + pullH * 0.5 - pullT / 2, -D / 2 + pullT / 2, barW, pullT, pullT, s.metal)
    // Key lock on the top drawer: a small dark disc on the face.
    if (i === n - 1) cyl(c, 0, y0 + h * 0.86 - 1, fz - 0.7, 2, 1.4, 2, s.deep, { rotationX: Math.PI / 2 })
  }
}

/** Builders of this group, keyed by model id. */
/** Toy chest: short feet, a trimmed wooden box with recessed front panels (-z), side carry handles,
 *  an overhanging lid with a front notch and clasp, two back hinges (+z) and a few toys on the lid. */
function toyChest(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const toyH = clamp(H * 0.2, 4, 14)
  const lt = clamp(H * 0.07, 3, 5) // lid thickness
  const fh = clamp(H * 0.07, 2.5, 5) // foot height
  const lidTop = H - toyH
  const lidY0 = lidTop - lt
  const ins = clamp(W * 0.04, 2, 4), insZ = clamp(D * 0.04, 2, 3)
  const bx = W / 2 - ins, bz = D / 2 - insZ // half size of the body
  const bh = lidY0 - fh
  // Feet at the four corners.
  const fw = clamp(Math.min(W, D) * 0.08, 3, 6)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (bx - fw / 2), 0, sz * (bz - fw / 2), fw, fh, fw, s.dark)
  }
  // Main body, corner posts and front rails.
  span(c, -bx, bx, fh, lidY0, -bz, bz, s.base)
  const pw = clamp(Math.min(W, D) * 0.06, 2.5, 5)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (bx - pw / 2 + 0.6), fh, sz * (bz - pw / 2 + 0.6), pw, bh, pw, s.dark)
  }
  const iw = 2 * (bx - pw)
  const rh = clamp(bh * 0.12, 2, 4)
  for (const y of [fh, lidY0 - rh]) box(c, 0, y, -bz, iw, rh, 1.2, s.dark)
  // Recessed front panels (two) and one panel on each end.
  const py0 = fh + rh + 1, ph = bh - 2 * rh - 2
  for (const sx of [-1, 1]) box(c, sx * iw / 4, py0, -bz, iw / 2 - 1.5, ph, 0.8, s.light)
  const sw = Math.max(4, 2 * (bz - pw) - 3)
  for (const sx of [-1, 1]) box(c, sx * bx, py0, 0, 0.8, ph, sw, s.light)
  // Side carry handles: two mounts and a grip bar on each end.
  const gt = 1.2, glen = clamp(D * 0.28, 8, 16)
  const gy = fh + bh * 0.62
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(c, sx * (bx + (ins - 0.2) / 2), gy - gt / 2, sz * (glen / 2 - 0.75), ins - 0.2, gt, 1.5, s.metal)
    cyl(c, sx * (W / 2 - 0.3 - gt / 2), gy - gt / 2, 0, gt, glen, gt, s.metal, { rotationX: Math.PI / 2 })
  }
  // Overhanging lid (a little short at the front for the notch), notch tab and clasp.
  span(c, -W / 2, W / 2, lidY0, lidTop, -D / 2 + 0.9, D / 2, s.base)
  box(c, 0, lidY0 + lt * 0.15, -D / 2 + 0.85, 14, lt * 0.7, 0.3, s.deep)
  const cy0 = Math.max(fh + 1, lidY0 - 6)
  box(c, 0, cy0, -bz - 0.6 - 0.3, 5, lidY0 + lt * 0.5 - cy0, 0.6, s.metal)
  box(c, 0, cy0 + 1, -bz - 0.6 - 0.75, 1.4, 2, 0.3, s.deep)
  // Two hinges along the back.
  for (const sx of [-1, 1]) box(c, sx * W * 0.3, lidY0 - 3, D / 2 - 0.6, 6, 3 + lt * 0.6, 1.2, s.metal)
  // Toys on the lid: 3 stacked blocks (left), a ball (right) and a small can (middle).
  const b = Math.min(toyH / 2, D * 0.14, W * 0.1)
  const lx = -W * 0.3
  box(c, lx - b * 0.55, lidTop, D * 0.05, b, b, b, s.deep)
  box(c, lx + b * 0.55, lidTop, D * 0.05, b, b, b, s.light)
  box(c, lx, lidTop + b, D * 0.05, b, b, b, s.dark, { rotationY: 0.35 })
  const d = Math.min(toyH * 0.9, D * 0.2, W * 0.12)
  rbox(c, W * 0.28, lidTop, -D * 0.05, d, d, d, shade(s.light, 1.25), [d / 2, d / 2, d / 2, d / 2])
  cyl(c, W * 0.08, lidTop, D * 0.08, b * 1.1, toyH * 0.7, b * 1.1, s.deep)
}

/**
 * Wall mirror: a thin back board over the full width and height at the back (+z), a frame of 4 bars at
 * the front (-z) and a mirror panel inside the frame, a little behind the front face of the bars.
 * Wall-mounted: the back edge sits on the wall, the elevation comes from the item.
 */
function wallMirror(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = Math.min(D * 0.4, clamp(Math.min(W, H) * 0.05, 0.6, 2)) // back board thickness
  const fw = clamp(Math.min(W, H) * 0.05, 1.5, 4) // frame bar width
  const fd = Math.min(2.5, Math.max(MIN_SIZE, D - t)) // frame bar depth
  const zBack0 = D / 2 - t // front face of the back board: the bars start here
  span(c, -W / 2, W / 2, 0, H, zBack0, D / 2, s.dark) // back board, full width and height
  const z0 = zBack0 - fd, z1 = zBack0 // the frame bars stand in front of the back board
  span(c, -W / 2, -W / 2 + fw, 0, H, z0, z1, s.base) // left bar
  span(c, W / 2 - fw, W / 2, 0, H, z0, z1, s.base) // right bar
  span(c, -W / 2 + fw, W / 2 - fw, H - fw, H, z0, z1, s.base) // top bar
  span(c, -W / 2 + fw, W / 2 - fw, 0, fw, z0, z1, s.base) // bottom bar
  // Mirror glass inside the frame, in front of the back board and a little behind the bar faces.
  const gt = Math.min(0.5, fd) // glass thickness
  span(c, -W / 2 + fw, W / 2 - fw, fw, H - fw, z0 + 0.2, z0 + 0.2 + gt, MIRROR_COLOR, { mirror: true })
}

/**
 * Round mirror: a hanging disc on the wall. A back plate, the frame disc and the mirror disc are
 * cylinders lying on X (their axis runs along z), centred at half the item height.
 */
function roundMirror(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const dia = Math.min(W, H) // diameter of the frame disc
  const fw = clamp(dia * 0.05, 1.5, 4) // frame width round the glass
  const glass = Math.max(2, dia - 2 * fw) // diameter of the glass and of the back plate
  const y0 = Math.max(0, H / 2 - dia / 2) // the frame disc is centred at half the item height
  const y0Glass = Math.max(0, H / 2 - glass / 2)
  const t = (k: number) => Math.max(MIN_SIZE, D * k)
  // Frame disc, then the mirror glass in front of it (-z), then a thin back plate at +z.
  cyl(c, 0, y0, D * 0.05, dia, t(0.4), dia, s.base, { rotationX: Math.PI / 2 })
  cyl(c, 0, y0Glass, -D * 0.3, glass, t(0.3), glass, MIRROR_COLOR, { rotationX: Math.PI / 2, mirror: true })
  cyl(c, 0, y0Glass, D * 0.35, glass, t(0.2), glass, s.dark, { rotationX: Math.PI / 2 })
}

/**
 * Floor mirror (cheval): 2 feet along z near the sides, 2 upright posts, a back board between them and
 * a framed mirror face at the front (-z). Vertical, centred on z = 0.
 */
function floorMirror(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const post = clamp(W * 0.04, 2, 5) // post section
  const px = W / 2 - post / 2
  const footLen = Math.max(post, D - 2), footT = Math.max(1.5, post * 0.7)
  const ft = clamp(D * 0.06, 1.2, 3) // foot thickness
  const frameY0 = clamp(H * 0.05, 4, 12), frameY1 = Math.max(frameY0 + 10, H - clamp(H * 0.02, 2, 6))
  const fw = clamp(Math.min(W, H) * 0.04, 2, 5) // frame bar width
  const bt = Math.max(MIN_SIZE, Math.min(D * 0.15, 1.5)) // back board thickness
  // 2 feet along z, then the 2 upright posts on them.
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - footT / 2 - 0.5), 0, 0, footT, ft, footLen, s.dark)
    box(c, sx * px, 0, 0, post, H, post, s.base)
  }
  // Back board between the posts, then the frame: top and bottom bars, and the mirror face.
  span(c, -px + post / 2, px - post / 2, frameY0, frameY1, -bt / 2, bt / 2, s.dark)
  span(c, -px + post / 2, px - post / 2, frameY0, frameY0 + fw, -bt / 2 - 0.4, bt / 2, s.base)
  span(c, -px + post / 2, px - post / 2, frameY1 - fw, frameY1, -bt / 2 - 0.4, bt / 2, s.base)
  span(c, -px + post / 2, px - post / 2, frameY0 + fw, frameY1 - fw, -bt / 2 - 0.4, -bt / 2, MIRROR_COLOR,
    { mirror: true })
}

export const ROOMS_BUILDERS = {
  bunkBed, dressingTable, changingTable, mirrorWardrobe, wallMirror, roundMirror, floorMirror, bidet, towelRail,
  vanityUnit, cornerBath, showerScreen, lDesk, monitor, filingCabinet, toyChest,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
