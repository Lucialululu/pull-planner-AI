/**
 * Every visual constant lives here. The dev-only panel changes this object in
 * place; frame loops read from it directly.
 * Lengths are metres in the rooms and arbitrary units for the ship.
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
  /** the dark faces between the lines, as they appear on screen */
  surface: {
    shade: '#1e1512', // a face in no particular light
    haze: '#28110b', // what far things sink into
    light: '#f3dcc8',
    sign: '#f0683a', // letters on a wall when I point at their room
    grain: 0.16,
  },
  /** the low-poly rooms, drawn small and enlarged with hard pixels */
  retro: {
    rows: 300, // about how many pixels from top to bottom of the window
    steps: 34, // shades per colour
    ambient: 1,
    haze: '#2a100c',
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
  /** the rooms inside the ship */
  deck: {
    lift: 0.3, // how far doorway lines, pictures and letters come forward, clear of the large pixels behind them
    others: 0.45, // brightness of the rooms I am not pointing at
    glass: 0.82,
    glassAwake: 1.25,
    ember: 0.8, // light strips
    emberAwake: 1.25,
    mark: 0.42, // the hatched doorway under the mouse
    cone: 0.75, // beams under lamps
    glow: 0.1, // light on the floor in front of each doorway
    glowAwake: 0.75,
    settle: 4, // how fast the light moves from one room to another
  },
  /**
   * Where the camera stands for each view: place, target, and the angle it sees from top to bottom.
   * Home is measured in the lobby, the others from the doorway of their room. `aspect` is the shape
   * the view is composed for; narrower windows see a wider angle.
   */
  home: { x: 0.9, y: 2.3, z: 17.2, targetX: -0.1, targetY: 7.1, targetZ: -10, fov: 48, aspect: 1.85, near: 16, far: 50, drift: 0.6 },
  upcoming: { x: -6.9, y: 2.0, z: -12, targetX: 1.2, targetY: 3.0, targetZ: -10.5, fov: 57, aspect: 1.85, near: 7, far: 30, drift: 0.35 },
  news: { x: 1.7, y: 1.8, z: -0.3, targetX: 0.8, targetY: 1.85, targetZ: -8.8, fov: 55, aspect: 1.95, near: 5, far: 24, drift: 0.3 },
  archive: { x: 1.2, y: 2.0, z: 0.35, targetX: 0.65, targetY: 1.4, targetZ: -10, fov: 55, aspect: 1.85, near: 6, far: 26, drift: 0.3 },
  quarters: { x: 0.6, y: 1.75, z: 0.4, targetX: 1.6, targetY: 1.8, targetZ: -8.6, fov: 56, aspect: 1.95, near: 5, far: 24, drift: 0.25 },
  jump: {
    charge: 0.55, // seconds
    leave: 0.7, // the ship shoots away, part of the run
    run: 2.1,
    arrive: 1.35,
    // the way out
    dissolve: 0.75,
    back: 0.75,
    emerge: 1.25,
    pixel: 20, // the largest pixels on the way between the two drawing styles, in CSS pixels
    pull: 2.2, // how far the camera pulls back while charging
    shake: 0.0011,
    speed: 95, // units per second at full speed
    streak: 52, // length of a light line at full speed
    fov: 100,
    rush: 138, // the widest view, at the end of the run
    twist: 1.5, // how far the lines wind around the way, in radians
    haze: 1.15, // cosmos dragged along behind the lines
    smear: 0.5, // how far a picture is drawn out from its middle
    roll: 0.5, // the lobby turns upright as it comes in, in radians
  },
  motion: {
    fly: 1.9, // seconds from the lobby through a doorway, and back
    cross: 2.8, // seconds from one room to another, by way of the lobby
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
