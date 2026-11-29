// 3D shapes of the hallway, utility, outdoor and fitness models (coat rack, boiler, ironing board, sun lounger, ...).
import { box, cyl, rbox, clamp, MIN_SIZE, type Ctx, type Shades } from '../furnitureSolids'

/**
 * Hallway coat rack: 4 splayed feet with end caps, a slim steel pole, a collar where the arms meet,
 * 4 hook arms with upturned tips, and a top finial. The arms are thin boxes turned about y.
 */
function coatRack(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const poleD = clamp(m * 0.07, 2.5, 6)
  const poleR = poleD / 2
  const footH = clamp(H * 0.018, 2, 4.5) // foot height and pole start
  const armY = H * 0.76 // height of the hook arms
  // 4 feet on the x and z axes, each with a rounded end cap.
  const footLen = Math.max(MIN_SIZE, m / 2 - 1)
  const footT = clamp(m * 0.06, 2.5, 5)
  const capD = footT * 1.3
  for (let k = 0; k < 4; k++) {
    const phi = (k * Math.PI) / 2
    const ca = Math.cos(phi), sa = Math.sin(phi)
    const r = footLen / 2
    box(c, ca * r, 0, sa * r, footLen, footH, footT, s.dark, { rotationY: -phi })
    cyl(c, ca * footLen, 0, sa * footLen, capD, footH * 0.9, capD, s.deep)
  }
  box(c, 0, 0, 0, footT * 2, footH * 1.2, footT * 2, s.deep) // hub over the feet
  // Pole and the collar where the arms meet.
  const poleH = Math.max(MIN_SIZE, H * 0.93 - footH)
  cyl(c, 0, footH, 0, poleD, poleH, poleD, s.metal)
  cyl(c, 0, armY - poleD * 0.4, 0, poleD * 1.9, poleD * 0.8, poleD * 1.9, s.dark)
  // 4 hook arms, spread on the x and z axes under the top, each with an upturned tip.
  const armLen = Math.max(MIN_SIZE, m / 2 - poleR - 3)
  const armT = clamp(H * 0.012, 1.2, 2.5)
  for (let k = 0; k < 4; k++) {
    const phi = (k * Math.PI) / 2
    const ca = Math.cos(phi), sa = Math.sin(phi)
    const r = poleR + armLen / 2
    box(c, ca * r, armY, sa * r, armLen, armT, armT, s.base, { rotationY: -phi })
    const tipH = clamp(armT * 2.6, 3, 7)
    cyl(c, ca * (poleR + armLen), armY, sa * (poleR + armLen), armT * 1.4, tipH, armT * 1.4, s.base)
  }
  // Top finial: a turned knob and a small ball.
  const finD = poleD * 1.9
  cyl(c, 0, H - finD * 0.9, 0, finD, finD * 0.5, finD, s.light)
  cyl(c, 0, H - finD * 0.4, 0, finD * 0.6, finD * 0.4, finD * 0.6, s.deep)
}

/**
 * Wall boiler (front -z): white casing with a rounded front, a dark control panel across its foot
 * with a light display and 2 round knobs, a service seam, and 3 pipe tails with union nuts below.
 */
