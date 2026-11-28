// 3D shapes of the hallway, utility, outdoor and fitness models (coat rack, boiler, ironing board, sun lounger, ...).
import { box, cyl, rbox, clamp, MIN_SIZE, type Ctx, type Shades } from '../furnitureSolids'

/**
 * Hallway coat rack: a foot disk, a central pole, a top knob and hook arms near the top.
 * The arms are thin boxes turned about the vertical axis.
 */
function coatRack(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const poleD = clamp(m * 0.1, 3, 8)
  const baseD = m * 0.8, baseH = clamp(H * 0.02, 1.5, 4)
  cyl(c, 0, 0, 0, baseD, baseH, baseD, s.deep)
  const poleH = Math.max(MIN_SIZE, H * 0.94 - baseH)
  cyl(c, 0, baseH, 0, poleD, poleH, poleD, s.base)
  // Top knob on the pole.
  const knobD = poleD * 1.7, knobH = clamp(H * 0.02, 1.5, 5)
  cyl(c, 0, baseH + poleH, 0, knobD, knobH, knobD, s.light)
  // Hook arms, spread around the pole just under the top.
  const n = m >= 45 ? 6 : 4
  const armT = clamp(H * 0.012, 1.5, 3)
  const armY = baseH + poleH * 0.7
  const armLen = Math.max(MIN_SIZE, m / 2 - poleD / 2 - 2)
  const reach = poleD / 2 + armLen / 2 - 0.5
  for (let k = 0; k < n; k++) {
    const phi = (k * 2 * Math.PI) / n + Math.PI / n
    const x = Math.cos(phi) * reach, z = Math.sin(phi) * reach
    box(c, x, armY, z, armLen, armT, armT, s.metal, { rotationY: -phi })
  }
}

/** Wall boiler: rounded body, a dark display on the front (-z), and 3 short pipes below it. */
function boiler(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const pipeY = H * 0.1 // room for the pipes at the bottom
  const bodyD = D * 0.85
  const bz = D / 2 - bodyD / 2 // the back sits against the wall (+z)
  const bodyH = Math.max(MIN_SIZE, H - pipeY - H * 0.02)
  const r = Math.min(bodyD * 0.18, W * 0.12)
  rbox(c, 0, pipeY, bz, W * 0.94, bodyH, bodyD, s.light, [r, r, 0, 0])
  // Display panel on the front face, a little proud of it.
  const dw = W * 0.4, dh = Math.min(Math.max(MIN_SIZE, 12), bodyH * 0.28)
  box(c, 0, pipeY + bodyH * 0.42, bz - bodyD / 2 - 1, dw, dh, 2, s.deep)
  // 3 pipes under the body: two flow pipes and a wider flue.
  const pipeD = clamp(W * 0.045, 1.5, 4)
  for (const k of [-0.3, 0, 0.3]) {
    const pd = k === 0 ? pipeD * 1.4 : pipeD
    cyl(c, W * k, 0, bz, pd, pipeY + 0.5, pd, s.metal)
  }
}

/**
 * Ironing board: a board with a pointed front (large radius on the 2 front corners), an iron rest
 * under the back end, and 2 crossed legs tilted about x.
 */
function ironingBoard(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const bt = Math.min(4, H * 0.06) // board thickness
  const top = Math.max(MIN_SIZE, H - bt)
  const bw = W * 0.94, bd = D * 0.94
  const fr = Math.min(bw, bd) * 0.45, bk = Math.min(bw, bd) * 0.1
  rbox(c, 0, top, 0, bw, bt, bd, s.light, [fr, fr, bk, bk])
  // Iron rest, a small plate under the back (+z) end.
  box(c, 0, Math.max(0, top - 6), D / 2 - 7, bw * 0.5, 3, 5, s.metal)
  // 2 legs crossed under the middle of the board, one leaning forward and one backward.
  const a = 0.52 // about 30 degrees from vertical
  const legT = clamp(Math.min(W, D) * 0.05, 2, 4)
  const legL = Math.max(MIN_SIZE, (top - 0.5 - Math.sin(a) * legT) / Math.cos(a))
  for (const su of [-1, 1]) {
    const tilt = su * a
    // The top ends of the two legs meet under the middle of the board.
    const cz = -(su * legL * Math.sin(a)) / 2
    box(c, su * legT * 0.6, 0, cz, legT, legL, legT, s.dark, { rotationX: tilt })
  }
  // Hinge block over the crossing.
  box(c, 0, Math.max(0, top - 5), 0, legT * 2.2, 3, legT * 2.2, s.deep)
}

