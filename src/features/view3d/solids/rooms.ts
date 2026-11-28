// Bedroom, bathroom and office 3D builders: bunk bed, dressing table, changing table, mirror wardrobe,
// bidet, towel rail, vanity unit, corner bath, walk-in shower screen, L-desk, monitor and filing cabinet.
import { box, cyl, rbox, span, clamp, shade, FR, GLASS_COLOR, type Ctx, type Radii, type Shades } from '../furnitureSolids'

/** Bunk bed: 4 posts, two frames with mattresses, guard rails on the upper bunk, ladder at +x near the front. */
function bunkBed(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const post = clamp(Math.min(W, D) * 0.045, 4, 7)
  const ft = clamp(H * 0.03, 3, 6) // frame thickness
  const mh = clamp(H * 0.08, 7, 14) // mattress thickness
  const lowY = Math.min(25, H * 0.2)
  const upY = clamp(H - 50, lowY + ft + mh + 20, H - ft - mh - 25)
  const ix0 = -W / 2 + post, ix1 = W / 2 - post, iz0 = -D / 2 + post, iz1 = D / 2 - post
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - post / 2), 0, sz * (D / 2 - post / 2), post, H, post, s.dark)
  }
  for (const y of [lowY, upY]) {
    span(c, ix0, ix1, y, y + ft, iz0, iz1, s.base)
    span(c, ix0 + 1, ix1 - 1, y + ft, y + ft + mh, iz0 + 1, iz1 - 1, s.light)
  }
  // Guard rail on the long sides of the upper bunk, top rail about 25 cm above the mattress.
  const matTop = upY + ft + mh
  const railTop = Math.min(H, matTop + 25)
  if (railTop > matTop + 2) {
    for (const sx of [-1, 1]) box(c, sx * (W / 2 - 1.5), matTop, 0, 3, railTop - matTop, iz1 - iz0, s.base)
  }
  // Ladder at the +x side near the front (-z): 2 rails and 4 rungs.
  const rung = clamp(post * 0.5, 2, 3)
  const ladderW = clamp(D * 0.16, 24, 40)
  const lz0 = iz0 + 2, lz1 = Math.min(iz1, lz0 + ladderW), ladderTop = upY + ft
  for (const z of [lz0 + 1.25, lz1 - 1.25]) box(c, W / 2 - 1.5, 0, z, 3, ladderTop, 2.5, s.dark)
  for (let i = 1; i <= 4; i++) {
    cyl(c, W / 2 - 1.5, (ladderTop * i) / 5 - rung / 2, (lz0 + lz1) / 2, rung, lz1 - lz0, rung, s.metal, { rotationX: Math.PI / 2 })
  }
}

/** Dressing table: top at 75 cm on 4 legs, a drawer under the top, a framed mirror standing at the back. */
function dressingTable(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = clamp(H * 0.03, 2.5, 4)
  const topY = clamp(75, H * 0.35, H * 0.6)
  const leg = clamp(Math.min(W, D) * 0.07, 3, 6)
  box(c, 0, topY - t, 0, W, t, D, s.base)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - leg / 2 - 1), 0, sz * (D / 2 - leg / 2 - 1), leg, topY - t, leg, s.dark)
  }
  // Drawer on the front (-z), with a handle in front of its front panel.
  const dh = clamp((topY - t) * 0.2, 5, 14)
  const dy0 = topY - t - dh
  span(c, -W / 2 + 5, W / 2 - 5, dy0, topY - t, -D / 2 + 0.5, -D / 2 + FR, s.light)
  box(c, 0, dy0 + dh / 2 - 1, -D / 2 + 0.25, Math.min(W * 0.4, 26), 2, 0.5, s.metal)
  // Mirror panel on the back (+z) of the top, in a dark frame, up to the item height.
  const mH = H - topY
  if (mH > 4) {
    const mW = Math.min(W * 0.9, 90)
    box(c, 0, topY, D / 2 - 2.5, mW + 4, mH, 3, s.dark)
    box(c, 0, topY + 2, D / 2 - 4.5, mW, mH - 4, 1, s.metal)
  }
}