function boiler(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const pipeY = clamp(H * 0.12, 3, 14) // room for the pipe tails under the casing
  const bodyD = D * 0.82
  const bz = D / 2 - bodyD / 2 // the back sits against the wall (+z)
  const fz = bz - bodyD / 2 // front face plane
  const bodyH = Math.max(MIN_SIZE, H - pipeY)
  const r = Math.min(bodyD * 0.2, W * 0.14)
  // Casing, white, rounded front edges.
  rbox(c, 0, pipeY, bz, W * 0.95, bodyH, bodyD, s.light, [r, r, r, r])
  // Service seam between the casing and the front cover, at about 2 thirds up.
  const seamY = pipeY + bodyH * 0.62
  box(c, 0, seamY, fz - 0.3, W * 0.9, 0.5, 0.6, s.dark)
  // Control panel across the foot of the front: dark bezel, light display, 2 knobs.
  const pw = W * 0.86
  const ph = clamp(bodyH * 0.22, 5, 18)
  const py = pipeY + bodyH * 0.06
  box(c, 0, py, fz - 0.5, pw, ph, 1, s.deep)
  const dw = pw * 0.42, dh = ph * 0.5
  box(c, -pw * 0.2, py + (ph - dh) / 2, fz - 1.1, dw, dh, 0.6, s.metal)
  const kd = Math.min(ph * 0.8, W * 0.14)
  for (const sx of [1, -1]) {
    const kx = sx * pw * 0.29
    cyl(c, kx, py + ph / 2 - kd / 2, fz - 1.2, kd, 1.2, kd, s.metal, { rotationX: Math.PI / 2 })
    box(c, kx, py + ph / 2 - 0.3, fz - 1.8, 0.6, 0.6, 0.6, s.deep)
  }
  // Pipe tails: central gas pipe and 2 water pipes, each with a union nut at the casing.
  const pd = clamp(W * 0.035, 1, 2.4)
  for (const [kx, scale] of [[0, 1.25], [-W * 0.24, 1], [W * 0.24, 1]] as const) {
    cyl(c, kx, 0, bz, pd * scale, pipeY, pd * scale, s.metal)
    cyl(c, kx, pipeY - pipeY * 0.25, bz, pd * scale * 1.7, pipeY * 0.25, pd * scale * 1.7, s.dark)
  }
}

/**
 * Ironing board: a narrow padded board with a pointed nose at the front (-z), a fitted cover on top,
 * a wire iron rest under the wide back (+z) end, and 2 crossed leg frames (4 legs) on a hinge block.
 */
function ironingBoard(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const bw = W * 0.78, bd = D * 0.92 // the board is narrower than the item (room for the iron rest)
  const bt = clamp(H * 0.05, 2.5, 6) // board thickness
  const coverT = Math.min(1.2, bt * 0.35) // padded cover on the top face
  const top = Math.max(MIN_SIZE * 2, H - bt)
  const fr = Math.min(bw, bd) * 0.5, bk = Math.min(bw, bd) * 0.06
  // Board: big radii on the 2 front corners give the pointed nose.
  rbox(c, 0, top, 0, bw, bt, bd, s.base, [fr, fr, bk, bk])
  rbox(c, 0, top + bt - 0.2, 0, bw * 0.97, coverT + 0.2, bd * 0.98, s.light, [fr, fr, bk, bk])
  const under = top // underside of the board
  // Iron rest under the wide +z end: a metal plate on 2 brackets.
  const restY = Math.max(0, under - clamp(H * 0.09, 4, 9))
  const restD = bd * 0.1
  const restZ = bd / 2 - restD / 2 - 2
  box(c, 0, restY, restZ, bw * 0.55, 1.4, restD, s.metal)
  for (const sx of [-1, 1]) {
    box(c, sx * bw * 0.19, restY, restZ, 1.4, Math.max(MIN_SIZE, under - restY), 1.4, s.metal)
  }
  // 2 crossed leg frames: each frame is a back-leaning and a front-leaning leg, one on each side.
  const a = 0.5 // about 29 degrees from vertical
  const legT = clamp(Math.min(W, D) * 0.045, 1.8, 3.6)
  const legL = Math.max(MIN_SIZE, (Math.max(1, under - 1) - Math.sin(a) * legT) / Math.cos(a))
  const legX = bw / 2 - legT / 2 - 0.5
  const reach = Math.sin(a) * legL // horizontal span of one leg
  const topGap = Math.min(8, reach * 0.15) // the top ends meet near the middle, the feet spread wide
  const crossY = (Math.cos(a) * legL) / 2
  for (const sx of [-1, 1]) {
    for (const sa of [-1, 1]) {
      const cz = -sa * (reach / 2 - topGap)
      box(c, sx * legX, 0, cz, legT, legL, legT, s.dark, { rotationX: sa * a })
      // Rubber foot cap at the floor end of each leg.
      box(c, sx * legX, 0, cz - (sa * reach) / 2, legT * 1.4, clamp(H * 0.02, 1, 2.5), legT * 1.7, s.deep)
    }
  }
  // Hinge block where the frames cross, between the legs.
  box(c, 0, Math.max(0, crossY - 1.5), 0, (legX - legT / 2) * 2, 3, legT * 1.6, s.metal)
  // Height-adjust lever under the front half of the board.
  box(c, bw * 0.1, Math.max(0, under - 6), -bd * 0.18, 1.6, 1.6, bd * 0.2, s.deep)
}