/** Open laundry basket: a body, a darker opening and a lighter rim at the top. */
function laundryBasket(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const footH = H * 0.06
  cyl(c, 0, 0, 0, W * 0.8, footH, D * 0.8, s.dark)
  const bodyY = footH * 0.6, bodyH = H * 0.78
  cyl(c, 0, bodyY, 0, W * 0.94, bodyH, D * 0.94, s.base)
  const rimY = bodyY + bodyH
  cyl(c, 0, rimY, 0, W, H * 0.08, D, s.light)
  // Dark opening, a little above the rim so it reads as the inside of the basket.
  cyl(c, 0, rimY + H * 0.05, 0, W * 0.78, H * 0.11, D * 0.78, s.deep)
  // 2 side handles.
  for (const sx of [-1, 1]) box(c, sx * (W / 2 - 1.5), rimY - H * 0.06, 0, 3, H * 0.05, W * 0.3, s.dark)
}

/**
 * Sun lounger: 2 front legs and 2 back casters, a low frame, a flat bed cushion at about 30 cm,
 * and a back rest at the +z end tilted up (its length comes from the space left under H).
 */
function sunLounger(c: Ctx, s: Shades) {
  const { W, D, H } = c
  // Deck at about seat height (~30 cm) whatever H is; the free height above it is for the back rest.
  const legY = Math.min(H * 0.5, 18)
  const frameT = Math.min(H * 0.12, 4.5)
  const cushT = Math.min(H * 0.1, 7)
  const deckTop = legY + frameT + cushT
  const legW = clamp(W * 0.08, 3, 6)
  // Front legs (boxes) and back casters: the head end is +z.
  for (const sx of [-1, 1]) box(c, sx * (W / 2 - legW / 2 - 1), 0, -(D / 2 - 8), legW, legY, legW, s.dark)
  const wheelD = clamp(H * 0.18, 4, 9)
  for (const sx of [-1, 1]) cyl(c, sx * (W / 2 - wheelD / 2 - 1), 0, D / 2 - 8, wheelD, legY, wheelD, s.deep)
  const cr = Math.min(W, D) * 0.06
  rbox(c, 0, legY, 0, W * 0.95, frameT, D * 0.95, s.base, [cr, cr, cr, cr])
  rbox(c, 0, legY + frameT, 0, W * 0.88, cushT, D * 0.88, s.light, [cr, cr, cr, cr])
  // Back rest: tilted towards the front, no part above H.
  const ba = -0.6
  const backT = Math.min(6, H * 0.14)
  const room = Math.max(MIN_SIZE, H - deckTop)
  const backL = Math.max(MIN_SIZE, (room - Math.abs(Math.sin(ba)) * backT) / Math.abs(Math.cos(ba)))
  const backZ = Math.abs(Math.sin(ba)) * backL + Math.abs(Math.cos(ba)) * backT
  rbox(c, 0, deckTop, D / 2 - backZ / 2 - 0.5, W * 0.78, backL, backT, s.base, [2, 2, 2, 2], { rotationX: ba })
}