/** Changing table: low chest with 3 drawers, a rounded mat on top, low rims at the back and both sides. */
function changingTable(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const rimH = clamp(H * 0.105, 5, 10)
  const bodyH = Math.max(6, H - rimH - 2)
  const ph = Math.min(6, bodyH * 0.08)
  box(c, 0, 0, FR / 2 + 1.5, W - 6, ph, D - FR - 3, s.dark)
  span(c, -W / 2, W / 2, ph, bodyH, -D / 2 + FR, D / 2, s.base)
  const dh = (bodyH - ph) / 3
  for (let i = 0; i < 3; i++) {
    span(c, -W / 2 + 2, W / 2 - 2, ph + i * dh + 1, ph + (i + 1) * dh - 1, -D / 2, -D / 2 + FR, s.light)
  }
  // Mat pad, then the rims (back and both sides) around it.
  const padH = clamp(H * 0.045, 3, 5)
  const padW = W - 14, padD = Math.max(12, D - 24)
  rbox(c, 0, bodyH, 0, padW, padH, padD, shade(s.light, 1.15), [4, 4, 4, 4])
  const rimT = Math.min(3, W * 0.05, D * 0.08)
  box(c, 0, bodyH, D / 2 - rimT / 2, W, rimH, rimT, s.base)
  for (const sx of [-1, 1]) box(c, sx * (W / 2 - rimT / 2), bodyH, -rimT / 2, rimT, rimH, D - rimT, s.base)
}

/** Mirror wardrobe: tall storage carcass and plinth with 2 mirrored door fronts and handles. */
function mirrorWardrobe(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const ph = Math.min(8, H * 0.06)
  box(c, 0, 0, FR / 2 + 1.5, W - 6, ph, D - FR - 3, s.dark)
  span(c, -W / 2, W / 2, ph, H, -D / 2 + FR, D / 2, s.base)
  const dh = H - ph - 3
  const mirror = shade(s.metal, 1.1)
  const doors: [number, number][] = [[-W / 2 + 1.5, -0.5], [0.5, W / 2 - 1.5]]
  for (const [x0, x1] of doors) {
    span(c, x0, x1, ph + 1.5, ph + 1.5 + dh, -D / 2 + 0.5, -D / 2 + FR, s.light) // door slab
    span(c, x0 + 3, x1 - 3, ph + 4, ph + 1.5 + dh - 2.5, -D / 2, -D / 2 + 0.5, mirror) // mirror front
  }
  // Upright handles near the inner edges of the two doors.
  box(c, -3, ph + dh * 0.45, -D / 2 + 0.4, 2, dh * 0.3, 0.8, s.metal)
  box(c, 3, ph + dh * 0.45, -D / 2 + 0.4, 2, dh * 0.3, 0.8, s.metal)
}

/** Bidet: rounded bowl open to the front, a lighter rim and a small tap at the back of the bowl. */
function bidet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const rimH = clamp(H * 0.09, 2, 4)
  const rimTop = clamp(H * 0.72, 6, H)
  const bh = Math.max(2, rimTop - rimH)
  const sx = W * 0.92, sz = Math.max(4, D * 0.8), cz = -D * 0.07
  const r = Math.min(W * 0.34, sz / 2)
  rbox(c, 0, 0, cz, sx, bh, sz, s.light, [r, r, 0, 0])
  rbox(c, 0, bh, cz, sx * 0.86, rimH, sz * 0.86, shade(s.light, 1.12), [r * 0.9, r * 0.9, 0, 0])
  // A small darker basin inside the rim, then the tap standing at the back of the bowl.
  rbox(c, 0, rimTop, cz, sx * 0.55, Math.min(2, H - rimTop), sz * 0.5, s.deep, [r * 0.6, r * 0.6, 0, 0])
  const tapY0 = Math.max(0, rimTop - 5)
  cyl(c, 0, tapY0, cz + sz * 0.34, 2.5, Math.max(0.5, H - tapY0), 2.5, s.metal)
}