/**
 * Laundry basket: a tapered fabric body (narrow foot, wide top) built from 3 stacked rings, 2 darker
 * straps round it, a light rim, a recessed dark opening, and 2 side handles on posts.
 */
function laundryBasket(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const baseH = clamp(H * 0.04, 1.5, 3)
  const rimH = clamp(H * 0.05, 1.5, 3.5)
  const bodyH = Math.max(MIN_SIZE, H - baseH - rimH - 1) // 1 cm over the rim for the dark inside
  const botK = 0.74, topK = 0.97
  // Foot ring, a little wider than the narrow bottom of the body.
  cyl(c, 0, 0, 0, W * (botK + 0.04), baseH * 1.2, D * (botK + 0.04), s.dark)
  // Tapered body in 3 rings: each ring is a step of the cone.
  const steps = 3
  const dk = (topK - botK) / steps
  for (let i = 0; i < steps; i++) {
    const k = botK + dk * (i + 0.5)
    cyl(c, 0, baseH + (bodyH * i) / steps, 0, W * k, bodyH / steps + 0.3, D * k, s.base)
  }
  // 2 fabric straps between the rings.
  for (let i = 1; i < steps; i++) {
    const k = botK + dk * i
    cyl(c, 0, baseH + (bodyH * i) / steps - 1, 0, W * (k + 0.01), 2, D * (k + 0.01), s.dark)
  }
  // Light rim, and the dark opening just above it so the top view reads as the inside of the basket.
  const rimY = baseH + bodyH
  cyl(c, 0, rimY, 0, W * topK, rimH, D * topK, s.light)
  cyl(c, 0, H - 1, 0, W * 0.8, 1, D * 0.8, s.deep)
  // 2 side handles: a grip bar on 2 posts, just below the rim.
  const hw = W * topK * 0.5
  const barY = rimY - clamp(H * 0.09, 3, 6)
  for (const sx of [-1, 1]) {
    box(c, sx * (hw - 1), barY, 0, 2.6, 1.8, D * 0.24, s.light)
    for (const sz of [-1, 1]) box(c, sx * (hw - 1), barY - 2, sz * D * 0.09, 2.2, 2.2, 2.2, s.dark)
  }
}

/**
 * Sun lounger along z, head end at the back (+z): 2 front legs and 2 rear casters, a slat frame with
 * side rails, a long cushion, and a back rest tilted up at the head end (its length comes from the
 * space left under H). The front (-z) end is the foot end.
 */
