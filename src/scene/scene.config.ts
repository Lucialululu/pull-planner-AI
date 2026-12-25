/**
 * Every visual constant lives here. The dev-only panel changes this object in
 * place and bumps `configMeta.version`; frame loops read from it directly.
 * Lengths are metres in the rooms and arbitrary units for the ship.
 */
export type Vec3 = [number, number, number]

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
    lift: 0.035,
    others: 0.45, // brightness of the rooms I am not pointing at
    glass: 0.82,
    glassAwake: 1.25,
    ember: 0.8, // light strips
    emberAwake: 1.25,
    cone: 0.34, // beams under lamps
    glow: 0.1, // light on the floor in front of each doorway
    glowAwake: 0.75,
    boost: 0.26,
    dim: 0.5, // pictures of characters I do not own
    settle: 4, // how fast the light moves from one room to another
  },
  /**
   * Where the camera stands for each view: place, target, and the angle it sees from top to bottom.
   * Home is measured in the lobby, the others from the doorway of their room. `aspect` is the shape
   * the view is composed for; narrower windows see a wider angle.
   */
  home: { x: 0.9, y: 4.8, z: 17.2, targetX: -0.1, targetY: 3.95, targetZ: -10, fov: 40, aspect: 1.85, near: 16, far: 50, drift: 0.6 },
  upcoming: { x: -1.6, y: 2.0, z: -0.3, targetX: 1.3, targetY: 2.75, targetZ: -9.6, fov: 52, aspect: 1.85, near: 7, far: 24, drift: 0.35 },
  news: { x: -0.5, y: 1.8, z: -0.3, targetX: -0.5, targetY: 1.78, targetZ: -9, fov: 47, aspect: 1.95, near: 5, far: 15, drift: 0.3 },
  archive: { x: -1.3, y: 1.95, z: -0.4, targetX: -1.3, targetY: 2.0, targetZ: -9, fov: 47, aspect: 1.85, near: 5, far: 15, drift: 0.3 },
  quarters: { x: 0.35, y: 1.75, z: 0.2, targetX: 0.35, targetY: 1.6, targetZ: -7, fov: 51, aspect: 1.95, near: 5, far: 13, drift: 0.25 },
  jump: {
    charge: 0.4, // seconds
    leave: 0.62, // the ship shoots away, part of the run
    run: 1.4,
    arrive: 0.7,
    pull: 2.2, // how far the camera pulls back while charging
    shake: 0.0011,
    speed: 62, // units per second at full speed
    streak: 13, // length of a star at full speed
    fov: 92,
    radius: 3.2,
    rings: 5, // distance between two rings
    ringTone: 0.8,
    glow: 1.3, // cosmos on the walls
    bend: 7,
  },
  motion: {
    fly: 1.35, // seconds from the lobby through a doorway
    door: 1, // seconds back to the lobby through the door of a room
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

export const configMeta = { version: 0 }