/** Heated towel rail (wall side +z): 2 side tubes, 8 bars and 2 wall brackets. */
function towelRail(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const tube = Math.min(3, W * 0.1, D * 0.3)
  const x = Math.max(tube, W / 2 - tube / 2 - 1)
  const y0 = clamp(H * 0.1, 2, H * 0.25), y1 = H - y0
  for (const sx of [-1, 1]) cyl(c, sx * x, y0, 0, tube, y1 - y0, tube, s.metal)
  const n = 8, bar = clamp(tube * 0.7, 1.2, 2.5)
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * (i + 0.5)) / n
    box(c, 0, y - bar / 2, 0, 2 * x - tube, bar, bar * 1.2, s.metal)
  }
  for (const sx of [-1, 1]) box(c, sx * x, y0 + (y1 - y0) * 0.5 - 1.5, D / 2 - 3, tube, 3, 6, s.dark)
}

/** Vanity unit: cabinet with 2 doors, a worktop, an inset basin and a tap at the back. */
function vanityUnit(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const topT = clamp(H * 0.045, 3, 5)
  const ctTop = Math.min(H - 2, 80)
  const ph = Math.min(8, (ctTop - topT) * 0.12)
  box(c, 0, 0, FR / 2 + 1.5, W - 6, ph, D - FR - 3, s.dark)
  span(c, -W / 2, W / 2, ph, ctTop - topT, -D / 2 + FR, D / 2, s.base)
  const dy0 = ph + 1.5, dy1 = ctTop - topT - 1.5
  span(c, -W / 2 + 1.5, -0.75, dy0, dy1, -D / 2 + 0.5, -D / 2 + FR, s.light)
  span(c, 0.75, W / 2 - 1.5, dy0, dy1, -D / 2 + 0.5, -D / 2 + FR, s.light)
  for (const sx of [-1, 1]) box(c, sx * 3.5, (dy0 + dy1) / 2 - 7, -D / 2 + 0.25, 2, 14, 0.5, s.metal)
  box(c, 0, ctTop - topT, 0, W, topT, D, s.base)
  // Basin: a lighter rim on the worktop with a dark bowl inside it, and a tap at the back.
  const bz = -D * 0.03, rimH = Math.min(2.5, Math.max(0.5, H - ctTop - 1.5))
  rbox(c, 0, ctTop, bz, W * 0.56, rimH, D * 0.6, s.light, [5, 5, 5, 5])
  rbox(c, 0, ctTop + rimH, bz, W * 0.4, Math.min(1.5, Math.max(0.5, H - ctTop - rimH)), D * 0.44, s.deep, [4, 4, 4, 4])
  cyl(c, 0, ctTop, D / 2 - 6, 2.5, Math.max(0.5, H - ctTop), 2.5, s.metal)
}

/** Corner bath in the back-left corner: rounded shell, the front-right corner curved, a light inset basin. */
function cornerBath(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const R = Math.min(W * 0.7, m / 2)
  const inset = Math.min(12, m * 0.14)
  const lowH = clamp(15, 0, H)
  const outer: Radii = [0, R, 0, 0]
  const base = Math.min(8, H * 0.2)
  rbox(c, 0, 0, 0, W - 8, base, D - 8, s.dark, [0, Math.max(0, R - 4), 0, 0])
  rbox(c, 0, base, 0, W, H - base, D, s.base, outer)
  const iw = W - 2 * inset, id = D - 2 * inset
  rbox(c, 0, lowH, 0, iw, Math.max(0.5, H - lowH), id, s.light, [0, Math.min(R * 0.85, Math.min(iw, id) / 2), 0, 0])
}