function sunLounger(c: Ctx, s: Shades) {
  const { W, D, H } = c
  // Deck at about seat height (~30 cm); the free height above it is for the back rest.
  const legY = clamp(H * 0.28, 6, 26)
  const railT = clamp(H * 0.05, 2.2, 4)
  const cushT = clamp(H * 0.09, 3, 7)
  const deckTop = legY + railT + cushT
  const legT = clamp(W * 0.06, 3, 5)
  const railW = clamp(W * 0.05, 2.5, 4)
  const halfW = W / 2
  // Foot end (-z): 2 square legs. Head end (+z): 2 casters as tall as the legs.
  const wheelD = clamp(legY, 4, 26)
  for (const sx of [-1, 1]) {
    box(c, sx * (halfW - legT / 2 - 1), 0, -(D / 2 - legT - 1), legT, legY, legT, s.dark)
    cyl(c, sx * (halfW - railW / 2 - 1), 0, D / 2 - wheelD / 2 - 1, wheelD, railW * 0.7, wheelD, s.deep, { rotationX: Math.PI / 2 })
  }
  // Frame: 2 side rails and 2 end rails.
  for (const sx of [-1, 1]) box(c, sx * (halfW - railW / 2), legY, 0, railW, railT, D - 2, s.base)
  for (const sz of [-1, 1]) box(c, 0, legY, sz * (D / 2 - railW / 2), W - 2, railT, railW, s.base)
  // Back rest: tilted up at the head end, no part above H.
  const ba = -0.6
  const backT = clamp(H * 0.08, 3, 6)
  const room = Math.max(MIN_SIZE, H - deckTop)
  const backL = Math.max(MIN_SIZE, (room - Math.abs(Math.sin(ba)) * backT) / Math.abs(Math.cos(ba)))
  const backZ = Math.abs(Math.sin(ba)) * backL + Math.abs(Math.cos(ba)) * backT
  // Slats across the deck, from the foot end up to the hinge of the back rest.
  const deckZ0 = -D / 2 + 2
  const deckZ1 = Math.max(deckZ0 + 2, D / 2 - backZ - 1)
  const slatLen = deckZ1 - deckZ0
  const n = clamp(Math.round(slatLen / 14), 3, 9)
  for (let i = 0; i < n; i++) {
    const cz = deckZ0 + (slatLen * (i + 0.5)) / n
    box(c, 0, legY + railT - 0.5, cz, W - 2 * railW, 1.4, (slatLen / n) * 0.62, s.dark)
  }
  // Long mattress cushion on the slats, narrower than the frame so the rails stay visible.
  const cushZ0 = deckZ0 + 1
  const cushZ1 = deckZ1
  const cr = Math.min(W * 0.06, 6)
  rbox(c, 0, legY + railT, (cushZ0 + cushZ1) / 2, W * 0.8, cushT, Math.max(MIN_SIZE, cushZ1 - cushZ0), s.light, [cr, cr, cr, cr])
  // Back rest frame and its cushion, both tilted about x; the cushion sits on the front face.
  const backCz = D / 2 - backZ / 2 - 0.5
  const cyF = deckTop + backZ / 2 // centre of the tilted frame (its lowest point is at deckTop)
  rbox(c, 0, deckTop, backCz, W * 0.86, backL, backT, s.base, [2, 2, 2, 2], { rotationX: ba })
  const cushBackT = backT * 0.7, cushBackL = Math.max(MIN_SIZE, backL - 1.5)
  const off = (backT + cushBackT) / 2 // distance from the frame centre to the cushion centre
  const cyC = cyF - Math.abs(Math.sin(ba)) * off
  const czC = backCz - Math.abs(Math.cos(ba)) * off
  const eyC = Math.abs(Math.cos(ba)) * cushBackL + Math.abs(Math.sin(ba)) * cushBackT
  rbox(c, 0, cyC - eyC / 2, czC, W * 0.8, cushBackL, cushBackT, s.light, [2, 2, 2, 2], { rotationX: ba })
  // Hinge bracket between the deck and the back rest.
  box(c, 0, Math.max(0, deckTop - cushT * 0.7), cushZ1 + 0.5, W * 0.7, cushT * 0.7, 2, s.metal)
}

/**
 * Garden parasol: a heavy base plate with a pole collar, a slim pole, a winding crank on the pole,
 * a 5-step conical canopy (flatter top drum) with a hanging edge band, and a top vent with a finial.
 */
