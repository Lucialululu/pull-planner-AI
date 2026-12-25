/**
 * Every visual constant lives here. The dev-only panel changes this object in
 * place and bumps `configMeta.version`; frame loops read from it directly.
 * Lengths are metres in the room and arbitrary units for the ship.
 */
export type Vec3 = [number, number, number]

export const config = {
  lines: {
    // widths in CSS pixels at the near distance, from outer contours to rivets
    section: 1.7, // where a wall or hull is cut through
    contour: 1.15,
    edge: 0.95,
    detail: 0.75,
    hair: 0.55,
    // brightness of the same five classes
    sectionTone: 1,
    contourTone: 0.96,
    edgeTone: 0.86,
    detailTone: 0.64,
    hairTone: 0.46,
    silhouette: 1.4, // extra width where a surface turns away from the camera
    farWidth: 0.55, // width at the far distance, relative to near
    farTone: 0.2, // brightness at the far distance, relative to near
    color: '#f4f2ee',
  },
  cosmos: {
    deep: '#100507', // nearly black, warm
    body: '#6b170f', // ember red, most of the colour
    cool: '#2a1024', // a trace of dusk, so the reds have something to stand against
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
  /** the room inside the ship */
  deck: {
    lift: 0.035,
    others: 0.5, // brightness of the parts I am not looking at
    glass: 0.85,
    glassAwake: 1.2,
    ember: 0.7, // light strips
    emberAwake: 1.15,
    floor: 0.22, // cosmos on the floor in front of each part
    floorAwake: 0.8,
    boost: 0.26,
    dim: 0.5, // pictures of characters I do not own
    settle: 4, // how fast the light moves from one part to another
  },
  /**
   * Where the camera stands for each view: place, target, and the angle it sees from top to bottom.
   * `aspect` is the shape the view is composed for; narrower windows see a wider angle.
   */
  home: { x: 0.5, y: 3.0, z: 10.6, targetX: 0.1, targetY: 2.75, targetZ: -8, fov: 42, aspect: 1.9, near: 9, far: 30, drift: 0.55 },
  upcoming: { x: -0.2, y: 2.3, z: 2.4, targetX: 2.7, targetY: 2.75, targetZ: -8, fov: 38, aspect: 1.7, near: 5, far: 19, drift: 0.3 },
  news: { x: -2.4, y: 2.5, z: 0.6, targetX: -3.75, targetY: 2.15, targetZ: -8, fov: 36, aspect: 1.7, near: 4, far: 17, drift: 0.3 },
  archive: { x: -4.4, y: 2.4, z: 1.6, targetX: -10.4, targetY: 1.9, targetZ: -3.9, fov: 36, aspect: 1.7, near: 3, far: 16, drift: 0.3 },
  quarters: { x: 5.1, y: 2.4, z: 1.3, targetX: 10.7, targetY: 1.7, targetZ: -3.9, fov: 41, aspect: 1.7, near: 3, far: 16, drift: 0.3 },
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
    fly: 1.1, // seconds from one part of the room to another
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