/** Garden parasol: foot disk, pole up to the top, a flat canopy and 2 smaller stacked discs (cone look). */
function parasol(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseD = m * 0.2, baseH = clamp(H * 0.03, 2, 8)
  cyl(c, 0, 0, 0, baseD, baseH, baseD, s.deep)
  const poleD = clamp(m * 0.015, 2.5, 6)
  cyl(c, 0, baseH, 0, poleD, Math.max(MIN_SIZE, H - baseH), poleD, s.metal)
  const t = Math.min(8, H * 0.04), canopyY = H * 0.85
  cyl(c, 0, canopyY, 0, W * 0.98, t, D * 0.98, s.base)
  cyl(c, 0, canopyY + t, 0, W * 0.6, t * 0.9, D * 0.6, s.light)
  cyl(c, 0, canopyY + t * 1.9, 0, W * 0.28, t * 0.8, D * 0.28, s.base)
  // Top cap.
  const capY = canopyY + t * 2.7
  cyl(c, 0, capY, 0, poleD * 2.2, Math.min(Math.max(MIN_SIZE, H - capY), H * 0.04), poleD * 2.2, s.deep)
}

/** Kettle barbecue: 3 legs, a shelf disk between them, a round bowl, a 2-part lid and a lid handle. */
function barbecue(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const bowlD = m * 0.7, bowlY = H * 0.6, bowlH = H * 0.18
  const legD = clamp(m * 0.05, 2, 4), legR = m * 0.3
  for (let k = 0; k < 3; k++) {
    const phi = Math.PI / 2 + (k * 2 * Math.PI) / 3
    cyl(c, Math.cos(phi) * legR, 0, Math.sin(phi) * legR, legD, bowlY, legD, s.deep)
  }
  // Lower shelf disk between the legs.
  cyl(c, 0, H * 0.2, 0, m * 0.5, Math.min(2, H * 0.03), m * 0.5, s.dark)
  cyl(c, 0, bowlY, 0, bowlD, bowlH, bowlD, s.base)
  const lid1Y = bowlY + bowlH, lid1H = H * 0.06
  cyl(c, 0, lid1Y, 0, bowlD * 0.86, lid1H, bowlD * 0.86, s.light)
  cyl(c, 0, lid1Y + lid1H, 0, bowlD * 0.5, H * 0.03, bowlD * 0.5, s.light)
  // Handle at the front of the lid.
  box(c, 0, lid1Y + H * 0.02, -bowlD * 0.44, m * 0.2, 2.5, 5, s.metal)
}

/**
 * Bicycle along x, front to +x: 2 wheels (thin cylinders turned about x), top tube, seat post and
 * saddle at the back, head tube and a handlebar across z at the front, crank and chainring low in the middle.
 */
function bicycle(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const wheelD = Math.min(68, H * 0.7)
  const wheelT = clamp(W * 0.02, 1.5, 3)
  for (const sx of [-1, 1]) {
    cyl(c, sx * (W / 2 - wheelD / 2), 0, 0, wheelD, wheelT, wheelD, s.deep, { rotationX: Math.PI / 2 })
  }
  const axleX = W / 2 - wheelD / 2, axleY = wheelD / 2
  const tubeT = clamp(H * 0.035, 1.5, 4)
  const tubeY = H * 0.72
  const seatX = -W * 0.12, headX = W * 0.16
  // Top tube between the seat tube and the head tube.
  box(c, (seatX + headX) / 2, tubeY, 0, headX - seatX, tubeT, tubeT, s.base)
  // Seat tube from the bottom bracket up to the top tube, seat post and saddle.
  box(c, seatX, axleY, 0, tubeT, tubeY + tubeT - axleY, tubeT, s.base)
  box(c, seatX, tubeY + tubeT, 0, tubeT, H * 0.14, tubeT, s.metal)
  rbox(c, seatX, tubeY + tubeT + H * 0.14, 0, W * 0.16, H * 0.03, D * 0.2, s.dark, [2, 2, 2, 2])
  // Chain stay to the rear axle and the fork tip to the front axle.
  box(c, -axleX / 2, axleY - tubeT / 2, 0, axleX, tubeT * 0.8, tubeT * 0.8, s.base)
  box(c, (headX + axleX) / 2, axleY - tubeT / 2, 0, axleX - headX, tubeT * 0.8, tubeT * 0.8, s.base)
  // Head tube up to the handlebar across z.
  box(c, headX, axleY, 0, tubeT, tubeY + H * 0.14 - axleY, tubeT, s.base)
  box(c, headX, tubeY + H * 0.14, 0, tubeT * 1.2, tubeT * 1.2, D * 0.55, s.metal)
  // Crank with a chainring and a pedal bar.
  cyl(c, 0, axleY - wheelD * 0.08, 0, wheelD * 0.24, wheelT * 0.6, wheelD * 0.24, s.metal, { rotationX: Math.PI / 2 })
  box(c, 0, axleY, 0, W * 0.16, tubeT * 0.8, tubeT * 0.8, s.deep)
}