function parasol(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const baseH = clamp(H * 0.025, 2, 7)
  const baseD = m * 0.26
  cyl(c, 0, 0, 0, baseD, baseH, baseD, s.deep)
  cyl(c, 0, baseH, 0, baseD * 0.45, baseH * 0.5, baseD * 0.45, s.dark) // pole collar on the plate
  const poleD = clamp(m * 0.014, 2, 6)
  const finH = clamp(H * 0.025, 2, 6)
  const ventH = clamp(H * 0.015, 1.5, 4)
  const coneH = H * 0.2
  const steps = 5
  const stepH = coneH / steps
  // The top drum is about 10 cm lower (in proportion, clamped), so the canopy reads as a shallow cone.
  const topH = clamp(stepH - clamp(H * 0.04, 1.5, 10), stepH * 0.25, stepH)
  const canopyH = coneH - (stepH - topH)
  const coneY0 = Math.max(baseH, H - finH - ventH - canopyH)
  // Pole from the base up to the top of the canopy.
  cyl(c, 0, baseH * 1.2, 0, poleD, Math.max(MIN_SIZE, coneY0 + canopyH * 0.7 - baseH * 1.2), poleD, s.metal)
  // Crank housing and handle on the pole, at about 40 % of the height.
  const crankY = clamp(H * 0.4, baseH + 6, H * 0.55)
  box(c, 0, crankY, -poleD * 0.9, poleD * 1.6, poleD * 2, poleD * 2, s.dark)
  box(c, poleD * 0.8, crankY + poleD * 0.6, -poleD * 1.4, poleD * 0.7, poleD * 0.7, poleD * 2.2, s.metal)
  // Canopy: 5 rings of decreasing diameter make the cone; the seams show by the alternating shade.
  // The top drum is the short one (topH), so the cone is shallower at the top.
  for (let i = 0; i < steps; i++) {
    const k = 0.98 - (i * 0.78) / (steps - 1)
    const h = i === steps - 1 ? topH : stepH + 0.6
    cyl(c, 0, coneY0 + i * stepH - (i ? 0.3 : 0), 0, W * k, h + (i ? 0 : 0.4), D * k, i % 2 ? s.light : s.base)
  }
  // Hanging edge band under the canopy rim.
  const skirtH = clamp(H * 0.012, 1.5, 4)
  cyl(c, 0, coneY0 - skirtH, 0, W * 0.99, skirtH + 0.3, D * 0.99, s.light)
  // Top vent (dark hole) and the finial above it.
  const coneTop = coneY0 + canopyH
  cyl(c, 0, coneTop, 0, m * 0.12, ventH, m * 0.12, s.deep)
  cyl(c, 0, coneTop + ventH, 0, m * 0.06, finH, m * 0.06, s.metal)
}

/**
 * Kettle barbecue: 3 legs (2 with wheels), an ash catcher and a wire shelf between them, a round
 * bowl with a rim and 2 side handles, a 3-step dome lid with an air vent, and a lid handle bar.
 */
function barbecue(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const bowlD = m * 0.86
  const bowlY = H * 0.3, bowlH = H * 0.28
  const bowlTop = bowlY + bowlH
  const legD = clamp(m * 0.05, 2, 4), legR = bowlD * 0.3
  const wheelD = clamp(H * 0.07, 4, 9)
  for (let k = 0; k < 3; k++) {
    const phi = Math.PI / 2 + (k * 2 * Math.PI) / 3
    const lx = Math.cos(phi) * legR, lz = Math.sin(phi) * legR
    cyl(c, lx, 0, lz, legD, bowlY + 1, legD, s.deep)
    // 2 wheels on the 2 front legs.
    if (k > 0) cyl(c, lx, 0, lz, wheelD, legD * 0.8, wheelD, s.dark, { rotationX: Math.PI / 2 })
  }
  // Wire shelf between the legs, and the ash catcher under the bowl.
  cyl(c, 0, H * 0.12, 0, bowlD * 0.62, Math.min(1.6, H * 0.02), bowlD * 0.62, s.dark)
  cyl(c, 0, bowlY - bowlH * 0.14, 0, bowlD * 0.8, bowlH * 0.14, bowlD * 0.8, s.deep)
  // Bowl, its light rim, and 2 side handles on the bowl.
  cyl(c, 0, bowlY, 0, bowlD, bowlH, bowlD, s.base)
  cyl(c, 0, bowlTop - bowlH * 0.08, 0, bowlD * 1.03, bowlH * 0.08 + 0.3, bowlD * 1.03, s.light)
  for (const sx of [-1, 1]) {
    box(c, sx * (bowlD * 0.5), bowlTop - bowlH * 0.5, 0, 3, 2, bowlD * 0.16, s.metal)
  }
  // Dome lid in 3 steps, then the air vent and the handle bar at the top.
  const handleH = clamp(H * 0.1, 4, 12)
  const lidH = Math.max(MIN_SIZE, H - bowlTop - handleH)
  const steps = 3
  for (let i = 0; i < steps; i++) {
    const k = 1 - (i * 0.6) / steps
    cyl(c, 0, bowlTop + (lidH * i) / steps - (i ? 0.3 : 0), 0, bowlD * k, lidH / steps + (i ? 0.6 : 0.4), bowlD * k, i % 2 ? s.base : s.light)
  }
  const lidTop = bowlTop + lidH
  // Thermometer dial on the front of the lid (a disc that stands proud of the surface).
  const dialD = clamp(bowlD * 0.16, 3, 9)
  cyl(c, 0, bowlTop + lidH * 0.42 - dialD / 2, -bowlD * 0.42, dialD, 1.4, dialD, s.metal, { rotationX: Math.PI / 2 })
  box(c, 0, lidTop, 0, bowlD * 0.34, clamp(H * 0.025, 1.5, 3), 3, s.metal)
  for (const sx of [-1, 1]) box(c, sx * bowlD * 0.14, lidTop, 0, 2, handleH * 0.5, 2, s.metal)
}