/** Walk-in shower screen: one glass panel, a wall profile at -x and a metal top bar. */
function showerScreen(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = Math.min(1, D), bar = Math.min(D, 3)
  box(c, 0, 0, 0, W, H, t, GLASS_COLOR, { translucent: true })
  const px = -W / 2 + Math.min(1.5, W * 0.04), pw = Math.min(3, W * 0.06)
  box(c, px, 0, 0, pw, Math.max(0.5, H - 3), bar, s.metal)
  box(c, 0, Math.max(0, H - 2.5), 0, W, Math.min(2, H), bar, s.metal)
  box(c, px, 0, 0, pw, Math.min(4, H * 0.1), bar, s.dark)
}

/** L-shaped desk: main top along the back, return along -x, legs at the outer corners, back modesty panel. */
function lDesk(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = clamp(H * 0.04, 2, 4)
  const md = Math.min(60, D * 0.45), rw = Math.min(60, W * 0.4)
  const topY = H - t
  span(c, -W / 2, -W / 2 + rw, topY, H, -D / 2, D / 2, s.base)
  span(c, -W / 2 + rw, W / 2, topY, H, D / 2 - md, D / 2, s.base)
  const leg = clamp(Math.min(W, D) * 0.035, 3, 6), ins = leg / 2 + 2
  const spots: [number, number][] = [
    [-W / 2 + ins, D / 2 - ins],
    [-W / 2 + ins, -D / 2 + ins],
    [W / 2 - ins, D / 2 - ins],
    [W / 2 - ins, D / 2 - md + ins],
    [-W / 2 + rw + leg / 2, D / 2 - md + ins],
  ]
  for (const [x, z] of spots) box(c, x, 0, z, leg, topY, leg, s.dark)
  span(c, -W / 2 + rw + 6, W / 2 - 6, topY - H * 0.3, topY, D / 2 - 6, D / 2 - 4, s.deep)
}

/** Computer monitor: thin panel on a neck and a flat base plate, dark screen face on the front (-z). */
function monitor(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const frame = shade(s.base, 0.35), screen = shade(s.base, 0.1)
  const ph = Math.max(4, H * 0.7), y0 = H - ph
  const pw = Math.min(W * 0.95, ph * 1.9)
  const baseT = clamp(H * 0.04, 1.2, 3)
  box(c, 0, y0, 0, pw, ph, 2, frame)
  box(c, 0, y0 + ph * 0.06, -1.3, Math.max(2, pw - 4), ph * 0.88, 0.6, screen)
  box(c, 0, baseT, 0, Math.min(6, W * 0.12), Math.max(0.5, y0 - baseT), 3, frame)
  box(c, 0, 0, 0, Math.min(W * 0.5, 30), baseT, Math.min(D * 0.75, 18), frame)
}

/** Metal filing cabinet: carcass and 3 stacked drawer fronts with bar handles. */
function filingCabinet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  span(c, -W / 2, W / 2, 0, H, -D / 2 + FR, D / 2, s.base)
  const n = 3, gap = clamp(H * 0.02, 1, 2.5)
  const h = (H - (n + 1) * gap) / n
  for (let i = 0; i < n; i++) {
    const y0 = gap + i * (h + gap)
    span(c, -W / 2 + 1.5, W / 2 - 1.5, y0, y0 + h, -D / 2 + 0.5, -D / 2 + FR, s.dark)
    box(c, 0, y0 + h - Math.min(6, h * 0.3), -D / 2 + 0.25, Math.min(W * 0.5, 24), 2, 0.5, s.metal)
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

export const ROOMS_BUILDERS = {
  bunkBed, dressingTable, changingTable, mirrorWardrobe, bidet, towelRail, vanityUnit, cornerBath,
  showerScreen, lDesk, monitor, filingCabinet, toyChest,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
