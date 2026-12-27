/**
 * Every visual constant lives here. The dev-only panel changes this object in
 * place; frame loops read from it directly.
 * Lengths are metres inside the ship and arbitrary units for the ship.
 */

export const config = {
  lines: {
    width: 0.8, // every line, near or far, in CSS pixels
    // what tells lines apart is their brightness: outer contours first, joints last
    sectionTone: 0.98,
    contourTone: 0.94,
    edgeTone: 0.74,
    detailTone: 0.56,
    hairTone: 0.32,
    farTone: 0.3, // brightness at the far distance, relative to near
    color: '#f4f2ee',
  },
  /** the dark faces between the lines of the ship, as they appear on screen */
  surface: {
    shade: '#1e1512', // a face in no particular light
    haze: '#28110b', // what far things sink into
    grain: 0.16,
  },
  cosmos: {
    deep: '#100507', // nearly black, warm
    body: '#6b170f', // ember red, most of the colour
    cool: '#2b0f1c', // a trace of dusk, so the reds have something to stand against
    accent: '#e56a26', // orange, only where it is brightest
    gain: 1,
    scale: 1.35,
    warp: 0.9,
    contrast: 2.1,
    accentAmount: 0.75,
    grain: 0.8,
    grainSize: 0.9, // CSS pixels
    drift: 0.012,
    stars: 0.75,
  },
  ship: {
    near: 19.5, // where lines begin to fade
    far: 31, // where they are faintest
    lift: 0.022, // how far lines sit in front of their own surface
    fov: 30,
    cameraX: 0,
    cameraY: 0,
    cameraZ: 23.5,
    targetY: 0,
    offsetX: -0.3, // moves the ship across the screen, in units
    offsetY: 0.1,
    // resting pose, radians: nose down to the right, back turned to us
    pitch: 0.9,
    yaw: 0.68,
    roll: 0.06,
    swing: 0.14, // slow turn to each side
    swingSpeed: 0.13,
    bob: 0.12,
    lean: 0.13, // towards the mouse
    haze: 0.7, // cosmos behind the ship
    hazeSize: 0.5,
    windows: 0.85,
    windowsAwake: 1.5,
    dome: 1.5, // the observatory's glass
    domeAwake: 2.4,
    ember: 0.62, // the markings on the hull
    emberAwake: 1.1,
    engines: 0.8,
    enginesAwake: 2.4,
    boost: 0.26, // extra line brightness when pointed at
  },
  /** the control room and the telescope room */
  room: {
    lineGain: 1.05,
    lineNear: 8, // where lines begin to fade
    lineFar: 34,
    lift: 0.012, // how far lines sit in front of their own surface
    env: 0.16, // the even light that comes from everywhere
    sky: 0.62,
    skyDome: 0.7,
    stars: 1.6,
    skyGrain: 0.35,
    skyStart: 0.4, // which part of the drifting sky we begin with
    screens: 0.95, // brightness of the screens
    sharp: 1.35, // how finely the screens are drawn
    glow: 0.2, // how far bright things shine beyond their edges
    glowFrom: 1.05, // and from which brightness on
  },
  /**
   * Where the camera stands for each view: place, target, and the angle it sees from top to bottom,
   * in metres, measured from the seat in the control room. `aspect` is the shape the view is
   * composed for; narrower windows see a wider angle.
   */
  home: { x: 0, y: 1.62, z: 2.6, targetX: 0, targetY: 1.62, targetZ: -10, fov: 58, up: 0.13, aspect: 1.71, drift: 0.16 },
  upcoming: { x: 0, y: 7, z: -1, targetX: 0, targetY: 7, targetZ: -11, fov: 47, up: 0.265, aspect: 1.71, drift: 0.3 },
  news: { x: -3.6, y: 4.1, z: -27.9, targetX: -6.5, targetY: 4.7, targetZ: -40, fov: 40, up: 0, aspect: 1.6, drift: 0.7 },
  leaks: { x: 3.6, y: 4.1, z: -27.9, targetX: 6.5, targetY: 4.7, targetZ: -40, fov: 40, up: 0, aspect: 1.6, drift: 0.7 },
  archive: { x: -0.86, y: 2.16, z: 0.65, targetX: -2.1, targetY: 2.2, targetZ: -1.17, fov: 44, up: 0, aspect: 1.6, drift: 0.07 },
  quarters: { x: 0.54, y: 2.2, z: 0.79, targetX: 2.05, targetY: 1.96, targetZ: -1.27, fov: 49, up: 0, aspect: 1.6, drift: 0.07 },
  jump: {
    charge: 0.55, // seconds
    leave: 0.7, // the ship shoots away, part of the run
    run: 2.1,
    arrive: 1.35,
    // the way out
    dissolve: 0.75,
    back: 0.75,
    emerge: 1.25,
    pull: 2.2, // how far the camera pulls back while charging
    shake: 0.0011,
    speed: 95, // units per second at full speed
    streak: 52, // length of a light line at full speed
    fov: 100,
    rush: 138, // the widest view, at the end of the run
    twist: 1.5, // how far the lines wind around the way, in radians
    haze: 1.15, // cosmos dragged along behind the lines
    smear: 0.5, // how far a picture is drawn out from its middle
    roll: 0.5, // the control room turns upright as it comes in, in radians
  },
  motion: {
    lean: 1.7, // seconds from the seat to the screens, and back
    space: 2.6, // out of the window to a planet, and back
    climb: 3.2, // up through the hatch, and down again
    cross: 3.4, // from one of these to another
    driftX: 0.55, // camera movement with the mouse
    driftY: 0.28,
    damping: 2.6, // higher follows faster
    wake: 5, // how fast pointing at something brightens it
    crossfade: 0.9, // seconds
    drawIn: 1.6, // seconds for lines to draw themselves the first time
    magnet: 0.32,
    magnetReach: 44, // pixels
  },
}