/**
 * Bicycle along x, front to +x: 2 wheels, each a tyre ring of 12 short segments turned to follow the
 * rim in the plane of the wheel, a metal hub and 2 thin spokes through it, then top tube, seat post and
 * saddle at the back, head tube and a handlebar across z at the front, crank and chainring low in the middle.
 */
function bicycle(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const wheelD = Math.min(68, H * 0.7)
  const wheelR = wheelD / 2
  const wheelT = clamp(W * 0.02, 1.5, 3) // thickness of the wheel across z
  const tyreT = clamp(wheelD * 0.05, 1.8, 3.5) // thickness of the tyre ring
  const segments = 12
  const hubD = clamp(wheelD * 0.14, 2, 8)
  const spokeT = clamp(wheelD * 0.022, 0.6, 1.6)
  const rimR = Math.max(MIN_SIZE / 2, wheelR - tyreT / 2) // radius of the middle of the tyre
  const segLen = Math.max(MIN_SIZE, 2 * Math.sin(Math.PI / segments) * rimR * 1.12) // a little long: the ends overlap
  for (const side of [-1, 1]) {
    const wx = side * (W / 2 - wheelR)
    // Tyre: 12 segments around the rim. rotationX turns each one to the tangent of the circle at its
    // angle and rotationY lays it in the plane of the wheel; both together keep it upright.
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2
      const midY = wheelR + Math.sin(a) * rimR
      // Exact vertical extent of a segment turned by -a with a round cross-section.
      const ey = Math.abs(Math.cos(a)) * segLen + Math.abs(Math.sin(a)) * tyreT
      cyl(c, wx + Math.cos(a) * rimR, midY - ey / 2, 0, wheelT, segLen, tyreT, s.deep, {
        rotationX: -a, rotationY: Math.PI / 2,
      })
    }
    // Metal hub at the centre, and 2 thin spokes through it, across the wheel.
    cyl(c, wx, wheelR - hubD / 2, 0, hubD, wheelT * 1.7, hubD, s.metal, { rotationX: Math.PI / 2 })
    const spokeLen = Math.max(MIN_SIZE, wheelR - tyreT)
    box(c, wx, wheelR - spokeLen, 0, 2 * spokeLen, spokeT, spokeT, s.metal)
    box(c, wx, wheelR - spokeT / 2, 0, spokeT, 2 * spokeLen, spokeT, s.metal)
  }
  const axleX = W / 2 - wheelR, axleY = wheelR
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

/**
 * Treadmill along z, console end at the front (-z): a deck with a dark belt, 2 side rails with foot
 * pads, a motor hood at the front, 2 uprights, a console with a dark screen and 2 keys, side handle
 * bars with grips and a rear cross tube on 2 feet.
 */