/** Treadmill: a low deck along z with a darker belt, side rails, 2 front uprights, a console and handle bars. */
function treadmill(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const railW = clamp(W * 0.06, 3, 8)
  const deckH = H * 0.14
  box(c, 0, 0, 0, W - 2 * railW, deckH, D * 0.98, s.base)
  box(c, 0, deckH, 0, Math.max(MIN_SIZE, W - 4 * railW), H * 0.03, D * 0.9, s.deep)
  for (const sx of [-1, 1]) box(c, sx * (W / 2 - railW / 2), 0, 0, railW, deckH * 1.15, D * 0.98, s.dark)
  // Uprights at the front (-z).
  const upH = H * 0.9
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - railW / 2), deckH, -D / 2 + railW, railW * 0.8, upH - deckH, railW * 0.8, s.dark)
  }
  // Console across the top of the uprights.
  box(c, 0, upH, -D / 2 + railW, W * 0.9, H * 0.08, railW * 1.6, s.deep)
  // Handle bars along the sides.
  for (const sx of [-1, 1]) {
    box(c, sx * (W / 2 - railW / 2), upH * 0.86, -D / 2 + D * 0.22, railW * 0.7, railW * 0.7, D * 0.36, s.metal)
  }
}

/** Exercise bike along z, front at -z: 2 cross feet, a slanted frame, the saddle, a flywheel cover and bars. */
function exerciseBike(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const footT = H * 0.05
  for (const sz of [-1, 1]) box(c, 0, 0, sz * D * 0.32, W * 0.9, footT, D * 0.14, s.deep)
  // Flywheel cover at the front, low.
  const fw = W * 0.5, fwH = H * 0.34, fwD = D * 0.34
  const fwR = Math.min(fw, fwD) * 0.3
  rbox(c, 0, footT, -D * 0.28, fw, fwH, fwD, s.light, [fwR, fwR, fwR, fwR])
  // Frame post from the back foot up to the saddle, slanted about x.
  const pa = 0.16
  const postT = clamp(W * 0.1, 3, 7)
  const postTop = H * 0.62
  const postL = Math.max(MIN_SIZE, (postTop - footT - Math.sin(pa) * postT) / Math.cos(pa))
  box(c, 0, footT, D * 0.3 - (Math.sin(pa) * postL) / 2, postT, postL, postT, s.base, { rotationX: pa })
  // Saddle.
  const sadD = D * 0.18
  rbox(c, 0, postTop, D * 0.3 - 2, W * 0.42, H * 0.035, sadD, s.dark, [3, 3, 3, 3])
  // Pedal bar across x.
  box(c, 0, H * 0.3, -D * 0.1, W * 0.44, H * 0.025, 4, s.deep)
  // Handlebar post at the front up to near the top, with the bars across x.
  box(c, 0, footT, -D * 0.3, postT * 0.8, H * 0.92 - footT, postT * 0.8, s.metal)
  box(c, 0, H * 0.92, -D * 0.3, W * 0.5, H * 0.03, 4, s.dark)
}

/** Builders of this group, keyed by model id. */
export const OUTDOOR_BUILDERS = {
  coatRack, boiler, ironingBoard, laundryBasket, sunLounger,
  parasol, barbecue, bicycle, treadmill, exerciseBike,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