function treadmill(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const railW = clamp(W * 0.07, 4, 9)
  const deckH = clamp(H * 0.14, 8, 24)
  const hoodD = D * 0.16
  const halfW = W / 2
  // Deck frame and the running belt on top of it.
  box(c, 0, 0, hoodD * 0.5, W, deckH, D - hoodD, s.base)
  box(c, 0, deckH, hoodD * 0.5, Math.max(MIN_SIZE, W - 2 * railW - 2), Math.max(1, H * 0.012), (D - hoodD) * 0.94, s.deep)
  // Side rails with foot pads on the outer edge.
  for (const sx of [-1, 1]) {
    const rx = sx * (halfW - railW / 2)
    box(c, rx, deckH - 1, hoodD * 0.5, railW, 2, D - hoodD, s.light)
    box(c, rx, deckH + 1, D / 2 - D * 0.16, railW * 0.82, 0.8, D * 0.2, s.dark)
    // Rear foot pad under the deck.
    box(c, rx, 0, D / 2 - railW, railW, deckH * 0.5, railW, s.deep)
  }
  // Motor hood across the front of the deck.
  const hoodH = deckH * 1.5
  rbox(c, 0, 0, -D / 2 + hoodD / 2, W * 0.94, hoodH, hoodD, s.base, [3, 3, 3, 3])
  // Console column height and the console box at the top.
  const consH = clamp(H * 0.11, 6, 18)
  const colTop = H - consH
  const upT = clamp(W * 0.045, 3, 7)
  const upZ = -D / 2 + railW + upT / 2
  for (const sx of [-1, 1]) {
    box(c, sx * (halfW - upT / 2), deckH, upZ, upT, Math.max(MIN_SIZE, colTop - deckH), upT, s.dark)
    // Side handle bar running back from the upright, with a dark grip at its end.
    const hbLen = Math.max(MIN_SIZE, D * 0.3)
    box(c, sx * (halfW - upT / 2), colTop - clamp(H * 0.22, 10, 26), upZ + hbLen / 2, upT * 0.7, upT * 0.7, hbLen, s.metal)
    box(c, sx * (halfW - upT / 2), colTop - clamp(H * 0.22, 10, 26), upZ + hbLen - clamp(H * 0.05, 4, 9) / 2, upT * 1.1, upT * 1.1, clamp(H * 0.05, 4, 9), s.deep)
  }
  // Cross tube between the uprights, under the console.
  box(c, 0, colTop - clamp(H * 0.06, 4, 10), upZ, W - 2 * upT, upT * 0.7, upT * 0.7, s.metal)
  // Console: a body with a dark screen on the front face and 2 keys below it.
  const consD = Math.max(4, hoodD * 0.9)
  rbox(c, 0, colTop, -D / 2 + consD / 2 + 1, W * 0.92, consH, consD, s.light, [3, 3, 3, 3])
  box(c, 0, colTop + consH * 0.34, -D / 2 + 1 - 0.4, W * 0.7, consH * 0.5, 0.8, s.deep)
  for (const sx of [-1, 1]) {
    box(c, sx * W * 0.18, colTop + consH * 0.1, -D / 2 + 1 - 0.5, W * 0.1, consH * 0.16, 0.6, s.dark)
  }
}

/**
 * Exercise bike along z, front at -z: 2 stabiliser feet with end caps, a flywheel disc at the front,
 * a frame of seat tube, down tube and head tube, the saddle on its post, the handlebar with 2 grips,
 * and the crank arms with pedals.
 */
function exerciseBike(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const footT = clamp(H * 0.045, 3.5, 8)
  const footZ = D * 0.36
  const tubeT = clamp(W * 0.09, 3, 6)
  const bbY = H * 0.14, bbZ = -D * 0.04 // bottom bracket
  const sadY = H * 0.74, sadZ = D * 0.26 // top of the saddle post
  const headY = H * 0.62, headZ = -D * 0.3 // head tube
  // 2 stabiliser feet, each with 2 end caps.
  for (const sz of [-1, 1]) {
    box(c, 0, 0, sz * footZ, W * 0.92, footT, D * 0.12, s.deep)
    for (const sx of [-1, 1]) {
      box(c, sx * (W * 0.46 - clamp(W * 0.03, 1.5, 3) / 2), 0, sz * footZ, clamp(W * 0.06, 3, 6), footT * 1.4, D * 0.14, s.dark)
    }
  }
  // Flywheel disc at the front, with a hub and a guard plate over the axle.
  const fwD = clamp(H * 0.36, 16, 48)
  const fwY = fwD / 2 + clamp(H * 0.06, 4, 10)
  cyl(c, 0, fwY - fwD / 2, headZ, fwD, clamp(W * 0.05, 2, 4), fwD, s.deep, { rotationX: Math.PI / 2 })
  cyl(c, 0, fwY - fwD * 0.12, headZ, fwD * 0.24, clamp(W * 0.1, 3, 7), fwD * 0.24, s.metal, { rotationX: Math.PI / 2 })
  // Seat tube from the bottom bracket up to the saddle, tilted about x.
  const stDy = sadY - tubeT - bbY, stDz = sadZ - bbZ
  const stAng = Math.atan2(stDz, stDy)
  const stLen = Math.hypot(stDy, stDz)
  const stEy = Math.abs(Math.cos(stAng)) * stLen + Math.abs(Math.sin(stAng)) * tubeT
  box(c, 0, (bbY + sadY - tubeT) / 2 - stEy / 2, (bbZ + sadZ) / 2, tubeT, stLen, tubeT, s.base, { rotationX: stAng })
  // Down tube from the bottom bracket up to the head tube.
  const dtDy = headY - tubeT * 2 - bbY, dtDz = headZ - bbZ
  const dtAng = Math.atan2(dtDz, dtDy)
  const dtLen = Math.hypot(dtDy, dtDz)
  const dtEy = Math.abs(Math.cos(dtAng)) * dtLen + Math.abs(Math.sin(dtAng)) * tubeT
  box(c, 0, (bbY + headY - tubeT * 2) / 2 - dtEy / 2, (bbZ + headZ) / 2, tubeT * 0.86, dtLen, tubeT * 0.86, s.base, { rotationX: dtAng })
  // Top tube from the head tube back to the seat tube, and the head tube itself.
  const ttZ1 = sadZ * 0.8
  box(c, 0, H * 0.55, (headZ + ttZ1) / 2, tubeT * 0.8, tubeT * 0.8, Math.abs(ttZ1 - headZ), s.base)
  box(c, 0, footT, headZ, tubeT * 0.9, Math.max(MIN_SIZE, headY - footT), tubeT * 0.9, s.base)
  // Saddle on its post.
  const sadW = clamp(W * 0.42, 10, 26), sadD = Math.max(6, D * 0.16)
  box(c, 0, sadY - tubeT * 1.6, sadZ, tubeT * 0.7, tubeT * 1.6, tubeT * 0.7, s.metal)
  rbox(c, 0, sadY, sadZ, sadW, clamp(H * 0.035, 3, 7), sadD, s.deep, [3, 3, 3, 3])
  // Handlebar: a stem, a bar across x, and 2 forward grips.
  const barY = H * 0.93
  const barT = clamp(W * 0.07, 3, 5)
  box(c, 0, headY - tubeT * 2, headZ, tubeT * 0.7, Math.max(MIN_SIZE, barY - headY + tubeT * 2), tubeT * 0.7, s.metal)
  box(c, 0, barY, headZ, W * 0.72, barT, barT, s.dark)
  for (const sx of [-1, 1]) {
    box(c, sx * W * 0.3, barY, headZ - D * 0.08, barT * 1.15, barT * 1.15, D * 0.2, s.deep)
  }
  // Crank arms across x with the pedals under them.
  const crankY = Math.max(bbY, footT + 3) - clamp(H * 0.02, 2, 4)
  for (const sx of [-1, 1]) {
    box(c, sx * W * 0.16, crankY, bbZ, W * 0.16, tubeT * 0.5, tubeT * 0.5, s.metal)
    box(c, sx * W * 0.13, crankY - clamp(H * 0.02, 2, 4), bbZ - D * 0.04, W * 0.16, clamp(H * 0.015, 1.5, 3), D * 0.07, s.dark)
  }
}

/** Builders of this group, keyed by model id. */
export const OUTDOOR_BUILDERS = {
  coatRack, boiler, ironingBoard, laundryBasket, sunLounger,
  parasol, barbecue, bicycle, treadmill, exerciseBike,
} satisfies Record<string, (c: Ctx, s: Shades) => void>
